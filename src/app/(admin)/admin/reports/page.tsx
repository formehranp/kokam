import * as React from "react";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoneyFa } from "@/lib/money";
import { toPersianDigits } from "@/lib/persian";
import { prisma } from "@/server/db/prisma";
import {
  getVerifiedActor,
  hasPermission,
} from "@/server/modules/rbac/permissions";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage(): Promise<React.JSX.Element> {
  const actor = await getVerifiedActor();
  if (!actor || !hasPermission(actor.role, "reports:read")) {
    redirect("/admin");
  }

  const [paidAgg, totalOrders, totalUsers, topProducts] = await Promise.all([
    prisma.order
      .aggregate({
        where: { paymentStatus: "PAID" },
        _sum: { payableAmountRial: true, discountRial: true },
        _count: { id: true },
      })
      .catch(() => ({
        _sum: { payableAmountRial: 0n, discountRial: 0n },
        _count: { id: 0 },
      })),
    prisma.order.count().catch(() => 0),
    prisma.user.count().catch(() => 0),
    prisma.product
      .findMany({
        where: { status: "PUBLISHED" },
        orderBy: { salesCount: "desc" },
        take: 10,
        select: { id: true, name: true, salesCount: true, basePriceRial: true },
      })
      .catch(() => []),
  ]);

  const conversionRate =
    totalOrders > 0
      ? ((paidAgg._count.id / totalOrders) * 100).toFixed(1)
      : "0.0";

  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-lg font-extrabold text-foreground">
        گزارش‌های جامع فروش، مشتریان و نرخ تبدیل
      </h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="rounded-xl">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground">
              کل فروش قطعی
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="tabular-fa text-lg font-extrabold">
              {formatMoneyFa(paidAgg._sum.payableAmountRial ?? 0n, "TOMAN")}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground">
              مجموع تخفیف‌های کوپن
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="tabular-fa text-lg font-extrabold">
              {formatMoneyFa(paidAgg._sum.discountRial ?? 0n, "TOMAN")}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground">
              نرخ تبدیل پرداخت
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="tabular-fa text-lg font-extrabold text-success">
              {`${toPersianDigits(conversionRate)}٪`}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs text-muted-foreground">
              تعداد کل کاربران
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="tabular-fa text-lg font-extrabold">
              {toPersianDigits(totalUsers)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle className="text-base">پرفروش‌ترین محصولات</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 text-sm">
          {topProducts.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between border-b border-border py-2"
            >
              <span className="font-semibold">{p.name}</span>
              <span className="tabular-fa text-xs font-bold text-primary">
                {`${toPersianDigits(p.salesCount)} فروش`}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
