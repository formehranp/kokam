"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Ban, CheckCircle2 } from "lucide-react";
import type { UserRole } from "@/generated/prisma/enums";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getDictionary } from "@/i18n";
import { formatJalaliNumeric } from "@/lib/jalali";
import { toPersianDigits } from "@/lib/persian";

const t = getDictionary();

const ROLE_OPTIONS: readonly UserRole[] = [
  "CUSTOMER",
  "SUPER_ADMIN",
  "STORE_MANAGER",
  "WAREHOUSE_MANAGER",
  "SUPPORT_AGENT",
  "CONTENT_EDITOR",
];

export interface AdminUserRow {
  id: string;
  phone: string;
  email: string | null;
  fullName: string | null;
  role: UserRole;
  isBanned: boolean;
  createdAtIso: string;
}

export interface UsersManagementTableProps {
  users: AdminUserRow[];
  currentActorId: string;
  canManageRoles: boolean;
  canBanUsers: boolean;
}

export function UsersManagementTable({
  users,
  currentActorId,
  canManageRoles,
  canBanUsers,
}: UsersManagementTableProps): React.JSX.Element {
  const router = useRouter();
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  async function toggleBan(user: AdminUserRow): Promise<void> {
    setErrorMsg(null);
    setBusyId(user.id);
    try {
      const res = await fetch(`/api/admin/users/${user.id}/ban`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isBanned: !user.isBanned }),
      });
      const payload = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !payload.ok) {
        setErrorMsg(payload.message ?? t.auth.errors.networkError);
        return;
      }
      router.refresh();
    } catch {
      setErrorMsg(t.auth.errors.networkError);
    } finally {
      setBusyId(null);
    }
  }

  async function handleRoleChange(
    userId: string,
    newRole: UserRole,
  ): Promise<void> {
    setErrorMsg(null);
    setBusyId(userId);
    try {
      const res = await fetch(`/api/admin/users/${userId}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: newRole }),
      });
      const payload = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !payload.ok) {
        setErrorMsg(payload.message ?? t.auth.errors.networkError);
        return;
      }
      router.refresh();
    } catch {
      setErrorMsg(t.auth.errors.networkError);
    } finally {
      setBusyId(null);
    }
  }

  if (users.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        {t.admin.usersManagement.emptyState}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {errorMsg ? (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive-soft px-4 py-2.5 text-xs font-medium text-destructive"
        >
          {errorMsg}
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[640px] border-collapse text-start text-sm">
          <thead>
            <tr className="border-b border-border bg-secondary/60 text-xs font-bold text-muted-foreground">
              <th className="px-4 py-3 text-start">
                {t.admin.usersManagement.colUser}
              </th>
              <th className="px-4 py-3 text-start">
                {t.admin.usersManagement.colRole}
              </th>
              <th className="px-4 py-3 text-start">
                {t.admin.usersManagement.colStatus}
              </th>
              <th className="px-4 py-3 text-start">
                {t.admin.usersManagement.colJoined}
              </th>
              <th className="px-4 py-3 text-end">
                {t.admin.usersManagement.colActions}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {users.map((user) => {
              const isSelf = user.id === currentActorId;
              const isBusy = busyId === user.id;

              return (
                <tr key={user.id} className="hover:bg-secondary/30">
                  <td className="px-4 py-3">
                    <div className="flex flex-col">
                      <span
                        className="tabular-fa font-bold text-foreground"
                        dir="ltr"
                      >
                        {toPersianDigits(user.phone)}
                      </span>
                      {user.fullName || user.email ? (
                        <span className="text-xs text-muted-foreground">
                          {user.fullName ?? user.email}
                        </span>
                      ) : null}
                    </div>
                  </td>

                  <td className="px-4 py-3">
                    {canManageRoles && !isSelf ? (
                      <select
                        aria-label={t.admin.usersManagement.colRole}
                        value={user.role}
                        disabled={isBusy}
                        onChange={(ev) =>
                          void handleRoleChange(
                            user.id,
                            ev.target.value as UserRole,
                          )
                        }
                        className="min-h-10 rounded-lg border border-input bg-background px-2.5 text-xs font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {ROLE_OPTIONS.map((roleOpt) => (
                          <option key={roleOpt} value={roleOpt}>
                            {t.admin.roles[roleOpt]}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Badge variant="secondary">
                        {t.admin.roles[user.role]}
                      </Badge>
                    )}
                  </td>

                  <td className="px-4 py-3">
                    {user.isBanned ? (
                      <Badge variant="destructive">
                        {t.admin.usersManagement.statusBanned}
                      </Badge>
                    ) : (
                      <Badge variant="success">
                        {t.admin.usersManagement.statusActive}
                      </Badge>
                    )}
                  </td>

                  <td className="tabular-fa px-4 py-3 text-xs text-muted-foreground">
                    {formatJalaliNumeric(user.createdAtIso)}
                  </td>

                  <td className="px-4 py-3 text-end">
                    {canBanUsers && !isSelf ? (
                      <Button
                        type="button"
                        size="sm"
                        variant={user.isBanned ? "outline" : "destructive"}
                        disabled={isBusy}
                        onClick={() => void toggleBan(user)}
                        className="min-h-10"
                      >
                        {user.isBanned ? (
                          <>
                            <CheckCircle2
                              className="size-3.5"
                              aria-hidden="true"
                            />
                            <span>{t.admin.usersManagement.unbanButton}</span>
                          </>
                        ) : (
                          <>
                            <Ban className="size-3.5" aria-hidden="true" />
                            <span>{t.admin.usersManagement.banButton}</span>
                          </>
                        )}
                      </Button>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
