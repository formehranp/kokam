import * as React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Printer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatJalaliDateTime } from "@/lib/jalali";
import { formatMoneyFa } from "@/lib/money";
import { toPersianDigits } from "@/lib/persian";
import { prisma } from "@/server/db/prisma";
import {
  getVerifiedActor,
  hasPermission,
} from "@/server/modules/rbac/permissions";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage(): Promise<React.JSX.Element> {
  const actor = await getVerifiedActor();
  if (!actor || !hasPermission(actor.role, "orders:read")) {
    redirect("/admin");
  }

  const orders = await prisma.order
    .findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        user: { select: { phone: true, fullName: true } },
      },
    })
    .catch(() => []);

  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-lg font-extrabold text-foreground">
        مدیریت سفارش‌ها و مرسولات
      </h2>

      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle className="text-base">فهرست سفارش‌های اخیر</CardTitle>
        </CardHeader>
        <CardContent>
          {orders.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              هنوز سفارشی ثبت نشده است.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-start text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="py-2.5 text-start">شماره سفارش</th>
                    <th className="py-2.5 text-start">مشتری</th>
                    <th className="py-2.5 text-start">مبلغ</th>
                    <th className="py-2.5 text-start">وضعیت</th>
                    <th className="py-2.5 text-start">تاریخ</th>
                    <th className="py-2.5 text-end">چاپ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {orders.map((ord) => (
                    <tr key={ord.id}>
                      <td className="tabular-fa py-3 font-bold">
                        {toPersianDigits(ord.orderNumber)}
                      </td>
                      <td className="tabular-fa py-3 text-xs">
                        {ord.user.fullName ?? toPersianDigits(ord.user.phone)}
                      </td>
                      <td className="tabular-fa py-3 font-semibold">
                        {formatMoneyFa(ord.payableAmountRial, "TOMAN")}
                      </td>
                      <td className="py-3">
                        <Badge variant="soft">{ord.status}</Badge>
                      </td>
                      <td className="tabular-fa py-3 text-xs text-muted-foreground">
                        {formatJalaliDateTime(ord.createdAt)}
                      </td>
                      <td className="py-3 text-end">
                        <Button asChild variant="outline" size="sm">
                          <Link href={`/admin/orders/${ord.id}/print`}>
                            <Printer className="size-3.5" aria-hidden="true" />
                            <span>فاکتور و برچسب</span>
                          </Link>
                        </Button>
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
