import * as React from "react";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getDictionary } from "@/i18n";
import { formatMoneyFa } from "@/lib/money";
import { toPersianDigits } from "@/lib/persian";
import { prisma } from "@/server/db/prisma";
import {
  getVerifiedActor,
  hasPermission,
} from "@/server/modules/rbac/permissions";

export const dynamic = "force-dynamic";

const t = getDictionary();

export default async function AdminMarketingPage(): Promise<React.JSX.Element> {
  const actor = await getVerifiedActor();
  if (!actor || !hasPermission(actor.role, "marketing:manage")) {
    redirect("/admin");
  }

  const coupons = await prisma.coupon
    .findMany({ orderBy: { createdAt: "desc" }, take: 50 })
    .catch(() => []);

  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-lg font-extrabold text-foreground">
        {t.checkout.admin.marketingTitle}
      </h2>

      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle className="text-base">کدهای تخفیف ثبت‌شده</CardTitle>
        </CardHeader>
        <CardContent>
          {coupons.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              هنوز کد تخفیفی ثبت نشده است.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="py-2 text-start">کد</th>
                    <th className="py-2 text-start">نوع</th>
                    <th className="py-2 text-start">مقدار</th>
                    <th className="py-2 text-start">تعداد استفاده</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {coupons.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 font-bold">{c.code}</td>
                      <td className="py-2.5 text-xs">{c.type}</td>
                      <td className="tabular-fa py-2.5">
                        {c.type === "PERCENTAGE"
                          ? `${toPersianDigits(c.value)}٪`
                          : c.type === "FIXED_AMOUNT"
                            ? formatMoneyFa(c.value, "TOMAN")
                            : "ارسال رایگان"}
                      </td>
                      <td className="tabular-fa py-2.5">
                        {toPersianDigits(c.usedCount)}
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
