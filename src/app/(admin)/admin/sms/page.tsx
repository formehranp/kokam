import * as React from "react";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatJalaliDateTime } from "@/lib/jalali";
import { formatMoneyFa } from "@/lib/money";
import { toPersianDigits } from "@/lib/persian";
import { resolveActiveSmsProvider } from "@/server/adapters/sms/sms.service";
import { prisma } from "@/server/db/prisma";
import {
  getVerifiedActor,
  hasPermission,
} from "@/server/modules/rbac/permissions";

export const dynamic = "force-dynamic";

export default async function AdminSmsPage(): Promise<React.JSX.Element> {
  const actor = await getVerifiedActor();
  if (!actor || !hasPermission(actor.role, "sms:manage")) {
    redirect("/admin");
  }

  let driverName = "MOCK";
  let creditRial: bigint | null = null;
  let logs: Array<{
    id: string;
    recipientPhone: string;
    deliveryStatus: string;
    messageBody: string;
    sentAt: Date;
  }> = [];

  try {
    const provider = await resolveActiveSmsProvider();
    driverName = provider.driver;
    creditRial = await provider.getCreditBalance();
    logs = await prisma.smsLog.findMany({
      orderBy: { sentAt: "desc" },
      take: 30,
      select: {
        id: true,
        recipientPhone: true,
        deliveryStatus: true,
        messageBody: true,
        sentAt: true,
      },
    });
  } catch {
    // محافظت هنگام آفلاین بودن دیتابیس
  }

  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-lg font-extrabold text-foreground">
        پنل پیامکی، قالب‌های رویدادی و گزارش تحویل
      </h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card className="rounded-xl">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground">
              سرویس‌دهنده فعال پیامک
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Badge variant="soft">{driverName}</Badge>
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground">
              اعتبار باقی‌مانده پنل
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="tabular-fa text-lg font-extrabold text-primary">
              {creditRial !== null
                ? formatMoneyFa(creditRial, "RIAL")
                : "نامشخص"}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle className="text-base">آخرین لاگ‌های ارسال پیامک</CardTitle>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              هنوز پیامکی ثبت نشده است.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 text-start">گیرنده</th>
                    <th className="py-2 text-start">متن پیامک</th>
                    <th className="py-2 text-start">وضعیت</th>
                    <th className="py-2 text-start">زمان</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td className="tabular-fa py-2.5 font-bold">
                        {toPersianDigits(l.recipientPhone)}
                      </td>
                      <td className="py-2.5">{l.messageBody}</td>
                      <td className="py-2.5">
                        <Badge variant="secondary">{l.deliveryStatus}</Badge>
                      </td>
                      <td className="tabular-fa py-2.5 text-muted-foreground">
                        {formatJalaliDateTime(l.sentAt)}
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
