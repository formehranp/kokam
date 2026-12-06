# فروشگاه اینترنتی کوکام (Kokam Storefront & WooCommerce-Grade Admin)

فروشگاه اینترنتی کامل، موبایل‌محور، تمام‌فارسی و راست‌چین (`RTL`) مبتنی بر **Next.js 16 (App Router Standalone)**، **Prisma ORM v7**، **PostgreSQL 16**، **Redis 7** و سرویس پردازشگر مستقل **BullMQ Worker** — طراحی‌شده برای استقرار پایدار و بدون وابستگی خارجی روی سرورهای داخل ایران.

---

## ۱. ویژگی‌های کلیدی
- **کاملاً مستقل برای ایران:** فونت لوکال `Vazirmatn`، بدون Google Fonts یا CDN خارجی، مبالغ `BigInt` بر مبنای ریال و نمایش به تومان، تاریخ شمسی با `date-fns-jalali`.
- **احراز هویت و امنیت:** ورود موبایل + OTP هششده (انقضای ۲ دقیقه + Rate Limit موبایل و IP)، ورود ادمین با Argon2id یا OTP، ابطال فوری نشست کاربر مسدودشده از طریق Redis، کنترل دسترسی ۵ نقشه (RBAC)، محافظت CSRF/IDOR و رمزنگاری اسرار درگاه/پیامک با `AES-256-GCM`.
- **کاتالوگ و فروشگاه:** دسته‌بندی درختی چندسطحی (۴ دسته مادر در ۳ سطح) با Drag & Drop و ریدایرکت ۳۰۱ خودکار، محصولات ساده و متغیر، تاریخ انقضا، ایمپورت/اکسپورت CSV و اکسل، فیلتر Bottom Sheet موبایل، جستجوی فارسی و سبد خرید هیبریدی مهمان/کاربر.
- **درگاه پرداخت و پنل پیامک:** درگاه زرین‌پال v4 (عملیاتی + Sandbox) با قفل Idempotency، رزرو و آزادسازی خودکار موجودی در سرویس `worker`؛ پشتیبانی از کاوه‌نگار، ملی‌پیامک، sms.ir و قاصدک.
- **سئو و PWA:** اسکیماهای JSON-LD (`Product`, `BreadcrumbList`, `Organization`, `WebSite`, `FAQPage`, `Article`)، نقشه سایت پویا، `robots.ts` و مانیفست PWA لوکال.

---

## ۲. راه‌اندازی در محیط توسعه (Local)

1. کپی فایل تنظیمات و مقداردهی کلیدها:
   ```bash
   cp .env.example .env
   ```
   کلید `APP_ENCRYPTION_KEY` (۶۴ کاراکتر هگز) و `AUTH_SECRET` را تولید و در `.env` قرار دهید:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

2. نصب وابستگی‌ها، تولید کلاینت Prisma، اجرای مایگریشن و Seed دسته‌های مادر:
   ```bash
   npm install
   npx prisma generate
   npx prisma migrate dev --name init
   npm run db:seed
   ```

3. اجرای هم‌زمان وب‌اپلیکیشن و سرویس مستقل Worker:
   ```bash
   npm run dev          # http://localhost:3000
   npm run dev:worker   # پردازشگر صف پیامک و آزادسازی موجودی
   ```

---

## ۳. استقرار روی سرور لینوکس ایران با Docker Compose

1. فایل `.env` را با مقادیر واقعی پروداکشن (`DATABASE_URL`, `REDIS_URL`, `AUTH_SECRET`, `APP_ENCRYPTION_KEY`, `NEXT_PUBLIC_APP_URL`) آماده کنید.
2. بیلد و اجرای ۵ سرویس (`app`, `worker`, `postgres`, `redis`, `nginx`):
   ```bash
   docker compose up -d --build
   ```
3. اجرای مایگریشن و Seed اولیه داخل کانتینر:
   ```bash
   docker compose exec worker npx prisma migrate deploy
   docker compose exec worker npm run db:seed
   ```
4. **بکاپ‌گیری خودکار روزانه PostgreSQL:** اسکریپت [backup-postgres.sh](file:///d:/kokam/docker/scripts/backup-postgres.sh) را در `crontab` سرور ثبت کنید:
   ```cron
   0 3 * * * /path/to/kokam/docker/scripts/backup-postgres.sh >> /var/log/kokam-backup.log 2>&1
   ```

---

## ۴. دستورات تست و کنترل کیفیت
```bash
npm run typecheck    # بررسی سخت‌گیرانه TypeScript
npm run lint         # ESLint + ممیزی کلاس‌های منطقی RTL و عدم وجود TODO
CI=true npm test     # اجرای تمام تست‌های واحد و یکپارچگی Vitest
npm run build        # بیلد پروداکشن standalone
```
