import { describe, expect, it } from "vitest";
import {
  calculateDiscountPercent,
  calculateOrderTotals,
  formatMoneyFa,
  rialToToman,
  tomanToRial,
} from "./index";

describe("money utilities (BigInt Rial & Toman)", () => {
  it("converts accurately between Rial and Toman", () => {
    expect(tomanToRial(1250000)).toBe(12500000n);
    expect(rialToToman(12500000n)).toBe(1250000n);
  });

  it("formats Rial amounts into Persian Toman and Rial strings", () => {
    expect(formatMoneyFa(12500000n, "TOMAN")).toBe("۱٬۲۵۰٬۰۰۰ تومان");
    expect(formatMoneyFa(12500000n, "RIAL")).toBe("۱۲٬۵۰۰٬۰۰۰ ریال");
    expect(formatMoneyFa(980000n, "TOMAN", { withUnit: false })).toBe("۹۸٬۰۰۰");
  });

  it("calculates server-side order totals with discount cap, VAT, and shipping", () => {
    const result = calculateOrderTotals({
      subtotalRial: 10000000n, // 1,000,000 Toman
      discountRial: 2000000n, // 200,000 Toman
      taxRatePercent: 10, // 10% VAT on 8,000,000 Rial = 800,000 Rial
      shippingCostRial: 450000n, // 45,000 Toman
    });

    expect(result).toEqual({
      subtotalRial: 10000000n,
      discountRial: 2000000n,
      taxableAmountRial: 8000000n,
      taxAmountRial: 800000n,
      shippingCostRial: 450000n,
      payableAmountRial: 9250000n,
    });
  });

  it("clamps excessive discounts so payable subtotal never goes negative", () => {
    const result = calculateOrderTotals({
      subtotalRial: 1000000n,
      discountRial: 5000000n,
      taxRatePercent: 10,
      shippingCostRial: 0n,
    });
    expect(result.discountRial).toBe(1000000n);
    expect(result.payableAmountRial).toBe(0n);
  });

  it("computes product badge discount percentage cleanly", () => {
    expect(calculateDiscountPercent(2000000n, 1500000n)).toBe(25);
    expect(calculateDiscountPercent(2000000n, 2000000n)).toBe(0);
    expect(calculateDiscountPercent(2000000n, null)).toBe(0);
  });
});
