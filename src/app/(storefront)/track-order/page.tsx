import * as React from "react";
import { Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatJalaliDateTime } from "@/lib/jalali";
import { formatMoneyFa } from "@/lib/money";
import { toEnglishDigits, toPersianDigits } from "@/lib/persian";
import { prisma } from "@/server/db/prisma";

export const dynamic = "force-dynamic";

export default async function TrackOrderPage(props: {
  searchParams: Promise<{ orderNumber?: string }>;
}): Promise<React.JSX.Element> {
  const sp = await props.searchParams;
  const orderNumber = sp.orderNumber
    ? toEnglishDigits(sp.orderNumber).trim().toUpperCase()
    : "";

  const order = orderNumber
    ? await prisma.order
        .findUnique({
          where: { orderNumber },
          select: {
            orderNumber: true,
            status: true,
            paymentStatus: true,
            payableAmountRial: true,
            shippingMethodName: true,
            trackingCode: true,
            createdAt: true,
          },
        })
        .catch(() => null)
    : null;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-10">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl font-extrabold">
            رهگیری وضعیت سفارش
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form method="get" className="flex gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 start-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                name="orderNumber"
                defaultValue={sp.orderNumber ?? ""}
                placeholder="شماره سفارش (مثلاً KKM-14050914-1001)"
                className="ps-10"
                required
              />
            </div>
            <Button type="submit">جستجو</Button>
          </form>

          {orderNumber && !order ? (
            <p className="text-sm text-destructive">
              سفارشی با این شماره یافت نشد.
            </p>
          ) : null}

          {order ? (
            <div className="flex flex-col gap-2.5 rounded-2xl border border-border bg-background p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">شماره سفارش:</span>
                <strong className="tabular-fa">{toPersianDigits(order.orderNumber)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">وضعیت:</span>
                <Badge variant="soft">{order.status}</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">مبلغ سفارش:</span>
                <span className="tabular-fa font-bold">
                  {formatMoneyFa(order.payableAmountRial, "TOMAN")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">تاریخ ثبت:</span>
                <span className="tabular-fa">
                  {formatJalaliDateTime(order.createdAt)}
                </span>
              </div>
              {order.trackingCode ? (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">کد رهگیری مرسوله:</span>
                  <strong className="tabular-fa text-primary">
                    {toPersianDigits(order.trackingCode)}
                  </strong>
                </div>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
