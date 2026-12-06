import * as React from "react";
import { notFound, redirect } from "next/navigation";
import { formatJalaliDateTime } from "@/lib/jalali";
import { formatMoneyFa } from "@/lib/money";
import { toPersianDigits } from "@/lib/persian";
import { prisma } from "@/server/db/prisma";
import {
  getVerifiedActor,
  hasPermission,
} from "@/server/modules/rbac/permissions";

export const dynamic = "force-dynamic";

export default async function AdminOrderPrintPage(props: {
  params: Promise<{ id: string }>;
}): Promise<React.JSX.Element> {
  const actor = await getVerifiedActor();
  if (!actor || !hasPermission(actor.role, "orders:read")) {
    redirect("/admin");
  }

  const { id } = await props.params;
  const order = await prisma.order
    .findUnique({
      where: { id },
      include: { items: true },
    })
    .catch(() => null);

  if (!order) {
    notFound();
  }

  const addr = order.addressSnapshot as {
    recipientName?: string;
    recipientPhone?: string;
    province?: string;
    city?: string;
    postalCode?: string;
    fullAddress?: string;
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 bg-white p-6 text-black print:p-0">
      <div className="flex items-center justify-between border-b-2 border-black pb-4">
        <div>
          <h1 className="text-xl font-extrabold">فاکتور فروش فروشگاه کوکام</h1>
          <p className="tabular-fa text-xs">
            {`شماره سفارش: ${toPersianDigits(order.orderNumber)} | تاریخ: ${formatJalaliDateTime(order.createdAt)}`}
          </p>
        </div>
        <div className="tabular-fa text-end text-xs">
          <p>{`روش ارسال: ${order.shippingMethodName}`}</p>
          {order.trackingCode ? (
            <p>{`کد رهگیری: ${toPersianDigits(order.trackingCode)}`}</p>
          ) : null}
        </div>
      </div>

      {/* برچسب پستی استاندارد گیرنده */}
      <div className="rounded-lg border-2 border-dashed border-black p-4 text-sm">
        <p className="font-bold">برچسب پستی گیرنده:</p>
        <p className="mt-1">
          {`${addr.recipientName ?? ""} — موبایل: ${toPersianDigits(addr.recipientPhone ?? "")}`}
        </p>
        <p>{`${addr.province ?? ""}، ${addr.city ?? ""}، ${addr.fullAddress ?? ""}`}</p>
        <p className="tabular-fa mt-1 text-base font-extrabold">
          {`کدپستی: ${toPersianDigits(addr.postalCode ?? "")}`}
        </p>
      </div>

      <table className="w-full border-collapse border border-black text-start text-xs">
        <thead>
          <tr className="bg-gray-100">
            <th className="border border-black p-2 text-start">کالا</th>
            <th className="border border-black p-2 text-center">تعداد</th>
            <th className="border border-black p-2 text-end">مبلغ واحد</th>
            <th className="border border-black p-2 text-end">جمع کل</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.id}>
              <td className="border border-black p-2">
                {item.productNameSnapshot}
                {item.variantTitleSnapshot ? ` (${item.variantTitleSnapshot})` : ""}
              </td>
              <td className="tabular-fa border border-black p-2 text-center">
                {toPersianDigits(item.quantity)}
              </td>
              <td className="tabular-fa border border-black p-2 text-end">
                {formatMoneyFa(item.unitPriceRial, "TOMAN")}
              </td>
              <td className="tabular-fa border border-black p-2 text-end">
                {formatMoneyFa(item.totalPriceRial, "TOMAN")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex flex-col items-end gap-1 text-sm font-bold">
        <p className="tabular-fa">{`جمع کالاها: ${formatMoneyFa(order.subtotalRial, "TOMAN")}`}</p>
        <p className="tabular-fa">{`تخفیف: ${formatMoneyFa(order.discountRial, "TOMAN")}`}</p>
        <p className="tabular-fa">{`ارسال: ${formatMoneyFa(order.shippingCostRial, "TOMAN")}`}</p>
        <p className="tabular-fa">{`مالیات: ${formatMoneyFa(order.taxAmountRial, "TOMAN")}`}</p>
        <p className="tabular-fa text-base font-extrabold">
          {`مبلغ نهایی: ${formatMoneyFa(order.payableAmountRial, "TOMAN")}`}
        </p>
      </div>
    </div>
  );
}
