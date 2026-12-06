import * as React from "react";
import { redirect } from "next/navigation";
import { Search } from "lucide-react";
import {
  type AdminUserRow,
  UsersManagementTable,
} from "@/components/admin/users-management-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getDictionary } from "@/i18n";
import { normalizePersianText, toEnglishDigits } from "@/lib/persian";
import { prisma } from "@/server/db/prisma";
import {
  getVerifiedActor,
  hasPermission,
} from "@/server/modules/rbac/permissions";

export const dynamic = "force-dynamic";

const t = getDictionary();

export default async function AdminCustomersPage(props: {
  searchParams: Promise<{ q?: string }>;
}): Promise<React.JSX.Element> {
  const actor = await getVerifiedActor();
  if (!actor || !hasPermission(actor.role, "customers:read")) {
    redirect("/admin");
  }

  const { q: rawQuery } = await props.searchParams;
  const query = rawQuery ? normalizePersianText(toEnglishDigits(rawQuery)) : "";

  let users: AdminUserRow[] = [];
  let dbUnavailable = false;

  try {
    const rows = await prisma.user.findMany({
      where: query
        ? {
            OR: [
              { phone: { contains: query } },
              { fullName: { contains: query, mode: "insensitive" } },
              { email: { contains: query, mode: "insensitive" } },
            ],
          }
        : undefined,
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        phone: true,
        email: true,
        fullName: true,
        role: true,
        isBanned: true,
        createdAt: true,
      },
    });

    users = rows.map((u) => ({
      id: u.id,
      phone: u.phone,
      email: u.email,
      fullName: u.fullName,
      role: u.role,
      isBanned: u.isBanned,
      createdAtIso: u.createdAt.toISOString(),
    }));
  } catch {
    dbUnavailable = true;
  }

  return (
    <div className="flex flex-col gap-6">
      <Card className="rounded-xl">
        <CardHeader className="gap-1">
          <CardTitle className="text-lg font-extrabold">
            {t.admin.usersManagement.title}
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            {t.admin.usersManagement.subtitle}
          </p>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          <form method="get" className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[240px] flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 start-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                name="q"
                defaultValue={rawQuery ?? ""}
                placeholder={t.admin.usersManagement.searchPlaceholder}
                className="ps-10"
              />
            </div>
            <Button type="submit" variant="admin" size="default">
              {t.admin.usersManagement.searchButton}
            </Button>
          </form>

          {dbUnavailable ? (
            <div className="rounded-xl border border-warning/40 bg-warning-soft px-4 py-3 text-xs font-medium text-warning-foreground">
              {t.admin.usersManagement.dbOfflineNotice}
            </div>
          ) : (
            <UsersManagementTable
              users={users}
              currentActorId={actor.id}
              canManageRoles={hasPermission(actor.role, "roles:manage")}
              canBanUsers={hasPermission(actor.role, "customers:ban")}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
