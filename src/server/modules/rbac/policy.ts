import type { UserRole } from "@/generated/prisma/enums";

export type Permission =
  | "dashboard:view"
  | "products:read"
  | "products:write"
  | "inventory:manage"
  | "categories:manage"
  | "orders:read"
  | "orders:manage"
  | "orders:fulfill"
  | "customers:read"
  | "customers:ban"
  | "marketing:manage"
  | "shipping_tax:manage"
  | "sms:manage"
  | "cms:manage"
  | "support:manage"
  | "reports:read"
  | "settings:manage"
  | "roles:manage"
  | "audit:read"
  | "backup:manage";

const ALL_PERMISSIONS: readonly Permission[] = [
  "dashboard:view",
  "products:read",
  "products:write",
  "inventory:manage",
  "categories:manage",
  "orders:read",
  "orders:manage",
  "orders:fulfill",
  "customers:read",
  "customers:ban",
  "marketing:manage",
  "shipping_tax:manage",
  "sms:manage",
  "cms:manage",
  "support:manage",
  "reports:read",
  "settings:manage",
  "roles:manage",
  "audit:read",
  "backup:manage",
];

const ROLE_PERMISSION_MAP: Readonly<Record<UserRole, ReadonlySet<Permission>>> = {
  CUSTOMER: new Set<Permission>(),
  SUPER_ADMIN: new Set<Permission>(ALL_PERMISSIONS),
  STORE_MANAGER: new Set<Permission>([
    "dashboard:view",
    "products:read",
    "products:write",
    "inventory:manage",
    "categories:manage",
    "orders:read",
    "orders:manage",
    "orders:fulfill",
    "customers:read",
    "customers:ban",
    "marketing:manage",
    "shipping_tax:manage",
    "sms:manage",
    "cms:manage",
    "support:manage",
    "reports:read",
  ]),
  WAREHOUSE_MANAGER: new Set<Permission>([
    "dashboard:view",
    "products:read",
    "inventory:manage",
    "orders:read",
    "orders:fulfill",
  ]),
  SUPPORT_AGENT: new Set<Permission>([
    "dashboard:view",
    "orders:read",
    "customers:read",
    "support:manage",
  ]),
  CONTENT_EDITOR: new Set<Permission>([
    "dashboard:view",
    "products:read",
    "cms:manage",
  ]),
};

export const ADMIN_STAFF_ROLES: readonly UserRole[] = [
  "SUPER_ADMIN",
  "STORE_MANAGER",
  "WAREHOUSE_MANAGER",
  "SUPPORT_AGENT",
  "CONTENT_EDITOR",
];

export function isAdminPanelRole(role: UserRole): boolean {
  return role !== "CUSTOMER";
}

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSION_MAP[role].has(permission);
}

export interface AuthenticatedActor {
  id: string;
  phone: string;
  email?: string | null;
  name?: string | null;
  role: UserRole;
  sessionVersion: number;
}

export class AuthorizationError extends Error {
  constructor(
    public readonly statusCode: 401 | 403,
    message: string,
  ) {
    super(message);
    this.name = "AuthorizationError";
  }
}
