import { NextResponse } from "next/server";
import { z } from "zod";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import { placeOrderFromUserCart } from "@/server/modules/orders/orders.service";
import {
  AuthorizationError,
  requireAuthenticatedActor,
} from "@/server/modules/rbac/permissions";

const checkoutBodySchema = z.object({
  addressId: z.string().min(1),
  shippingMethodId: z.string().min(1),
  paymentMethod: z.enum(["ONLINE_GATEWAY", "CASH_ON_DELIVERY"]),
  customerNote: z.string().max(500).optional(),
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
    const parsed = checkoutBodySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "اطلاعات تسویه‌حساب کامل نیست." },
        { status: 400 },
      );
    }

    const result = await placeOrderFromUserCart({
      userId: actor.id,
      userPhone: actor.phone,
      userName: actor.name,
      addressId: parsed.data.addressId,
      shippingMethodId: parsed.data.shippingMethodId,
      paymentMethod: parsed.data.paymentMethod,
      customerNote: parsed.data.customerNote,
    });

    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json(
        { ok: false, message: err.message },
        { status: err.statusCode },
      );
    }
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : "خطا در ثبت سفارش" },
      { status: 400 },
    );
  }
}
