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
import { getStoreTaxRatePercent } from "@/server/modules/shipping/shipping.service";

export const dynamic = "force-dynamic";

const t = getDictionary();

export default async function AdminShippingTaxPage(): Promise<React.JSX.Element> {
  const actor = await getVerifiedActor();
  if (!actor || !hasPermission(actor.role, "shipping_tax:manage")) {
    redirect("/admin");
  }

  const [zones, vatPercent] = await Promise.all([
    prisma.shippingZone
      .findMany({
        include: { methods: { orderBy: { sortOrder: "asc" } } },
        orderBy: { priority: "desc" },
      })
      .catch(() => []),
    getStoreTaxRatePercent(),
  ]);

  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-lg font-extrabold text-foreground">
        {t.checkout.admin.shippingTaxTitle}
      </h2>

      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle className="text-base">مالیات بر ارزش افزوده فعلی</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="tabular-fa text-xl font-extrabold text-primary">
            {`${toPersianDigits(vatPercent)}٪`}
          </p>
        </CardContent>
      </Card>

      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle className="text-base">مناطق و روش‌های ارسال</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {zones.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              هنوز منطقه ارسالی تعریف نشده است.
            </p>
          ) : (
            zones.map((z) => (
              <div
                key={z.id}
                className="rounded-xl border border-border bg-background p-4"
              >
                <h3 className="font-bold text-foreground">{z.name}</h3>
                <ul className="mt-2 flex flex-col gap-1.5 text-xs text-muted-foreground">
                  {z.methods.map((m) => (
                    <li key={m.id} className="flex justify-between">
                      <span>{`${m.name} (${m.carrier})`}</span>
                      <span className="tabular-fa font-semibold text-foreground">
                        {formatMoneyFa(m.baseCostRial, "TOMAN")}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
