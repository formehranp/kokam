import type { UserRole } from "@/generated/prisma/enums";
import { prisma } from "@/server/db/prisma";
import {
  type AuditLogWriter,
  prismaAuditLogWriter,
} from "@/server/modules/audit/audit.service";
import {
  type AuthenticatedActor,
  AuthorizationError,
  hasPermission,
} from "@/server/modules/rbac/policy";
import { getRedisStore, type RedisAtomicStore } from "@/server/redis/client";
import { syncUserAuthStateToRedis } from "@/server/redis/user-state";

export interface ManagedUserSummary {
  id: string;
  phone: string;
  email: string | null;
  fullName: string | null;
  role: UserRole;
  isBanned: boolean;
  bannedReason: string | null;
  sessionVersion: number;
  lastLoginAt: Date | null;
  createdAt: Date;
}

export interface UsersRepository {
  findById(id: string): Promise<ManagedUserSummary | null>;
  countActiveSuperAdmins(): Promise<number>;
  updateBanState(params: {
    id: string;
    isBanned: boolean;
    bannedReason: string | null;
    bannedAt: Date | null;
  }): Promise<ManagedUserSummary>;
  updateRole(params: {
    id: string;
    role: UserRole;
  }): Promise<ManagedUserSummary>;
}

export const prismaUsersRepository: UsersRepository = {
  async findById(id) {
    return prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        phone: true,
        email: true,
        fullName: true,
        role: true,
        isBanned: true,
        bannedReason: true,
        sessionVersion: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });
  },

  async countActiveSuperAdmins() {
    return prisma.user.count({
      where: { role: "SUPER_ADMIN", isBanned: false },
    });
  },

  async updateBanState(params) {
    return prisma.user.update({
      where: { id: params.id },
      data: {
        isBanned: params.isBanned,
        bannedReason: params.bannedReason,
        bannedAt: params.bannedAt,
        sessionVersion: { increment: 1 },
      },
      select: {
        id: true,
        phone: true,
        email: true,
        fullName: true,
        role: true,
        isBanned: true,
        bannedReason: true,
        sessionVersion: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });
  },

  async updateRole(params) {
    return prisma.user.update({
      where: { id: params.id },
      data: {
        role: params.role,
        sessionVersion: { increment: 1 },
      },
      select: {
        id: true,
        phone: true,
        email: true,
        fullName: true,
        role: true,
        isBanned: true,
        bannedReason: true,
        sessionVersion: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });
  },
};

/**
 * مسدودسازی یا رفع مسدودیت فوری کاربر همراه با افزایش sessionVersion، همگام‌سازی آنی Redis و ثبت AuditLog.
 */
export async function setUserBanStatus(
  input: {
    actor: AuthenticatedActor;
    targetUserId: string;
    isBanned: boolean;
    reason?: string;
    ipAddress?: string;
    userAgent?: string;
  },
  deps?: {
    repo?: UsersRepository;
    auditWriter?: AuditLogWriter;
    redisStore?: RedisAtomicStore;
  },
): Promise<ManagedUserSummary> {
  if (!hasPermission(input.actor.role, "customers:ban")) {
    throw new AuthorizationError(403, "مجوز مسدودسازی کاربر را ندارید.");
  }

  if (input.actor.id === input.targetUserId) {
    throw new AuthorizationError(403, "امکان مسدود کردن حساب خودتان وجود ندارد.");
  }

  const repo = deps?.repo ?? prismaUsersRepository;
  const audit = deps?.auditWriter ?? prismaAuditLogWriter;
  const store = deps?.redisStore ?? getRedisStore();

  const target = await repo.findById(input.targetUserId);
  if (!target) {
    throw new Error("کاربر موردنظر یافت نشد.");
  }

  if (target.role === "SUPER_ADMIN" && input.actor.role !== "SUPER_ADMIN") {
    throw new AuthorizationError(
      403,
      "فقط مدیرکل مجاز به تغییر وضعیت یک مدیرکل دیگر است.",
    );
  }

  if (input.isBanned && target.role === "SUPER_ADMIN" && !target.isBanned) {
    const activeSuperAdmins = await repo.countActiveSuperAdmins();
    if (activeSuperAdmins <= 1) {
      throw new AuthorizationError(
        403,
        "امکان مسدودسازی تنها مدیرکل فعال سیستم وجود ندارد.",
      );
    }
  }

  const updated = await repo.updateBanState({
    id: target.id,
    isBanned: input.isBanned,
    bannedReason: input.isBanned ? (input.reason?.trim() || "مسدودشده توسط مدیریت") : null,
    bannedAt: input.isBanned ? new Date() : null,
  });

  await syncUserAuthStateToRedis(
    {
      userId: updated.id,
      role: updated.role,
      isBanned: updated.isBanned,
      sessionVersion: updated.sessionVersion,
    },
    store,
  );

  await audit.record({
    actorId: input.actor.id,
    actorRole: input.actor.role,
    action: input.isBanned ? "user.banned" : "user.unbanned",
    entityType: "User",
    entityId: updated.id,
    before: { isBanned: target.isBanned, sessionVersion: target.sessionVersion },
    after: {
      isBanned: updated.isBanned,
      bannedReason: updated.bannedReason,
      sessionVersion: updated.sessionVersion,
    },
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });

  return updated;
}

/**
 * تغییر نقش کاربر (RBAC) با جلوگیری از حذف آخرین مدیرکل، افزایش sessionVersion و به‌روزرسانی آنی Redis.
 */
export async function changeUserRole(
  input: {
    actor: AuthenticatedActor;
    targetUserId: string;
    newRole: UserRole;
    ipAddress?: string;
    userAgent?: string;
  },
  deps?: {
    repo?: UsersRepository;
    auditWriter?: AuditLogWriter;
    redisStore?: RedisAtomicStore;
  },
): Promise<ManagedUserSummary> {
  if (!hasPermission(input.actor.role, "roles:manage")) {
    throw new AuthorizationError(
      403,
      "فقط مدیرکل مجاز به تغییر نقش کاربران است.",
    );
  }

  const repo = deps?.repo ?? prismaUsersRepository;
  const audit = deps?.auditWriter ?? prismaAuditLogWriter;
  const store = deps?.redisStore ?? getRedisStore();

  const target = await repo.findById(input.targetUserId);
  if (!target) {
    throw new Error("کاربر موردنظر یافت نشد.");
  }

  if (target.role === "SUPER_ADMIN" && input.newRole !== "SUPER_ADMIN") {
    const activeSuperAdmins = await repo.countActiveSuperAdmins();
    if (activeSuperAdmins <= 1) {
      throw new AuthorizationError(
        403,
        "امکان تنزل نقش تنها مدیرکل فعال سیستم وجود ندارد.",
      );
    }
  }

  const updated = await repo.updateRole({
    id: target.id,
    role: input.newRole,
  });

  await syncUserAuthStateToRedis(
    {
      userId: updated.id,
      role: updated.role,
      isBanned: updated.isBanned,
      sessionVersion: updated.sessionVersion,
    },
    store,
  );

  await audit.record({
    actorId: input.actor.id,
    actorRole: input.actor.role,
    action: "user.role_changed",
    entityType: "User",
    entityId: updated.id,
    before: { role: target.role, sessionVersion: target.sessionVersion },
    after: { role: updated.role, sessionVersion: updated.sessionVersion },
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });

  return updated;
}
