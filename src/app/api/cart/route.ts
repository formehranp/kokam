import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { env } from "@/lib/env";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import {
  GUEST_CART_COOKIE_NAME,
  hydrateCart,
  mergeGuestCartIntoUserCart,
  upsertCartItem,
} from "@/server/modules/cart/cart.service";
import { getVerifiedActor } from "@/server/modules/rbac/permissions";

const cartMutationSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().nullable().optional(),
  quantityDelta: z.number().int().min(-50).max(50).default(1),
  setExactQuantity: z.number().int().min(0).max(99).optional(),
});

async function resolveCartContext(createGuestIfMissing: boolean): Promise<{
  userId?: string;
  guestToken?: string;
  newGuestToken?: string;
}> {
  const actor = await getVerifiedActor();
  const cookieStore = await cookies();
  const existingGuestToken = cookieStore.get(GUEST_CART_COOKIE_NAME)?.value;

  if (actor) {
    if (existingGuestToken) {
      await mergeGuestCartIntoUserCart(actor.id, existingGuestToken).catch(
        () => undefined,
      );
    }
    return { userId: actor.id };
  }

  if (existingGuestToken) {
    return { guestToken: existingGuestToken };
  }

  if (createGuestIfMissing) {
    const token = randomUUID();
    return { guestToken: token, newGuestToken: token };
  }

  return {};
}

function attachGuestCookie(
  response: NextResponse,
  token?: string,
  clear?: boolean,
): NextResponse {
  if (clear) {
    response.cookies.delete(GUEST_CART_COOKIE_NAME);
  } else if (token) {
    response.cookies.set(GUEST_CART_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: env.NODE_ENV === "production",
      path: "/",
      maxAge: 14 * 24 * 60 * 60,
    });
  }
  return response;
}

export async function GET(): Promise<NextResponse> {
  try {
    const ctx = await resolveCartContext(false);
    const hydrated = await hydrateCart(ctx);

    const res = NextResponse.json(
      {
        ok: true,
        cart: {
          ...hydrated,
          subtotalRial: hydrated.subtotalRial.toString(),
          items: hydrated.items.map((i) => ({
            ...i,
            unitPriceRial: i.unitPriceRial.toString(),
            basePriceRial: i.basePriceRial.toString(),
            lineTotalRial: i.lineTotalRial.toString(),
          })),
        },
      },
      { status: 200 },
    );

    return attachGuestCookie(res, undefined, Boolean(ctx.userId));
  } catch {
    return NextResponse.json(
      { ok: false, message: "خطا در دریافت سبد خرید." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json(
      { ok: false, message: "درخواست نامعتبر است." },
      { status: 403 },
    );
  }

  try {
    const raw: unknown = await request.json();
    const parsed = cartMutationSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "اطلاعات سبد خرید نامعتبر است." },
        { status: 400 },
      );
    }

    const ctx = await resolveCartContext(true);
    await upsertCartItem({
      userId: ctx.userId,
      guestToken: ctx.guestToken,
      productId: parsed.data.productId,
      variantId: parsed.data.variantId ?? null,
      quantityDelta: parsed.data.quantityDelta,
      setExactQuantity: parsed.data.setExactQuantity,
    });

    const hydrated = await hydrateCart(ctx);
    const res = NextResponse.json(
      {
        ok: true,
        cart: {
          ...hydrated,
          subtotalRial: hydrated.subtotalRial.toString(),
          items: hydrated.items.map((i) => ({
            ...i,
            unitPriceRial: i.unitPriceRial.toString(),
            basePriceRial: i.basePriceRial.toString(),
            lineTotalRial: i.lineTotalRial.toString(),
          })),
        },
      },
      { status: 200 },
    );

    return attachGuestCookie(res, ctx.newGuestToken, Boolean(ctx.userId));
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : "خطای سبد خرید" },
      { status: 400 },
    );
  }
}
