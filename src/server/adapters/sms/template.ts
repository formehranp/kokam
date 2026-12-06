import type { SmsEventKey } from "@/generated/prisma/enums";

export const DEFAULT_SMS_TEMPLATES: Readonly<Record<SmsEventKey, string>> = {
  OTP_LOGIN: "کد ورود شما به فروشگاه کوکام: {code}\nاین کد تا ۲ دقیقه معتبر است.",
  ORDER_CREATED:
    "{name} عزیز، سفارش شما با کد {order_id} ثبت شد و در انتظار پرداخت است.",
  PAYMENT_SUCCESS:
    "{name} عزیز، پرداخت سفارش {order_id} با موفقیت انجام شد و وارد مرحله پردازش گردید.",
  ORDER_STATUS_CHANGED:
    "وضعیت سفارش {order_id} به «{status}» تغییر یافت. فروشگاه کوکام",
  ORDER_SHIPPED:
    "{name} عزیز، سفارش {order_id} ارسال شد. کد رهگیری مرسوله: {tracking_code}",
  ORDER_CANCELLED:
    "سفارش {order_id} لغو گردید. در صورت پرداخت وجه، مبلغ به حساب شما بازگردانده می‌شود.",
  ABANDONED_CART:
    "{name} عزیز، کالاهای سبد خرید شما در کوکام منتظر تکمیل سفارش هستند.",
  BACK_IN_STOCK:
    "کالای «{product_name}» دوباره در فروشگاه کوکام موجود شد!",
};

/**
 * جایگذاری امن متغیرهای قالب پیامکی ({name}, {code}, {order_id}, {tracking_code} و ...)
 * با حذف کاراکترهای کنترلی غیرمجاز.
 */
export function renderSmsTemplate(
  template: string,
  variables: Readonly<Record<string, string | number>>,
): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (fullMatch, key: string) => {
    const rawValue = variables[key];
    if (rawValue === undefined) {
      return fullMatch;
    }
    return String(rawValue)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
      .trim();
  });
}

/**
 * ماسک کردن کد OTP در متن پیامک پیش از ذخیره در جدول لاگ دیتابیس تا ادمین‌ها کد فعال کاربر را نبینند.
 */
export function maskOtpInMessage(message: string, otpCode?: string): string {
  if (!otpCode) {
    return message;
  }
  return message.split(otpCode).join("******");
}
