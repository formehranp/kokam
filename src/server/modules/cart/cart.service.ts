import { prisma } from "@/server/db/prisma";
import { getEffectivePriceRial } from "@/server/modules/catalog/products.service";
import { getRedisStore, type RedisAtomicStore } from "@/server/redis/client";

export const GUEST_CART_COOKIE_NAME = "kokam_guest_cart";
const GUEST_CART_TTL_MS = 14 * 24 * 60 * 60 * 1000; // ۱۴ روز

export interface CartEntry {
  productId: string;
  variantId: string | null;
  quantity: number;
}

export interface GuestCartPayload {
  items: CartEntry[];
  couponCode: string | null;
}

export interface HydratedCartItem {
  productId: string;
  variantId: string | null;
  productName: string;
  productSlug: string;
  variantTitle: string | null;
  imageUrl: string | null;
  unitPriceRial: bigint;
  basePriceRial: bigint;
  quantity: number;
  availableStock: number;
  weightGrams: number;
  categoryId: string;
  lineTotalRial: bigint;
}

export interface HydratedCart {
  items: HydratedCartItem[];
  couponCode: string | null;
  subtotalRial: bigint;
  totalWeightGrams: number;
  totalQuantity: number;
}

function guestCartKey(token: string): string {
  return `cart:guest:${token}`;
}

/**
 * ادغام خالص و بدون تداخل اقلام سبد مهمان و سبد کاربر با رعایت سقف موجودی انبار.
 */
export function mergeCartEntries(
  userItems: readonly CartEntry[],
  guestItems: readonly CartEntry[],
  maxStockLookup?: (productId: string, variantId: string | null) => number,
): CartEntry[] {
  const merged = new Map<string, CartEntry>();
  const makeKey = (pId: string, vId: string | null): string => `${pId}::${vId ?? ""}`;

  for (const item of userItems) {
    if (item.quantity <= 0) continue;
    const key = makeKey(item.productId, item.variantId);
    merged.set(key, { ...item });
  }

  for (const item of guestItems) {
    if (item.quantity <= 0) continue;
    const key = makeKey(item.productId, item.variantId);
    const existing = merged.get(key);
    const combinedQty = (existing?.quantity ?? 0) + item.quantity;
    const maxAllowed = maxStockLookup
      ? Math.max(0, maxStockLookup(item.productId, item.variantId))
      : combinedQty;
    const clampedQty = Math.min(combinedQty, maxAllowed);
    if (clampedQty > 0) {
      merged.set(key, {
        productId: item.productId,
        variantId: item.variantId,
        quantity: clampedQty,
      });
    }
  }

  return Array.from(merged.values());
}

export async function readGuestCart(
  guestToken: string,
  store: RedisAtomicStore = getRedisStore(),
): Promise<GuestCartPayload> {
  if (!guestToken) return { items: [], couponCode: null };
  const raw = await store.get(guestCartKey(guestToken));
  if (!raw) return { items: [], couponCode: null };
  try {
    const parsed = JSON.parse(raw) as GuestCartPayload;
    return {
      items: Array.isArray(parsed.items) ? parsed.items : [],
      couponCode: parsed.couponCode ?? null,
    };
  } catch {
    return { items: [], couponCode: null };
  }
}

export async function writeGuestCart(
  guestToken: string,
  payload: GuestCartPayload,
  store: RedisAtomicStore = getRedisStore(),
): Promise<void> {
  await store.setPx(
    guestCartKey(guestToken),
    JSON.stringify(payload),
    GUEST_CART_TTL_MS,
  );
}

export async function clearGuestCart(
  guestToken: string,
  store: RedisAtomicStore = getRedisStore(),
): Promise<void> {
  if (!guestToken) return;
  await store.del(guestCartKey(guestToken));
}

