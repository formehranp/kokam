import * as React from "react";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatJalaliDateTime } from "@/lib/jalali";
import { prisma } from "@/server/db/prisma";
import {
  getVerifiedActor,
  hasPermission,
} from "@/server/modules/rbac/permissions";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage(): Promise<React.JSX.Element> {
  const actor = await getVerifiedActor();
  if (!actor || !hasPermission(actor.role, "settings:manage")) {
    redirect("/admin");
  }

  const [gateways, smsConfigs, auditLogs] = await Promise.all([
    prisma.paymentGatewayConfig.findMany().catch(() => []),
    prisma.smsProviderConfig.findMany().catch(() => []),
    prisma.auditLog
      .findMany({
        orderBy: { createdAt: "desc" },
        take: 25,
        include: { actor: { select: { phone: true, fullName: true } } },
      })
      .catch(() => []),
  ]);

  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-lg font-extrabold text-foreground">
        تنظیمات سراسری، درگاه‌ها و لاگ ممیزی فعالیت مدیران
      </h2>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="text-base">
              درگاه‌های پرداخت (رمزنگاری‌شده AES-256-GCM)
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-xs">
            {gateways.length === 0 ? (
              <p className="text-muted-foreground">
                در محیط توسعه زرین‌پال Sandbox فعال است.
              </p>
            ) : (
              gateways.map((g) => (
                <div key={g.id} className="flex justify-between py-1.5">
                  <span className="font-bold">{g.displayName}</span>
                  <Badge variant={g.isActive ? "success" : "secondary"}>
                    {g.isSandbox ? "Sandbox" : "عملیاتی"}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="text-base">پنل‌های پیامکی</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-xs">
            {smsConfigs.length === 0 ? (
              <p className="text-muted-foreground">
                در محیط توسعه درایور Mock فعال است.
              </p>
            ) : (
              smsConfigs.map((s) => (
                <div key={s.id} className="flex justify-between py-1.5">
                  <span className="font-bold">{s.displayName}</span>
                  <Badge variant={s.isActive ? "success" : "secondary"}>
                    {s.driver}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle className="text-base">لاگ ممیزی ادمین (Audit Log)</CardTitle>
        </CardHeader>
        <CardContent>
          {auditLogs.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              رکوردی ثبت نشده است.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 text-start">عملیات</th>
                    <th className="py-2 text-start">موجودیت</th>
                    <th className="py-2 text-start">عامل</th>
                    <th className="py-2 text-start">زمان</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2 font-bold">{log.action}</td>
                      <td className="py-2">{log.entityType}</td>
                      <td className="py-2">
                        {log.actor.fullName ?? log.actor.phone}
                      </td>
                      <td className="tabular-fa py-2 text-muted-foreground">
                        {formatJalaliDateTime(log.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
