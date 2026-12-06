import type { ShippingCarrier } from "@/generated/prisma/enums";
import { normalizePersianText } from "@/lib/persian";
import { IRAN_PROVINCES } from "@/lib/persian/provinces";
import { prisma } from "@/server/db/prisma";

export { IRAN_PROVINCES };

export interface ShippingMethodCandidate {
  id: string;
  carrier: ShippingCarrier;
  name: string;
  description: string | null;
  baseCostRial: bigint;
  costPerKgRial: bigint;
  freeShippingMinRial: bigint | null;
  minWeightGrams: number | null;
  maxWeightGrams: number | null;
  estimatedDaysMin: number;
  estimatedDaysMax: number;
  supportsCod: boolean;
}

export interface CalculatedShippingOption {
  methodId: string;
  carrier: ShippingCarrier;
  name: string;
  description: string | null;
  costRial: bigint;
  isFree: boolean;
  estimatedDaysMin: number;
  estimatedDaysMax: number;
  supportsCod: boolean;
}

/**
 * محاسبه هزینه ارسال بر اساس وزن کل مرسوله، حداقل خرید برای ارسال رایگان و کد تخفیف ارسال رایگان.
 */
export function calculateShippingMethodCost(
  method: ShippingMethodCandidate,
  params: {
    subtotalAfterDiscountRial: bigint;
    totalWeightGrams: number;
    freeShippingByCoupon?: boolean;
  },
): CalculatedShippingOption | null {
  if (
    method.minWeightGrams !== null &&
    params.totalWeightGrams < method.minWeightGrams
  ) {
    return null;
  }
  if (
    method.maxWeightGrams !== null &&
    params.totalWeightGrams > method.maxWeightGrams
  ) {
    return null;
  }

  const freeByThreshold =
    method.freeShippingMinRial !== null &&
    params.subtotalAfterDiscountRial >= method.freeShippingMinRial;

  if (params.freeShippingByCoupon || freeByThreshold) {
    return {
      methodId: method.id,
      carrier: method.carrier,
      name: method.name,
      description: method.description,
      costRial: 0n,
      isFree: true,
      estimatedDaysMin: method.estimatedDaysMin,
      estimatedDaysMax: method.estimatedDaysMax,
      supportsCod: method.supportsCod,
    };
  }

  // محاسبه وزن مازاد به کیلوگرم (رند به بالا)
  const extraKg =
    params.totalWeightGrams > 1000
      ? BigInt(Math.ceil((params.totalWeightGrams - 1000) / 1000))
      : 0n;
  const costRial = method.baseCostRial + extraKg * method.costPerKgRial;

  return {
    methodId: method.id,
    carrier: method.carrier,
    name: method.name,
    description: method.description,
    costRial,
    isFree: costRial === 0n,
    estimatedDaysMin: method.estimatedDaysMin,
    estimatedDaysMax: method.estimatedDaysMax,
    supportsCod: method.supportsCod,
  };
}

export async function getAvailableShippingOptions(params: {
  province: string;
  city: string;
  subtotalAfterDiscountRial: bigint;
  totalWeightGrams: number;
  freeShippingByCoupon?: boolean;
}): Promise<CalculatedShippingOption[]> {
  const normProvince = normalizePersianText(params.province);
  const normCity = normalizePersianText(params.city);

  const zones = await prisma.shippingZone.findMany({
    where: { isActive: true },
    orderBy: { priority: "desc" },
    include: {
      methods: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      },
    },
  });

  // انتخاب اولین زون منطبق با شهر/استان یا زون سراسری (آرایه خالی)
  const matchedZone =
    zones.find(
      (z) =>
        z.cities.some((c) => normalizePersianText(c) === normCity) ||
        z.provinces.some((p) => normalizePersianText(p) === normProvince),
    ) ?? zones.find((z) => z.provinces.length === 0 && z.cities.length === 0);

  if (!matchedZone) {
    return [];
  }

  const options: CalculatedShippingOption[] = [];
  for (const method of matchedZone.methods) {
    const calculated = calculateShippingMethodCost(method, {
      subtotalAfterDiscountRial: params.subtotalAfterDiscountRial,
      totalWeightGrams: params.totalWeightGrams,
      freeShippingByCoupon: params.freeShippingByCoupon,
    });
    if (calculated) {
      options.push(calculated);
    }
  }

  return options;
}

export async function getStoreTaxRatePercent(): Promise<number> {
  const setting = await prisma.siteSetting
    .findUnique({ where: { key: "tax_config" } })
    .catch(() => null);
  if (!setting || typeof setting.valueJson !== "object" || !setting.valueJson) {
    return 0;
  }
  const val = (setting.valueJson as { vatPercent?: unknown }).vatPercent;
  return typeof val === "number" && Number.isFinite(val) && val >= 0
    ? Math.min(30, val)
    : 0;
}