export async function upsertCartItem(params: {
  userId?: string;
  guestToken?: string;
  productId: string;
  variantId?: string | null;
  quantityDelta: number;
  setExactQuantity?: number;
}): Promise<void> {
  const variantId = params.variantId ?? null;

  // بررسی موجودی واقعی در دیتابیس
  const product = await prisma.product.findUnique({
    where: { id: params.productId },
    select: {
      id: true,
      status: true,
      trackInventory: true,
      stockQuantity: true,
      reservedQuantity: true,
      variants: variantId
        ? {
            where: { id: variantId, isActive: true },
            select: { id: true, stockQuantity: true, reservedQuantity: true },
          }
        : undefined,
    },
  });

  if (!product || product.status !== "PUBLISHED") {
    throw new Error("محصول موردنظر در دسترس نیست.");
  }

  let availableStock = Math.max(0, product.stockQuantity - product.reservedQuantity);
  if (variantId) {
    const v = product.variants?.[0];
    if (!v) throw new Error("متغیر انتخاب‌شده معتبر نیست.");
    availableStock = Math.max(0, v.stockQuantity - v.reservedQuantity);
  }
  if (!product.trackInventory) {
    availableStock = 999;
  }

  if (params.userId) {
    const cart = await prisma.cart.upsert({
      where: { userId: params.userId },
      update: {},
      create: { userId: params.userId },
      include: { items: true },
    });

    const existing = cart.items.find(
      (i) => i.productId === params.productId && i.variantId === variantId,
    );
    const targetQty =
      params.setExactQuantity !== undefined
        ? params.setExactQuantity
        : (existing?.quantity ?? 0) + params.quantityDelta;

    if (targetQty <= 0) {
      if (existing) {
        await prisma.cartItem.delete({ where: { id: existing.id } });
      }
      return;
    }

    if (targetQty > availableStock) {
      throw new Error("تعداد درخواستی بیشتر از موجودی قابل فروش انبار است.");
    }

    if (existing) {
      await prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: targetQty },
      });
    } else {
      await prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productId: params.productId,
          variantId,
          quantity: targetQty,
        },
      });
    }
    return;
  }

  if (!params.guestToken) {
    throw new Error("شناسه سبد خرید مهمان نامعتبر است.");
  }

  const guestCart = await readGuestCart(params.guestToken);
  const idx = guestCart.items.findIndex(
    (i) => i.productId === params.productId && i.variantId === variantId,
  );
  const currentQty = idx >= 0 ? (guestCart.items[idx]?.quantity ?? 0) : 0;
  const targetQty =
    params.setExactQuantity !== undefined
      ? params.setExactQuantity
      : currentQty + params.quantityDelta;

  if (targetQty <= 0) {
    if (idx >= 0) guestCart.items.splice(idx, 1);
  } else {
    if (targetQty > availableStock) {
      throw new Error("تعداد درخواستی بیشتر از موجودی قابل فروش انبار است.");
    }
    if (idx >= 0) {
      guestCart.items[idx] = { productId: params.productId, variantId, quantity: targetQty };
    } else {
      guestCart.items.push({ productId: params.productId, variantId, quantity: targetQty });
    }
  }

  await writeGuestCart(params.guestToken, guestCart);
}

/**
 * ادغام خودکار سبد خرید مهمان (Redis) در سبد خرید کاربر (PostgreSQL) پس از ورود موفق با OTP.
 */
export async function mergeGuestCartIntoUserCart(
  userId: string,
  guestToken: string,
): Promise<void> {
  const guestCart = await readGuestCart(guestToken);
  if (guestCart.items.length === 0 && !guestCart.couponCode) {
    return;
  }

  const productIds = Array.from(new Set(guestCart.items.map((i) => i.productId)));
  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, status: "PUBLISHED" },
    select: {
      id: true,
      trackInventory: true,
      stockQuantity: true,
      reservedQuantity: true,
      variants: {
        where: { isActive: true },
        select: { id: true, stockQuantity: true, reservedQuantity: true },
      },
    },
  });

  const stockLookup = (pId: string, vId: string | null): number => {
    const p = products.find((item) => item.id === pId);
    if (!p) return 0;
    if (!p.trackInventory) return 999;
    if (vId) {
      const v = p.variants.find((vr) => vr.id === vId);
      return v ? Math.max(0, v.stockQuantity - v.reservedQuantity) : 0;
    }
    return Math.max(0, p.stockQuantity - p.reservedQuantity);
  };

  await prisma.$transaction(async (tx) => {
    const userCart = await tx.cart.upsert({
      where: { userId },
      update: guestCart.couponCode ? { couponCode: guestCart.couponCode } : {},
      create: { userId, couponCode: guestCart.couponCode },
      include: { items: true },
    });

    const merged = mergeCartEntries(
      userCart.items.map((i) => ({
        productId: i.productId,
        variantId: i.variantId,
        quantity: i.quantity,
      })),
      guestCart.items,
      stockLookup,
    );

    await tx.cartItem.deleteMany({ where: { cartId: userCart.id } });
    if (merged.length > 0) {
      await tx.cartItem.createMany({
        data: merged.map((m) => ({
          cartId: userCart.id,
          productId: m.productId,
          variantId: m.variantId,
          quantity: m.quantity,
        })),
      });
    }
  });

  await clearGuestCart(guestToken);
}

