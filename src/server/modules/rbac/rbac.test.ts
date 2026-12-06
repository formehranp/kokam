import { describe, expect, it } from "vitest";
import type { UserRole } from "@/generated/prisma/enums";
import {
  type AuditLogInput,
  type AuditLogWriter,
  sanitizeAuditPayload,
} from "@/server/modules/audit/audit.service";
import {
  AuthorizationError,
  hasPermission,
  isAdminPanelRole,
} from "@/server/modules/rbac/policy";
import {
  changeUserRole,
  type ManagedUserSummary,
  setUserBanStatus,
  type UsersRepository,
} from "@/server/modules/users/users.service";
import { InMemoryRedisStore } from "@/server/redis/client";
import { verifyLiveSessionState } from "@/server/redis/user-state";

class InMemoryUsersRepo implements UsersRepository {
  constructor(private readonly users: Map<string, ManagedUserSummary>) {}

  async findById(id: string): Promise<ManagedUserSummary | null> {
    return this.users.get(id) ?? null;
  }

  async countActiveSuperAdmins(): Promise<number> {
    let count = 0;
    for (const u of this.users.values()) {
      if (u.role === "SUPER_ADMIN" && !u.isBanned) count += 1;
    }
    return count;
  }

  async updateBanState(params: {
    id: string;
    isBanned: boolean;
    bannedReason: string | null;
    bannedAt: Date | null;
  }): Promise<ManagedUserSummary> {
    const existing = this.users.get(params.id);
    if (!existing) throw new Error("Not found");
    const updated: ManagedUserSummary = {
      ...existing,
      isBanned: params.isBanned,
      bannedReason: params.bannedReason,
      sessionVersion: existing.sessionVersion + 1,
    };
    this.users.set(params.id, updated);
    return updated;
  }

  async updateRole(params: {
    id: string;
    role: UserRole;
  }): Promise<ManagedUserSummary> {
    const existing = this.users.get(params.id);
    if (!existing) throw new Error("Not found");
    const updated: ManagedUserSummary = {
      ...existing,
      role: params.role,
      sessionVersion: existing.sessionVersion + 1,
    };
    this.users.set(params.id, updated);
    return updated;
  }
}

describe("Phase 1 RBAC permissions, instant Redis ban revocation, and AuditLog", () => {
  it("enforces exact permission boundaries across all 5 admin roles and customers", () => {
    expect(isAdminPanelRole("CUSTOMER")).toBe(false);
    expect(isAdminPanelRole("WAREHOUSE_MANAGER")).toBe(true);

    expect(hasPermission("SUPER_ADMIN", "roles:manage")).toBe(true);
    expect(hasPermission("STORE_MANAGER", "roles:manage")).toBe(false);
    expect(hasPermission("STORE_MANAGER", "products:write")).toBe(true);
    expect(hasPermission("WAREHOUSE_MANAGER", "inventory:manage")).toBe(true);
    expect(hasPermission("WAREHOUSE_MANAGER", "marketing:manage")).toBe(false);
    expect(hasPermission("SUPPORT_AGENT", "support:manage")).toBe(true);
    expect(hasPermission("SUPPORT_AGENT", "products:write")).toBe(false);
    expect(hasPermission("CONTENT_EDITOR", "cms:manage")).toBe(true);
    expect(hasPermission("CONTENT_EDITOR", "orders:manage")).toBe(false);
  });

  it("redacts sensitive fields and serializes BigInt safely in AuditLog payloads", () => {
    const sanitized = sanitizeAuditPayload({
      priceRial: 2500000n,
      passwordHash: "secret-hash",
      apiKey: "secret-key",
      status: "ACTIVE",
    });
    expect(sanitized).toEqual({
      priceRial: "2500000",
      passwordHash: "[REDACTED]",
      apiKey: "[REDACTED]",
      status: "ACTIVE",
    });
  });

  it("bans a user immediately, revokes Redis session, logs audit entry, and blocks self-ban or last super-admin demotion", async () => {
    const now = new Date();
    const repo = new InMemoryUsersRepo(
      new Map<string, ManagedUserSummary>([
        [
          "admin-1",
          {
            id: "admin-1",
            phone: "09120000001",
            email: "root@kokam.ir",
            fullName: "مدیرکل",
            role: "SUPER_ADMIN",
            isBanned: false,
            bannedReason: null,
            sessionVersion: 1,
            lastLoginAt: now,
            createdAt: now,
          },
        ],
        [
          "cust-1",
          {
            id: "cust-1",
            phone: "09121112233",
            email: null,
            fullName: "علی محمدی",
            role: "CUSTOMER",
            isBanned: false,
            bannedReason: null,
            sessionVersion: 1,
            lastLoginAt: now,
            createdAt: now,
          },
        ],
      ]),
    );

    const auditEntries: AuditLogInput[] = [];
    const auditWriter: AuditLogWriter = {
      async record(entry) {
        auditEntries.push(entry);
      },
    };
    const redisStore = new InMemoryRedisStore();

    const superAdminActor = {
      id: "admin-1",
      phone: "09120000001",
      role: "SUPER_ADMIN" as const,
      sessionVersion: 1,
    };

    // Cannot ban oneself
    await expect(
      setUserBanStatus(
        {
          actor: superAdminActor,
          targetUserId: "admin-1",
          isBanned: true,
        },
        { repo, auditWriter, redisStore },
      ),
    ).rejects.toThrow(AuthorizationError);

    // Cannot demote the sole active SUPER_ADMIN
    await expect(
      changeUserRole(
        {
          actor: superAdminActor,
          targetUserId: "admin-1",
          newRole: "STORE_MANAGER",
        },
        { repo, auditWriter, redisStore },
      ),
    ).rejects.toThrow(AuthorizationError);

    // Ban customer -> increments sessionVersion, updates Redis immediately, writes AuditLog
    const bannedCustomer = await setUserBanStatus(
      {
        actor: superAdminActor,
        targetUserId: "cust-1",
        isBanned: true,
        reason: "تقلب در ثبت سفارش",
        ipAddress: "127.0.0.1",
      },
      { repo, auditWriter, redisStore },
    );

    expect(bannedCustomer.isBanned).toBe(true);
    expect(bannedCustomer.sessionVersion).toBe(2);
    expect(auditEntries).toHaveLength(1);
    expect(auditEntries[0]?.action).toBe("user.banned");

    const liveSession = await verifyLiveSessionState(
      { userId: "cust-1", sessionVersion: 1 },
      { store: redisStore },
    );
    expect(liveSession).toEqual({ valid: false, reason: "BANNED" });

    // Unban and promote cust-1 to SUPPORT_AGENT -> updates role & increments sessionVersion
    await setUserBanStatus(
      {
        actor: superAdminActor,
        targetUserId: "cust-1",
        isBanned: false,
      },
      { repo, auditWriter, redisStore },
    );

    const promoted = await changeUserRole(
      {
        actor: superAdminActor,
        targetUserId: "cust-1",
        newRole: "SUPPORT_AGENT",
      },
      { repo, auditWriter, redisStore },
    );
    expect(promoted.role).toBe("SUPPORT_AGENT");
    expect(promoted.sessionVersion).toBe(4);
  });
});
