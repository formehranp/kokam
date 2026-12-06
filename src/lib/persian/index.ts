const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"] as const;
const ARABIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"] as const;

const PERSIAN_DIGIT_MAP: Readonly<Record<string, string>> = Object.fromEntries([
  ...PERSIAN_DIGITS.map((d, idx) => [d, String(idx)]),
  ...ARABIC_DIGITS.map((d, idx) => [d, String(idx)]),
]);

/**
 * تبدیل ارقام فارسی (۰-۹) و عربی (٠-٩) به ارقام انگلیسی (0-9).
 */
export function toEnglishDigits(input: string): string {
  return input.replace(/[۰-۹٠-٩]/g, (char) => PERSIAN_DIGIT_MAP[char] ?? char);
}

/**
 * تبدیل ارقام انگلیسی و عربی به ارقام استاندارد فارسی (۰-۹).
 */
export function toPersianDigits(input: string | number | bigint): string {
  const normalized = toEnglishDigits(String(input));
  return normalized.replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)] ?? digit);
}

/**
 * نرمال‌سازی حروف فارسی (ی/ي/ئ، ک/ك، ه/ة)، ارقام به انگلیسی و حذف فاصله‌های تکراری با حفظ نیم‌فاصله میانی.
 */
export function normalizePersianText(input: string): string {
  return toEnglishDigits(input)
    .normalize("NFC")
    .replace(/[\u064A\u0649\u0626]/g, "ی")
    .replace(/\u0643/g, "ک")
    .replace(/\u0629/g, "ه")
    .replace(/[\u064B-\u065F\u0670]/g, "") // حذف اعراب
    .replace(/\u200c{2,}/g, "\u200c")
    .replace(/^[\s\u200c]+|[\s\u200c]+$/g, "")
    .replace(/[ \t]+/g, " ");
}

/**
 * نرمال‌سازی شماره موبایل ایران به فرمت استاندارد 09xxxxxxxxx.
 * در صورت نامعتبر بودن، null برمی‌گرداند.
 */
export function normalizeIranianPhone(rawPhone: string): string | null {
  const cleaned = toEnglishDigits(rawPhone).replace(/[\s\-().]/g, "");

  let normalized = cleaned;
  if (normalized.startsWith("+98")) {
    normalized = `0${normalized.slice(3)}`;
  } else if (normalized.startsWith("0098")) {
    normalized = `0${normalized.slice(4)}`;
  } else if (normalized.startsWith("98") && normalized.length === 12) {
    normalized = `0${normalized.slice(2)}`;
  } else if (normalized.startsWith("9") && normalized.length === 10) {
    normalized = `0${normalized}`;
  }

  return /^09\d{9}$/.test(normalized) ? normalized : null;
}

export function isValidIranianPhone(rawPhone: string): boolean {
  return normalizeIranianPhone(rawPhone) !== null;
}

/**
 * اعتبارسنجی کدپستی ۱۰ رقمی ایران (ارقام ۱ تا ۹ بدون ۰ و ۲ در پنج رقم اول بر اساس استاندارد پست ایران).
 */
export function normalizeIranianPostalCode(rawPostalCode: string): string | null {
  const digits = toEnglishDigits(rawPostalCode).replace(/[\s\-]/g, "");
  if (!/^\d{10}$/.test(digits)) {
    return null;
  }
  // جلوگیری از کدهای ساختگی تکراری مثل 1111111111 یا وجود ارقام ۰ و ۲ در پنج رقم اول
  if (/^(\d)\1{9}$/.test(digits) || /[02]/.test(digits.slice(0, 5))) {
    return null;
  }
  return digits;
}

export function isValidIranianPostalCode(rawPostalCode: string): boolean {
  return normalizeIranianPostalCode(rawPostalCode) !== null;
}

/**
 * اعتبارسنجی کد ملی ۱۰ رقمی ایران با الگوریتم رسمی رقم کنترلی (Modulo 11).
 */
export function isValidIranianNationalCode(rawCode: string): boolean {
  const digits = toEnglishDigits(rawCode).replace(/[\s\-]/g, "");
  if (!/^\d{10}$/.test(digits)) {
    return false;
  }
  if (/^(\d)\1{9}$/.test(digits)) {
    return false;
  }

  const checkDigit = Number(digits[9]);
  let sum = 0;
  for (let i = 0; i < 9; i += 1) {
    sum += Number(digits[i]) * (10 - i);
  }
  const remainder = sum % 11;

  return remainder < 2
    ? checkDigit === remainder
    : checkDigit === 11 - remainder;
}

/**
 * ساخت اسلاگ فارسی تمیز، یکتاپسند و سئوپسند.
 */
export function createPersianSlug(title: string): string {
  const normalized = normalizePersianText(title).toLowerCase();
  return normalized
    .replace(/\u200c/g, "-")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * رمزگشایی ایمن پارامتر [slug] فارسی در مسیرهای داینامیک بدون پرتاب خطای URIError روی ورودی معیوب.
 */
export function safeDecodeSlug(encodedSlug: string): string {
  try {
    const decoded = decodeURIComponent(encodedSlug);
    return normalizePersianText(decoded);
  } catch {
    return normalizePersianText(encodedSlug);
  }
}