export async function hydrateCart(params: {
  userId?: string;
  guestToken?: string;
}): Promise<HydratedCart> {
  let entries: CartEntry[] = [];
  let couponCode: string | null = null;

  if (params.userId) {
    const cart = await prisma.cart.findUnique({
      where: { userId: params.userId },
      include: { items: true },
    });
    if (cart) {
      entries = cart.items.map((i) => ({
        productId: i.productId,
        variantId: i.variantId,
        quantity: i.quantity,
      }));
      couponCode = cart.couponCode;
    }
  } else if (params.guestToken) {
    const guest = await readGuestCart(params.guestToken);
    entries = guest.items;
    couponCode = guest.couponCode;
  }

  if (entries.length === 0) {
    return {
      items: [],
      couponCode,
      subtotalRial: 0n,
      totalWeightGrams: 0,
      totalQuantity: 0,
    };
  }

  const productIds = Array.from(new Set(entries.map((e) => e.productId)));
  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, status: "PUBLISHED" },
    include: {
      images: { where: { isPrimary: true }, take: 1 },
      variants: { where: { isActive: true } },
    },
  });

  const productMap = new Map(products.map((p) => [p.id, p]));
  const items: HydratedCartItem[] = [];
  let subtotalRial = 0n;
  let totalWeightGrams = 0;
  let totalQuantity = 0;

  for (const entry of entries) {
    const p = productMap.get(entry.productId);
    if (!p) continue;

    const variant = entry.variantId
      ? p.variants.find((v) => v.id === entry.variantId) ?? null
      : null;
    if (entry.variantId && !variant) continue;

    const basePriceRial = variant ? variant.priceRial : p.basePriceRial;
    const unitPriceRial = variant
      ? getEffectivePriceRial({
          basePriceRial: variant.priceRial,
          salePriceRial: variant.salePriceRial,
          saleStartsAt: variant.saleStartsAt,
          saleEndsAt: variant.saleEndsAt,
        })
      : getEffectivePriceRial(p);

    const availableStock = !p.trackInventory
      ? 999
      : variant
        ? Math.max(0, variant.stockQuantity - variant.reservedQuantity)
        : Math.max(0, p.stockQuantity - p.reservedQuantity);

    const qty = Math.min(entry.quantity, Math.max(1, availableStock));
    const weight = variant?.weightGrams ?? p.weightGrams;
    const lineTotalRial = unitPriceRial * BigInt(qty);

    items.push({
      productId: p.id,
      variantId: variant?.id ?? null,
      productName: p.name,
      productSlug: p.slug,
      variantTitle: variant?.title ?? null,
      imageUrl: p.images[0]?.url ?? null,
      unitPriceRial,
      basePriceRial,
      quantity: qty,
      availableStock,
      weightGrams: weight,
      categoryId: p.primaryCategoryId,
      lineTotalRial,
    });

    subtotalRial += lineTotalRial;
    totalWeightGrams += weight * qty;
    totalQuantity += qty;
  }

  return {
    items,
    couponCode,
    subtotalRial,
    totalWeightGrams,
    totalQuantity,
  };
}
