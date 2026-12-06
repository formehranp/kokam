# برنامه اجرایی (فاز ۱ — احراز هویت OTP، لایه پیامکی، سرویس Worker (BullMQ)، کاربران و نقش‌ها (RBAC))

## تسک‌های اجرایی فاز

- [x] Task: پیاده‌سازی کلاینت Redis، محدودکننده نرخ (Rate Limiter) و قفل‌های توزیع‌شده
  - [x] نوشتن تست‌های واحد برای الگوریتم Rate Limit موبایل و IP و قفل مالکیت‌محور
  - [x] پیاده‌سازی اتصال پایدار `ioredis` و کلیدهای وضعیت نشست/مسدودسازی کاربران با اسکریپت‌های اتمیک Lua
- [x] Task: پیاده‌سازی لایه انتزاعی `SmsProvider` و سرویس مستقل BullMQ Worker
  - [x] پیاده‌سازی آداپتورهای کاوه‌نگار، ملی‌پیامک، sms.ir، قاصدک و Mock به همراه رمزگشایی AES-256-GCM و ثبت لاگ تحویل (با ماسک کردن OTP)
  - [x] راه‌اندازی پروسس مجزای `src/worker/index.ts` برای صف `sms-queue` با خاموشی ایمن (`SIGINT`/`SIGTERM`) و قالب‌های متغیردار
- [x] Task: پیاده‌سازی موتور OTP، Auth.js v5 و صفحات ورود/ثبت‌نام موبایل‌محور RTL
  - [x] نوشتن تست‌های واحد و یکپارچگی برای تولید، هش HMAC، انقضای ۲ دقیقه‌ای، مصرف اتمیک ضد Race Condition و قفل تلاش ناموفق OTP
  - [x] پیاده‌سازی صفحات ورود موبایل+OTP مشتری (`/login`) و ورود دوگانه ایمیل+رمز Argon2id / موبایل+OTP ادمین (`/admin-login`) منطبق بر `DESIGN.md`
- [x] Task: پیاده‌سازی سیستم RBAC، مسدودسازی فوری کاربر از Redis و Audit Log
  - [x] پیاده‌سازی پروکسی `src/proxy.ts` (Fail-Closed) و گاردهای سروری بررسی نقش و مسدودسازی
  - [x] ساخت بخش مدیریت کاربران و نقش‌ها (`/admin/customers`) به همراه API تغییر نقش/مسدودسازی فوری و ثبت Audit Log
- [x] Task: Phase Verification & Checkpoint (Refer to workflow.md)
  - [x] اجرای بدون خطای ۳۴ تست واحد/یکپارچگی، `tsc --noEmit`، ESLint، ممیزی RTL و بیلد پروداکشن `next build`

## Phase: Review Fixes
- [x] Task: Apply security review fixes (enforce fail-closed session validation when both Redis & DB are unreachable + IP rate-limiting against admin password spraying)
