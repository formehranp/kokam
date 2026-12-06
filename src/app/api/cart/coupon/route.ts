import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import { prisma } from "@/server/db/prisma";
import {
  GUEST_CART_COOKIE_NAME,
  hydrateCart,
  readGuestCart,
  writeGuestCart,
} from "@/server/modules/cart/cart.service";
import {
  normalizeCouponCode,
  validateCouponForUser,
} from "@/server/modules/promotions/coupon.service";
import { getVerifiedActor } from "@/server/modules/rbac/permissions";

const applyCouponSchema = z.object({
  code: z.string().min(2).max(60),
});

export async function POST(request: Request): Promise<NextResponse> {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json(
      { ok: false, message: "درخواست نامعتبر است." },
      { status: 403 },
    );
  }

  try {
    const raw: unknown = await request.json();
    const parsed = applyCouponSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "کد تخفیف معتبر نیست." },
        { status: 400 },
      );
    }

    const actor = await getVerifiedActor();
    if (!actor) {
      return NextResponse.json(
        { ok: false, message: "برای اعمال کد تخفیف ابتدا وارد حساب کاربری شوید." },
        { status: 401 },
      );
    }

    const hydrated = await hydrateCart({ userId: actor.id });
    if (hydrated.items.length === 0) {
      return NextResponse.json(
        { ok: false, message: "سبد خرید شما خالی است." },
        { status: 400 },
      );
    }

    const evaluation = await validateCouponForUser({
      rawCode: parsed.data.code,
      userId: actor.id,
      subtotalRial: hydrated.subtotalRial,
      cartCategoryIds: hydrated.items.map((i) => i.categoryId),
    });

    if (!evaluation.valid) {
      return NextResponse.json(
        { ok: false, message: evaluation.reason },
        { status: 400 },
      );
    }

    await prisma.cart.update({
      where: { userId: actor.id },
      data: { couponCode: evaluation.code },
    });

    return NextResponse.json(
      {
        ok: true,
        couponCode: evaluation.code,
        discountRial: evaluation.discountRial.toString(),
        freeShipping: evaluation.freeShipping,
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json(
      { ok: false, message: "خطا در بررسی کد تخفیف." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request): Promise<NextResponse> {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json(
      { ok: false, message: "درخواست نامعتبر است." },
      { status: 403 },
    );
  }

  const actor = await getVerifiedActor();
  if (actor) {
    await prisma.cart
      .update({ where: { userId: actor.id }, data: { couponCode: null } })
      .catch(() => undefined);
    return NextResponse.json({ ok: true }, { status: 200 });
  }

  const guestToken = (await cookies()).get(GUEST_CART_COOKIE_NAME)?.value;
  if (guestToken) {
    const guest = await readGuestCart(guestToken);
    await writeGuestCart(guestToken, { ...guest, couponCode: null });
  }
  return NextResponse.json({ ok: true, code: normalizeCouponCode("") }, { status: 200 });
}
