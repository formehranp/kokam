import { toPersianDigits } from "@/lib/persian";

export type CurrencyDisplayUnit = "TOMAN" | "RIAL";

const CURRENCY_LABELS: Readonly<Record<CurrencyDisplayUnit, string>> = {
  TOMAN: "تومان",
  RIAL: "ریال",
};

/**
 * تبدیل مبلغ ریال (BigInt) به تومان (BigInt) با تقسیم صحیح بر ۱۰.
 */
export function rialToToman(amountRial: bigint): bigint {
  return amountRial / 10n;
}

/**
 * تبدیل مبلغ تومان به ریال (BigInt) برای ذخیره در دیتابیس.
 */
export function tomanToRial(amountToman: bigint | number): bigint {
  const normalized =
    typeof amountToman === "bigint"
      ? amountToman
      : BigInt(Math.trunc(amountToman));
  return normalized * 10n;
}

/**
 * درج جداکننده هزارگان فارسی (٬) روی رشته عددی.
 */
export function formatWithThousandSeparator(value: bigint): string {
  const isNegative = value < 0n;
  const absStr = (isNegative ? -value : value).toString();
  const grouped = absStr.replace(/\B(?=(\d{3})+(?!\d))/g, "٬");
  const persian = toPersianDigits(grouped);
  return isNegative ? `-${persian}` : persian;
}

/**
 * فرمت نمایشی مبلغ بر اساس واحد انتخابی فروشگاه (پیش‌فرض: تومان) از روی مقدار ریالی دیتابیس.
 */
export function formatMoneyFa(
  amountRial: bigint,
  unit: CurrencyDisplayUnit = "TOMAN",
  options?: { withUnit?: boolean },
): string {
  const displayValue = unit === "TOMAN" ? rialToToman(amountRial) : amountRial;
  const formattedNumber = formatWithThousandSeparator(displayValue);
  if (options?.withUnit === false) {
    return formattedNumber;
  }
  return `${formattedNumber} ${CURRENCY_LABELS[unit]}`;
}

export interface OrderPricingInput {
  subtotalRial: bigint;
  discountRial?: bigint;
  taxRatePercent?: number;
  shippingCostRial?: bigint;
}

export interface OrderPricingResult {
  subtotalRial: bigint;
  discountRial: bigint;
  taxableAmountRial: bigint;
  taxAmountRial: bigint;
  shippingCostRial: bigint;
  payableAmountRial: bigint;
}

/**
 * محاسبه دقیق و بدون خطای ممیز شناور سروری برای سبد خرید و سفارش (بر مبنای ریال BigInt).
 */
export function calculateOrderTotals(
  input: OrderPricingInput,
): OrderPricingResult {
  if (input.subtotalRial < 0n) {
    throw new RangeError("جمع جزء سفارش نمی‌تواند منفی باشد");
  }

  const rawDiscount = input.discountRial ?? 0n;
  const clampedDiscount =
    rawDiscount < 0n
      ? 0n
      : rawDiscount > input.subtotalRial
        ? input.subtotalRial
        : rawDiscount;

  const taxableAmountRial = input.subtotalRial - clampedDiscount;

  const taxBasisPoints = BigInt(
    Math.round(Math.max(0, input.taxRatePercent ?? 0) * 100),
  );
  const taxAmountRial = (taxableAmountRial * taxBasisPoints) / 10000n;

  const shippingCostRial =
    (input.shippingCostRial ?? 0n) < 0n ? 0n : (input.shippingCostRial ?? 0n);

  const payableAmountRial =
    taxableAmountRial + taxAmountRial + shippingCostRial;

  return {
    subtotalRial: input.subtotalRial,
    discountRial: clampedDiscount,
    taxableAmountRial,
    taxAmountRial,
    shippingCostRial,
    payableAmountRial,
  };
}

/**
 * محاسبه درصد تخفیف نمایشی کارت محصول (عدد صحیح بین ۰ تا ۹۹).
 */
export function calculateDiscountPercent(
  basePriceRial: bigint,
  salePriceRial: bigint | null | undefined,
): number {
  if (
    salePriceRial === null ||
    salePriceRial === undefined ||
    basePriceRial <= 0n ||
    salePriceRial >= basePriceRial
  ) {
    return 0;
  }
  const diff = basePriceRial - salePriceRial;
  const percent = Number((diff * 100n) / basePriceRial);
  return Math.min(99, Math.max(1, percent));
}
