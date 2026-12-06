import { NextResponse } from "next/server";
import { z } from "zod";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import { getOwnedAddressOrThrow } from "@/server/modules/addresses/address.service";
import { hydrateCart } from "@/server/modules/cart/cart.service";
import { validateCouponForUser } from "@/server/modules/promotions/coupon.service";
import {
  AuthorizationError,
  requireAuthenticatedActor,
} from "@/server/modules/rbac/permissions";
import {
  getAvailableShippingOptions,
  getStoreTaxRatePercent,
} from "@/server/modules/shipping/shipping.service";

const quoteSchema = z.object({
  addressId: z.string().min(1),
});

export async function POST(request: Request): Promise<NextResponse> {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json(
      { ok: false, message: "درخواست نامعتبر است." },
      { status: 403 },
    );
  }

  try {
    const actor = await requireAuthenticatedActor();
    const raw: unknown = await request.json();
    const parsed = quoteSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "نشانی انتخاب‌شده معتبر نیست." },
        { status: 400 },
      );
    }

    const address = await getOwnedAddressOrThrow(actor.id, parsed.data.addressId);
    const cart = await hydrateCart({ userId: actor.id });
    if (cart.items.length === 0) {
      return NextResponse.json(
        { ok: false, message: "سبد خرید شما خالی است." },
        { status: 400 },
      );
    }

    let discountRial = 0n;
    let freeShippingByCoupon = false;
    if (cart.couponCode) {
      const couponEval = await validateCouponForUser({
        rawCode: cart.couponCode,
        userId: actor.id,
        subtotalRial: cart.subtotalRial,
        cartCategoryIds: cart.items.map((i) => i.categoryId),
      });
      if (couponEval.valid) {
        discountRial = couponEval.discountRial;
        freeShippingByCoupon = couponEval.freeShipping;
      }
    }

    const subtotalAfterDiscount = cart.subtotalRial - discountRial;
    const [options, taxRatePercent] = await Promise.all([
      getAvailableShippingOptions({
        province: address.province,
        city: address.city,
        subtotalAfterDiscountRial: subtotalAfterDiscount,
        totalWeightGrams: cart.totalWeightGrams,
        freeShippingByCoupon,
      }),
      getStoreTaxRatePercent(),
    ]);

    return NextResponse.json(
      {
        ok: true,
        subtotalRial: cart.subtotalRial.toString(),
        discountRial: discountRial.toString(),
        taxRatePercent,
        options: options.map((o) => ({
          ...o,
          costRial: o.costRial.toString(),
        })),
      },
      { status: 200 },
    );
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json(
        { ok: false, message: err.message },
        { status: err.statusCode },
      );
    }
    return NextResponse.json(
      { ok: false, message: "خطا در محاسبه هزینه ارسال." },
      { status: 500 },
    );
  }
}
