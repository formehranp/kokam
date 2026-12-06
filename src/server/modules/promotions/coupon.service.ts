import type { CouponType } from "@/generated/prisma/enums";
import { normalizePersianText, toEnglishDigits } from "@/lib/persian";
import { prisma } from "@/server/db/prisma";

export interface CouponEvaluationInput {
  code: string;
  type: CouponType;
  value: bigint;
  maxDiscountRial: bigint | null;
  minOrderAmountRial: bigint | null;
  startsAt: Date | null;
  endsAt: Date | null;
  usageLimitTotal: number | null;
  usageLimitPerUser: number;
  usedCount: number;
  isActive: boolean;
  allowedCategoryIds: string[];
  allowedUserIds: string[];
}

export interface CouponEvaluationContext {
  userId: string;
  userPreviousUsageCount: number;
  subtotalRial: bigint;
  cartCategoryIds: string[];
  now?: Date;
}

export type CouponEvaluationResult =
  | {
      valid: true;
      discountRial: bigint;
      freeShipping: boolean;
    }
  | {
      valid: false;
      reason: string;
    };

export function normalizeCouponCode(raw: string): string {
  return normalizePersianText(toEnglishDigits(raw))
    .replace(/\s+/g, "")
    .toUpperCase();
}

/**
 * ارزیابی دقیق و سروری قواعد کد تخفیف روی مبالغ ریالی BigInt.
 */
export function evaluateCouponRules(
  coupon: CouponEvaluationInput,
  ctx: CouponEvaluationContext,
): CouponEvaluationResult {
  const now = ctx.now ?? new Date();

  if (!coupon.isActive) {
    return { valid: false, reason: "این کد تخفیف غیرفعال شده است." };
  }
  if (coupon.startsAt && now < coupon.startsAt) {
    return { valid: false, reason: "زمان استفاده از این کد تخفیف هنوز فرا نرسیده است." };
  }
  if (coupon.endsAt && now > coupon.endsAt) {
    return { valid: false, reason: "مهلت استفاده از این کد تخفیف به پایان رسیده است." };
  }
  if (
    coupon.usageLimitTotal !== null &&
    coupon.usedCount >= coupon.usageLimitTotal
  ) {
    return { valid: false, reason: "سقف تعداد استفاده از این کد تخفیف تکمیل شده است." };
  }
  if (ctx.userPreviousUsageCount >= coupon.usageLimitPerUser) {
    return { valid: false, reason: "شما قبلاً از این کد تخفیف استفاده کرده‌اید." };
  }
  if (
    coupon.minOrderAmountRial !== null &&
    ctx.subtotalRial < coupon.minOrderAmountRial
  ) {
    return { valid: false, reason: "مبلغ سبد خرید به حداقل نصاب کد تخفیف نرسیده است." };
  }
  if (
    coupon.allowedUserIds.length > 0 &&
    !coupon.allowedUserIds.includes(ctx.userId)
  ) {
    return { valid: false, reason: "این کد تخفیف برای حساب کاربری شما تعریف نشده است." };
  }
  if (
    coupon.allowedCategoryIds.length > 0 &&
    !ctx.cartCategoryIds.some((c) => coupon.allowedCategoryIds.includes(c))
  ) {
    return { valid: false, reason: "این کد تخفیف شامل کالاهای سبد خرید شما نمی‌شود." };
  }

  if (coupon.type === "FREE_SHIPPING") {
    return { valid: true, discountRial: 0n, freeShipping: true };
  }

  if (coupon.type === "FIXED_AMOUNT") {
    const discountRial =
      coupon.value > ctx.subtotalRial ? ctx.subtotalRial : coupon.value;
    return { valid: true, discountRial, freeShipping: false };
  }

  // PERCENTAGE
  const percentClamped = coupon.value > 100n ? 100n : coupon.value < 0n ? 0n : coupon.value;
  let discountRial = (ctx.subtotalRial * percentClamped) / 100n;
  if (
    coupon.maxDiscountRial !== null &&
    discountRial > coupon.maxDiscountRial
  ) {
    discountRial = coupon.maxDiscountRial;
  }
  if (discountRial > ctx.subtotalRial) {
    discountRial = ctx.subtotalRial;
  }

  return { valid: true, discountRial, freeShipping: false };
}

export async function validateCouponForUser(params: {
  rawCode: string;
  userId: string;
  subtotalRial: bigint;
  cartCategoryIds: string[];
}): Promise<
  | ({ valid: true; couponId: string; code: string } & Extract<
      CouponEvaluationResult,
      { valid: true }
    >)
  | Extract<CouponEvaluationResult, { valid: false }>
> {
  const code = normalizeCouponCode(params.rawCode);
  if (!code) {
    return { valid: false, reason: "کد تخفیف واردشده معتبر نیست." };
  }

  const coupon = await prisma.coupon.findUnique({
    where: { code },
    include: {
      allowedCategories: { select: { categoryId: true } },
      allowedUsers: { select: { userId: true } },
    },
  });

  if (!coupon) {
    return { valid: false, reason: "کد تخفیف یافت نشد." };
  }

  const userPreviousUsageCount = await prisma.order.count({
    where: {
      userId: params.userId,
      couponId: coupon.id,
      status: { not: "CANCELLED" },
    },
  });

  const evaluated = evaluateCouponRules(
    {
      code: coupon.code,
      type: coupon.type,
      value: coupon.value,
      maxDiscountRial: coupon.maxDiscountRial,
      minOrderAmountRial: coupon.minOrderAmountRial,
      startsAt: coupon.startsAt,
      endsAt: coupon.endsAt,
      usageLimitTotal: coupon.usageLimitTotal,
      usageLimitPerUser: coupon.usageLimitPerUser,
      usedCount: coupon.usedCount,
      isActive: coupon.isActive,
      allowedCategoryIds: coupon.allowedCategories.map((c) => c.categoryId),
      allowedUserIds: coupon.allowedUsers.map((u) => u.userId),
    },
    {
      userId: params.userId,
      userPreviousUsageCount,
      subtotalRial: params.subtotalRial,
      cartCategoryIds: params.cartCategoryIds,
    },
  );

  if (!evaluated.valid) {
    return evaluated;
  }

  return {
    valid: true,
    couponId: coupon.id,
    code: coupon.code,
    discountRial: evaluated.discountRial,
    freeShipping: evaluated.freeShipping,
  };
}
