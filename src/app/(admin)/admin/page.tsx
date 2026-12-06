import * as React from "react";
import {
  SalesChart,
  type SalesChartPoint,
} from "@/components/admin/sales-chart";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getDictionary } from "@/i18n";
import { formatJalaliNumeric } from "@/lib/jalali";
import { formatMoneyFa, rialToToman } from "@/lib/money";
import { toPersianDigits } from "@/lib/persian";
import { prisma } from "@/server/db/prisma";

export const dynamic = "force-dynamic";

const t = getDictionary();

export default async function AdminOverviewPage(): Promise<React.JSX.Element> {
  const now = new Date();
  const startOfToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const sevenDaysAgo = new Date(startOfToday.getTime() - 6 * 24 * 60 * 60 * 1000);

  let todaySalesRial = 0n;
  let pendingOrdersCount = 0;
  let lowStockProducts: Array<{ id: string; name: string; stockQuantity: number }> =
    [];
  let chartPoints: SalesChartPoint[] = [];

  try {
    const [todayAgg, pendingCount, lowStockRows, recentPaidOrders] =
      await Promise.all([
        prisma.order.aggregate({
          where: {
            paymentStatus: "PAID",
            paidAt: { gte: startOfToday },
          },
          _sum: { payableAmountRial: true },
        }),
        prisma.order.count({
          where: { status: { in: ["PENDING_PAYMENT", "PROCESSING"] } },
        }),
        prisma.product.findMany({
          where: {
            status: "PUBLISHED",
            trackInventory: true,
            stockQuantity: { lte: 5 },
          },
          orderBy: { stockQuantity: "asc" },
          take: 6,
          select: { id: true, name: true, stockQuantity: true },
        }),
        prisma.order.findMany({
          where: {
            paymentStatus: "PAID",
            paidAt: { gte: sevenDaysAgo },
          },
          select: { paidAt: true, payableAmountRial: true },
        }),
      ]);

    todaySalesRial = todayAgg._sum.payableAmountRial ?? 0n;
    pendingOrdersCount = pendingCount;
    lowStockProducts = lowStockRows;

    const bucketMap = new Map<string, bigint>();
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(sevenDaysAgo.getTime() + i * 24 * 60 * 60 * 1000);
      bucketMap.set(formatJalaliNumeric(d), 0n);
    }
    for (const ord of recentPaidOrders) {
      if (!ord.paidAt) continue;
      const key = formatJalaliNumeric(ord.paidAt);
      bucketMap.set(key, (bucketMap.get(key) ?? 0n) + ord.payableAmountRial);
    }
    chartPoints = Array.from(bucketMap.entries()).map(([label, rial]) => ({
      label,
      salesToman: Number(rialToToman(rial)),
    }));
  } catch {
    chartPoints = [
      { label: formatJalaliNumeric(now), salesToman: 0 },
    ];
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Badge variant="success">{t.admin.shell.phaseBadge}</Badge>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="rounded-xl">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {t.admin.kpis.todaySales}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="tabular-fa text-xl font-extrabold text-foreground">
              {formatMoneyFa(todaySalesRial, "TOMAN")}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {t.admin.kpis.pendingOrders}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="tabular-fa text-xl font-extrabold text-foreground">
              {toPersianDigits(pendingOrdersCount)}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {t.admin.kpis.lowStockItems}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="tabular-fa text-xl font-extrabold text-warning">
              {toPersianDigits(lowStockProducts.length)}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {t.admin.kpis.smsQueueStatus}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm font-bold text-info">
              {t.admin.kpis.readyStatus}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="rounded-xl lg:col-span-8">
          <CardHeader>
            <CardTitle className="text-base">نمودار فروش ۷ روز اخیر (تومان)</CardTitle>
          </CardHeader>
          <CardContent>
            <SalesChart data={chartPoints} />
          </CardContent>
        </Card>

        <Card className="rounded-xl lg:col-span-4">
          <CardHeader>
            <CardTitle className="text-base">هشدار کمبود موجودی</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5">
            {lowStockProducts.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                موجودی تمام کالاها در وضعیت مناسب است.
              </p>
            ) : (
              lowStockProducts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs"
                >
                  <span className="truncate font-semibold">{p.name}</span>
                  <Badge variant="warning" className="tabular-fa">
                    {`${toPersianDigits(p.stockQuantity)} عدد`}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
