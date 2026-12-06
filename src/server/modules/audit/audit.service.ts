import type { Prisma } from "@/generated/prisma/client";
import type { UserRole } from "@/generated/prisma/enums";
import { prisma } from "@/server/db/prisma";

const SENSITIVE_AUDIT_KEYS = new Set([
  "password",
  "passwordHash",
  "encryptedCredentials",
  "codeHash",
  "otp",
  "apiKey",
  "merchantId",
]);

export function sanitizeAuditPayload(
  input: Record<string, unknown> | undefined,
): Prisma.InputJsonValue | undefined {
  if (!input) return undefined;
  const clean: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(input)) {
    if (SENSITIVE_AUDIT_KEYS.has(key)) {
      clean[key] = "[REDACTED]";
    } else if (typeof val === "bigint") {
      clean[key] = val.toString();
    } else if (val instanceof Date) {
      clean[key] = val.toISOString();
    } else {
      clean[key] = val;
    }
  }
  return clean as Prisma.InputJsonValue;
}

export interface AuditLogInput {
  actorId: string;
  actorRole: UserRole;
  action: string;
  entityType: string;
  entityId?: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

export interface AuditLogWriter {
  record(entry: AuditLogInput): Promise<void>;
}

export const prismaAuditLogWriter: AuditLogWriter = {
  async record(entry) {
    await prisma.auditLog.create({
      data: {
        actorId: entry.actorId,
        actorRole: entry.actorRole,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        beforeJson: sanitizeAuditPayload(entry.before),
        afterJson: sanitizeAuditPayload(entry.after),
        ipAddress: entry.ipAddress,
        userAgent: entry.userAgent,
      },
    });
  },
};
