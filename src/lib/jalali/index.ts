import { format } from "date-fns-jalali";
import { faIR } from "date-fns-jalali/locale";
import { toPersianDigits } from "@/lib/persian";

function toValidDate(input: Date | string | number): Date {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError("تاریخ ورودی نامعتبر است");
  }
  return date;
}

/**
 * نمایش تاریخ شمسی خوانا با ارقام فارسی — مثال: «۱۴ آذر ۱۴۰۵»
 */
export function formatJalaliDate(input: Date | string | number): string {
  const date = toValidDate(input);
  return toPersianDigits(format(date, "d MMMM yyyy", { locale: faIR }));
}

/**
 * نمایش تاریخ و ساعت شمسی — مثال: «۱۴ آذر ۱۴۰۵ - ۱۴:۳۰»
 */
export function formatJalaliDateTime(input: Date | string | number): string {
  const date = toValidDate(input);
  return toPersianDigits(
    format(date, "d MMMM yyyy - HH:mm", { locale: faIR }),
  );
}

/**
 * نمایش تاریخ عددی کوتاه شمسی برای جداول و فاکتور — مثال: «۱۴۰۵/۰۹/۱۴»
 */
export function formatJalaliNumeric(input: Date | string | number): string {
  const date = toValidDate(input);
  return toPersianDigits(format(date, "yyyy/MM/dd", { locale: faIR }));
}

/**
 * نمایش ماه و سال شمسی برای برچسب تاریخ انقضای محصولات خوراکی و آرایشی — مثال: «اردیبهشت ۱۴۰۶»
 */
export function formatJalaliMonthYear(input: Date | string | number): string {
  const date = toValidDate(input);
  return toPersianDigits(format(date, "MMMM yyyy", { locale: faIR }));
}
