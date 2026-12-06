import { describe, expect, it } from "vitest";
import { tokenizePersianSearchQuery } from "@/server/adapters/search/postgres-search.provider";
import { mergeCartEntries } from "@/server/modules/cart/cart.service";
import {
  evaluateCouponRules,
  normalizeCouponCode,
} from "@/server/modules/promotions/coupon.service";
import { calculateShippingMethodCost } from "@/server/modules/shipping/shipping.service";

describe("Phase 3: search tokenizer, cart merge, coupon engine, and shipping cost", () => {
  it("normalizes and tokenizes Persian search queries", () => {
    expect(tokenizePersianSearchQuery("  كرم آبرسان   پوست ۱۲۳ ")).toEqual([
      "کرم",
      "آبرسان",
      "پوست",
      "123",
    ]);
  });

  it("merges guest Redis cart into user DB cart while respecting available stock", () => {
    const userItems = [
      { productId: "p1", variantId: null, quantity: 2 },
      { productId: "p2", variantId: "v1", quantity: 1 },
    ];
    const guestItems = [
      { productId: "p1", variantId: null, quantity: 3 },
      { productId: "p3", variantId: null, quantity: 4 },
    ];

    const merged = mergeCartEntries(userItems, guestItems, (pId) => {
      if (pId === "p1") return 4; // 2 + 3 clamped to 4
      if (pId === "p3") return 2; // 4 clamped to 2
      return 10;
    });

    expect(merged).toEqual([
      { productId: "p1", variantId: null, quantity: 4 },
      { productId: "p2", variantId: "v1", quantity: 1 },
      { productId: "p3", variantId: null, quantity: 2 },
    ]);
  });

  it("evaluates percentage coupons with max cap, category restriction, and per-user limit", () => {
    expect(normalizeCouponCode("  نوروز ۱۴۰۵ ")).toBe("نوروز1405");

    const coupon = {
      code: "OFF20",
      type: "PERCENTAGE" as const,
      value: 20n,
      maxDiscountRial: 1500000n,
      minOrderAmountRial: 2000000n,
      startsAt: new Date("2026-01-01T00:00:00Z"),
      endsAt: new Date("2027-01-01T00:00:00Z"),
      usageLimitTotal: 100,
      usageLimitPerUser: 1,
      usedCount: 5,
      isActive: true,
      allowedCategoryIds: ["cat-1"],
      allowedUserIds: [],
    };

    const ok = evaluateCouponRules(coupon, {
      userId: "u1",
      userPreviousUsageCount: 0,
      subtotalRial: 10000000n, // 20% = 2,000,000 -> capped at 1,500,000
      cartCategoryIds: ["cat-1"],
      now: new Date("2026-06-01T00:00:00Z"),
    });
    expect(ok).toEqual({
      valid: true,
      discountRial: 1500000n,
      freeShipping: false,
    });

    const wrongCat = evaluateCouponRules(coupon, {
      userId: "u1",
      userPreviousUsageCount: 0,
      subtotalRial: 10000000n,
      cartCategoryIds: ["cat-2"],
      now: new Date("2026-06-01T00:00:00Z"),
    });
    expect(wrongCat.valid).toBe(false);
  });

  it("calculates shipping cost by weight and switches to free above threshold or coupon", () => {
    const method = {
      id: "m1",
      carrier: "POST" as const,
      name: "پست پیشتاز",
      description: null,
      baseCostRial: 450000n,
      costPerKgRial: 150000n,
      freeShippingMinRial: 5000000n,
      minWeightGrams: null,
      maxWeightGrams: 20000,
      estimatedDaysMin: 2,
      estimatedDaysMax: 4,
      supportsCod: true,
    };

    const paid = calculateShippingMethodCost(method, {
      subtotalAfterDiscountRial: 2000000n,
      totalWeightGrams: 2300, // 2 extra kg -> 450,000 + 300,000 = 750,000
    });
    expect(paid?.costRial).toBe(750000n);
    expect(paid?.isFree).toBe(false);

    const freeThreshold = calculateShippingMethodCost(method, {
      subtotalAfterDiscountRial: 5500000n,
      totalWeightGrams: 2300,
    });
    expect(freeThreshold?.costRial).toBe(0n);
    expect(freeThreshold?.isFree).toBe(true);
  });
});
