# برنامه اجرایی فاز ۰ (Implementation Plan — Phase 0)

## بخش ۱: ثبت اسناد، سیستم طراحی و معماری پیشنهادی (در انتظار تأیید کاربر)

- [x] Task: بررسی مستندات آخرین نسخه پایدار کتابخانه‌ها (Next.js 16، Prisma v7، Auth.js v5، shadcn/ui RTL، BullMQ، Zod v4) با Context7
- [x] Task: طراحی سیستم دیزاین فارسی/راست‌چین با `ui-ux-pro-max` و الهام از تصویر مرجع و تثبیت در `DESIGN.md`
- [x] Task: مقداردهی اولیه Conductor (`product.md`, `product-guidelines.md`, `tech-stack.md`, `workflow.md`, `master-spec.md`) و ثبت Track/Plan برای فازهای ۰ تا ۷
- [x] Task: تدوین معماری پیشنهادی، ساختار پوشه‌ها و اسکیمای کامل Prisma (`BigInt` ریال، کاتالوگ چندسطحی، سفارش، پرداخت، پیامک، RBAC، سئو و Audit Log)
- [~] Task: ارائه معماری، ساختار پوشه‌ها، اسکیمای Prisma و خلاصه `DESIGN.md` و دریافت تأیید صریح کاربر پیش از شروع پیاده‌سازی کدهای پایه فاز ۰

## بخش ۲: پیاده‌سازی زیرساخت کد فاز ۰ (پس از تأیید معماری و اسکیما توسط کاربر)

- [ ] Task: راه‌اندازی پروژه Next.js 16 (App Router، `output: "standalone"`) با TypeScript `strict: true` و ساختار پوشه‌های مصوب
  - [ ] تنظیم `tsconfig.json` (`strict: true`, `noUncheckedIndexedAccess: true`) و ESLint (شامل قانون منع کلاس‌های فیزیکی چپ/راست)
  - [ ] تنظیم `.env.example` کامل و اعتبارسنجی متغیرهای محیطی با Zod (`src/lib/env.ts`)
- [ ] Task: استقرار اسکیمای مصوب Prisma ORM v7 و ابزارهای هسته فارسی/مالی
  - [ ] ایجاد `prisma/schema.prisma` و `prisma.config.ts` و اجرای `prisma generate`
  - [ ] پیاده‌سازی و تست واحد توابع فارسی‌ساز، نرمال‌ساز حروف/ارقام، اعتبارسنج موبایل/کدملی/کدپستی و مبدل ریال `BigInt` به تومان (`src/lib/persian/` و `src/lib/money/`)
  - [ ] پیاده‌سازی رمزنگاری `AES-256-GCM` (`src/lib/security/crypto.ts`) و لاگر ساخت‌یافته `pino`
- [ ] Task: پیکربندی پایه RTL، فونت لوکال `Vazirmatn`، سیستم ترجمه (`i18n`) و تم `shadcn/ui`
  - [ ] استقرار فایل لوکال `Vazirmatn[wght].woff2` با `next/font/local` بدون هیچ وابستگی خارجی
  - [ ] پیکربندی `components.json` (`"rtl": true`)، توکن‌های رنگی `DESIGN.md` در `globals.css` و `<DirectionProvider direction="rtl">` در Root Layout
  - [ ] ایجاد دیکشنری پایه ترجمه فارسی (`src/i18n/fa/`) و اسکلت اولیه پوسته موبایل‌محور فروشگاه و داشبورد
- [ ] Task: Phase Verification & Checkpoint (Refer to workflow.md)
  - [ ] اجرای بدون خطای `npm run typecheck`، `npm run lint`، `CI=true npm test` و `npm run build`
  - [ ] بررسی نمایش RTL در عرض‌های `360px`، `768px` و `1440px`
  - [ ] اجرای بازبینی CodeRabbit و ارائه گزارش فارسی پایان فاز ۰
