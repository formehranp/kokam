import { describe, expect, it } from "vitest";
import {
  formatJalaliDate,
  formatJalaliMonthYear,
  formatJalaliNumeric,
} from "./index";

describe("jalali date utilities", () => {
  it("formats UTC dates into Persian Jalali calendar strings with Persian digits", () => {
    const sampleUtc = new Date("2026-03-21T12:00:00.000Z"); // 1 Farvardin 1405
    expect(formatJalaliNumeric(sampleUtc)).toBe("۱۴۰۵/۰۱/۰۱");
    expect(formatJalaliDate(sampleUtc)).toContain("فروردین ۱۴۰۵");
    expect(formatJalaliMonthYear(sampleUtc)).toBe("فروردین ۱۴۰۵");
  });

  it("throws RangeError on invalid date input", () => {
    expect(() => formatJalaliDate("not-a-date")).toThrow(RangeError);
  });
});
