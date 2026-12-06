import { describe, expect, it } from "vitest";
import {
  createPersianSlug,
  isValidIranianNationalCode,
  isValidIranianPhone,
  isValidIranianPostalCode,
  normalizeIranianPhone,
  normalizeIranianPostalCode,
  normalizePersianText,
  safeDecodeSlug,
  toEnglishDigits,
  toPersianDigits,
} from "./index";

describe("persian utilities", () => {
  it("converts Persian and Arabic digits to English digits and vice versa", () => {
    expect(toEnglishDigits("۰۹۱۲۳۴۵۶۷۸۹ - ٠١٢٣٤٥٦٧٨٩")).toBe(
      "09123456789 - 0123456789",
    );
    expect(toPersianDigits(14050914)).toBe("۱۴۰۵۰۹۱۴");
    expect(toPersianDigits(250000n)).toBe("۲۵۰۰۰۰");
  });

  it("normalizes Arabic Yeh/Kaf, diacritics, and redundant spaces while keeping ZWNJ", () => {
    expect(normalizePersianText("  كرم مرطوب‌كننده   پوستِ خشك ۱۲۳  ")).toBe(
      "کرم مرطوب\u200cکننده پوست خشک 123",
    );
  });

  it("validates and normalizes Iranian mobile numbers across common formats", () => {
    expect(normalizeIranianPhone("۰۹۱۲ ۳۴۵ ۶۷۸۹")).toBe("09123456789");
    expect(normalizeIranianPhone("+989351112233")).toBe("09351112233");
    expect(normalizeIranianPhone("00989121234567")).toBe("09121234567");
    expect(normalizeIranianPhone("9121234567")).toBe("09121234567");
    expect(isValidIranianPhone("02188776655")).toBe(false);
    expect(isValidIranianPhone("0912123")).toBe(false);
  });

  it("validates 10-digit Iranian postal codes", () => {
    expect(normalizeIranianPostalCode("۱۴۱۵۵-۶۳۱۱۱")).toBe("1415563111");
    expect(isValidIranianPostalCode("1111111111")).toBe(false);
    expect(isValidIranianPostalCode("0123456789")).toBe(false);
    expect(isValidIranianPostalCode("1234567891")).toBe(false);
    expect(isValidIranianPostalCode("12345")).toBe(false);
  });

  it("validates Iranian national codes using modulo-11 checksum", () => {
    // 0084575948: sum = 0*10+0*9+8*8+4*7+5*6+7*5+5*4+9*3+4*2 = 64+28+30+35+20+27+8 = 212; 212 % 11 = 3; 11 - 3 = 8
    expect(isValidIranianNationalCode("۰۰۸۴۵۷۵۹۴۸")).toBe(true);
    expect(isValidIranianNationalCode("0084575949")).toBe(false);
    expect(isValidIranianNationalCode("1111111111")).toBe(false);
  });

  it("creates clean Persian slugs and safely decodes malformed URI slugs", () => {
    expect(createPersianSlug("شیر کم‌چرب پاستوریزه ۱.۵ لیتری!")).toBe(
      "شیر-کم-چرب-پاستوریزه-15-لیتری",
    );
    const encoded = encodeURIComponent("خانه-و-آشپزخانه");
    expect(safeDecodeSlug(encoded)).toBe("خانه-و-آشپزخانه");
    expect(safeDecodeSlug("%E0%A4%A-اسلاگ-خراب")).toBe("%E0%A4%A-اسلاگ-خراب");
  });
});
