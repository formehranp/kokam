# فاز ۰: معماری پیشنهادی، ساختار پوشه‌ها، اسکیمای Prisma و خلاصه سیستم طراحی

> [!IMPORTANT]
> تمامی کتابخانه‌ها و الگوهای این معماری با آخرین مستندات پایدار در **Context7** بررسی شده‌اند (از جمله **Next.js 16** با `output: "standalone"` و `src/proxy.ts`، **Prisma ORM v7** بدون موتور باینری Rust خارجی برای بیلد ۱۰۰٪ بدون تحریم در ایران، **shadcn/ui** با `<DirectionProvider direction="rtl">`، **Auth.js v5**، **BullMQ** و **Zod v4**). هیچ کد اجرایی پیش از تأیید شما روی این معماری و اسکیما نوشته نشده است.

---

## ۱. معماری کلان سیستم (System Architecture)

معماری به شکل **Modular Monolith + Isolated Background Worker** طراحی شده است تا در عین سادگی استقرار و تراکنش‌های ACID، پردازش‌های زمان‌بر (ارسال صف پیامک و آزادسازی خودکار موجودی سفارش‌های پرداخت‌نشده) هرگز پروسس وب Next.js را مسدود نکنند.

```mermaid
flowchart TD
    Client["مرورگر مشتری / موبایل PWA و پنل ادمین (RTL / Vazirmatn Local)"]
    Nginx["Nginx Reverse Proxy (TLS, Gzip/Brotli, Static Cache)"]
    App["سرویس وب Next.js 16 Standalone (App Router + src/proxy.ts)"]
    Worker["سرویس مستقل Worker (Node.js + BullMQ Processors)"]
    PG[("PostgreSQL 16 (Prisma v7 + BigInt Rial + Full-Text Search)")]
    Redis[("Redis 7 (Guest Cart, OTP Rate-Limit, Ban/Role State, Locks, BullMQ)")]
    Storage["لایه StorageProvider (دیسک محلی / S3 آروان و لیارا و MinIO)"]
    Gateways["لایه PaymentGateway (زرین‌پال v4 + Sandbox / آماده توسعه)"]
    SMS["لایه SmsProvider (کاوه‌نگار، ملی‌پیامک، sms.ir، قاصدک)"]

    Client -->|HTTPS| Nginx
    Nginx --> App
    App -->|PrismaPg Adapter| PG
    App -->|ioredis + BullMQ Producer| Redis
    App -->|Upload / Serve| Storage
    App -->|Request & Server-Side Verify| Gateways
    Worker -->|BullMQ Consumer| Redis
    Worker -->|Release Expired Stock / Log SMS| PG
    Worker -->|Dispatch OTP & Event/Bulk SMS| SMS
```

### تصمیمات کلیدی معماری برای استقرار در ایران و مقیاس‌پذیری
1. **بیلد و اجرای ۱۰۰٪ مستقل از تحریم (Zero Foreign Dependency):**
   - استفاده از **Prisma ORM v7** با `provider = "prisma-client"` و `@prisma/adapter-pg` که کد خالص TypeScript تولید می‌کند و نیازی به دانلود موتورهای باینری Rust از `binaries.prisma.sh` (AWS CloudFront) ندارد.
   - فونت متغیر **`Vazirmatn[wght].woff2`** کاملاً لوکال با `next/font/local`، آیکون‌های برداری لوکال `lucide-react` و عدم استفاده از هرگونه اسکریپت یا CDN خارجی.
2. **جداسازی کامل سرویس `app` و سرویس `worker`:**
   - کانتینر `app` صرفاً درخواست‌های وب، SSR/ISR و تولید Jobها را مدیریت می‌کند.
   - کانتینر `worker` (`src/worker/index.ts`) پردازشگرهای `sms-queue`، `order-expiry-queue` (آزادسازی موجودی رزروشده پس از انقضای مهلت پرداخت) و `notification-queue` (موجود شدن کالا و سبد رهاشده) را با مدیریت خاموشی ایمن (`SIGTERM`/`SIGINT`) اجرا می‌کند.
3. **ابطال آنی نشست و کنترل نقش (Instant Ban & RBAC via Redis):**
   - به‌محض مسدود شدن کاربر یا تغییر نقش در داشبورد، کلید `auth:user-state:<userId>` در Redis به‌روز می‌شود و در `src/proxy.ts` و گاردهای سرور پیش از اجرای هر عملیات حساس بررسی می‌گردد.
4. **ایمنی مالی و جلوگیری از Race Condition و Verify تکراری:**
   - تمام مبالغ در دیتابیس و محاسبات سرور از نوع **`BigInt` (بر مبنای ریال)** هستند.
   - رزرو موجودی با کوئری شرطی اتمیک در تراکنش دیتابیس (`stockQuantity - reservedQuantity >= qty`) انجام می‌شود.
   - در Callback درگاه پرداخت، ترکیبی از **قفل توزیع‌شده Redis** (`SET lock:payment:<authority> NX EX 30`) و قید `UNIQUE` دیتابیس روی `authority` تضمین می‌کند حتی در صورت ارسال هم‌زمان چند درخواست Callback، عملیات `Verify` و کسر قطعی موجودی دقیقاً یک‌بار اجرا شود.
5. **رمزنگاری کلیدهای حساس داشبورد:**
   - Merchant ID درگاه‌ها و API Key پنل‌های پیامکی پیش از ذخیره در دیتابیس با الگوریتم **`AES-256-GCM`** (کلید ۲ بایتی/۳۲ بایتی در متغیر محیطی `APP_ENCRYPTION_KEY` به همراه IV و AuthTag یکتا به ازای هر رکورد) رمزنگاری می‌شوند.

---

## ۲. ساختار پیشنهادی پوشه‌ها (Project Directory Structure)

```text
kokam/
├── conductor/                        # اسناد Spec مرجع، Workflow و Trackهای فاز ۰ تا ۷
├── design-system/                    # خروجی‌های مرجع موتور ui-ux-pro-max
├── DESIGN.md                         # منبع حقیقت سیستم طراحی فارسی/RTL
├── prisma.config.ts                  # پیکربندی Prisma ORM v7
├── prisma/
│   ├── schema.prisma                 # اسکیمای کامل PostgreSQL
│   ├── migrations/                   # تاریخچه مایگریشن‌ها
│   └── seed.ts                       # Seed اولیه ۴ دسته مادر ۳ سطحی، نقش‌ها و تنظیمات پایه
├── public/
│   ├── fonts/vazirmatn/              # فایل لوکال Vazirmatn[wght].woff2
│   ├── icons/                        # آیکون‌های لوکال PWA
│   └── uploads/                      # مسیر پیش‌فرض درایور ذخیره‌سازی لوکال (در محیط توسعه)
├── docker/
│   ├── app.Dockerfile                # ایمیج چندمرحله‌ای Next.js standalone
│   ├── worker.Dockerfile             # ایمیج سبک سرویس پردازشگر BullMQ
│   ├── nginx/                        # کانفیگ Nginx (Gzip/Brotli, TLS, Static Cache)
│   └── scripts/backup-postgres.sh    # اسکریپت بکاپ خودکار دیتابیس
├── docker-compose.yml                # ۵ سرویس: app, worker, postgres, redis, nginx
├── e2e/                              # تست‌های سرتاسری Playwright (موبایل/دسکتاپ/پرداخت)
└── src/
    ├── proxy.ts                      # قرارداد Next.js 16 (حفاظت مسیرها، بررسی بن Redis، ریدایرکت ۳۰۱)
    ├── auth.ts                       # پیکربندی Auth.js v5 (OTP موبایل + ایمیل/رمز ادمین)
    ├── generated/prisma/             # کلاینت تایپ‌سیف تولیدشده توسط Prisma v7
    ├── i18n/
    │   ├── index.ts                  # بارگذار تایپ‌سیف ترجمه (بدون متن هاردکد)
    │   └── fa/                       # فایل‌های JSON ترجمه به تفکیک دامنه (common, shop, checkout, admin, validation)
    ├── app/
    │   ├── layout.tsx                # Root Layout (<html lang="fa" dir="rtl"> + DirectionProvider + Vazirmatn)
    │   ├── manifest.ts               # مانیفست لوکال PWA
    │   ├── robots.ts                 # قواعد خزنده‌ها و مسدودسازی صفحات تراکنشی/فیلتر
    │   ├── sitemap.ts                # نقشه سایت پویا و چندبخشی
    │   ├── offline/page.tsx          # صفحه آفلاین فارسی PWA
    │   ├── (storefront)/             # گروه مسیرهای مشتری (هدر، فوتر، ناوبری پایین موبایل)
    │   │   ├── page.tsx              # صفحه اصلی فروشگاه
    │   │   ├── category/[slug]/      # صفحه دسته و زیرشاخه‌ها (decodeURIComponent ایمن)
    │   │   ├── products/             # لیست محصولات، جستجو و فیلتر Bottom Sheet
    │   │   ├── product/[slug]/       # صفحه محصول + نوار چسبان افزودن به سبد
    │   │   ├── cart/                 # سبد خرید
    │   │   ├── checkout/             # تسویه‌حساب و انتخاب آدرس/ارسال/درگاه
    │   │   ├── payment/callback/     # بازگشت از درگاه پرداخت
    │   │   ├── account/              # پنل مشتری (سفارش‌ها، آدرس‌ها، علاقه‌مندی، نظرات، تیکت)
    │   │   ├── blog/                 # مجله و مقالات فروشگاه
    │   │   ├── track-order/          # پیگیری سفارش
    │   │   └── [pageSlug]/           # صفحات ثابت (درباره ما، تماس، قوانین، حریم خصوصی، سوالات متداول)
    │   ├── (auth)/                   # صفحات ورود موبایل + OTP و ورود مدیریت
    │   ├── (admin)/admin/            # داشبورد مدیریت هم‌سطح ووکامرس (محافظت‌شده با RBAC)
    │   │   ├── page.tsx              # نمای کلی، KPIها، نمودار فروش Recharts و هشدار موجودی
    │   │   ├── products/             # محصولات ساده/متغیر، ویرایش سریع/گروهی، CSV/Excel
    │   │   ├── categories/           # مدیریت درختی Drag & Drop دسته‌ها، برندها و ویژگی‌ها
    │   │   ├── orders/               # سفارش‌ها، ثبت دستی، چاپ فاکتور و برچسب پستی
    │   │   ├── customers/            # مشتریان و مسدودسازی فوری
    │   │   ├── marketing/            # کوپن‌های تخفیف و حراج‌های زمان‌دار
    │   │   ├── shipping-tax/         # مناطق، روش‌های ارسال و مالیات ارزش افزوده
    │   │   ├── sms/                  # پنل پیامک، قالب‌ها، ارسال گروهی زمان‌بندی‌شده و تست
    │   │   ├── cms/                  # بلاگ، صفحات ثابت، بنر/اسلایدر، منو، فوتر، نظرات و تیکت‌ها
    │   │   ├── reports/              # گزارش‌های تحلیلی با خروجی اکسل
    │   │   └── settings/             # تنظیمات سراسری، درگاه‌ها، سئو، ریدایرکت ۳۰۱، نقش‌ها، Audit Log و بکاپ
    │   └── api/
    │       ├── auth/[...nextauth]/   # هندلر Auth.js
    │       ├── health/route.ts       # بررسی سلامت سرویس، PostgreSQL و Redis
    │       ├── payment/[driver]/callback/route.ts # وب‌هوک/کالبک سروری درگاه پرداخت
    │       └── upload/route.ts       # آپلود امن رسانه (با بررسی نقش و Magic Bytes)
    ├── components/
    │   ├── ui/                       # کامپوننت‌های RTL-native از shadcn/ui
    │   ├── storefront/               # کامپوننت‌های موبایل‌محور فروشگاه (ProductCard, MobileBottomNav, FilterBottomSheet, ...)
    │   ├── admin/                    # کامپوننت‌های داشبورد (AdminAppShell, ServerDataTable, SalesChart, PrintInvoice, ...)
    │   └── seo/                      # کامپوننت‌های تزریق تایپ‌سیف JSON-LD
    ├── lib/
    │   ├── env.ts                    # اعتبارسنجی متغیرهای محیطی با Zod
    │   ├── logger.ts                 # لاگر ساخت‌یافته pino
    │   ├── persian/                  # نرمال‌سازی ی/ک، تبدیل ارقام، اسلاگ فارسی، اعتبارسنج موبایل/کدملی/کدپستی
    │   ├── money/                    # محاسبات دقیق ریال BigInt و فرمت نمایشی تومان/ریال
    │   ├── jalali/                   # توابع تاریخ شمسی با date-fns-jalali
    │   └── security/                 # رمزنگاری AES-256-GCM، پاک‌ساز HTML، بررسی مالکیت (Anti-IDOR)، Rate Limit
    ├── server/
    │   ├── db/prisma.ts              # اتصال Singleton با PrismaPg
    │   ├── redis/client.ts           # اتصال ioredis و کلیدهای کش/قفل
    │   ├── queues/                   # تعریف صف‌های BullMQ (مشترک بین app و worker)
    │   ├── adapters/
    │   │   ├── payment/              # اینترفیس PaymentGateway + درایور زرین‌پال v4 (+ اسکلت زیبال/آیدی‌پی/نکست‌پی/بانکی)
    │   │   ├── sms/                  # اینترفیس SmsProvider + کاوه‌نگار، ملی‌پیامک، sms.ir، قاصدک، Mock
    │   │   ├── storage/              # اینترفیس StorageProvider + دیسک محلی و S3 سازگار
    │   │   └── search/               # اینترفیس SearchProvider + پیاده‌سازی PostgreSQL FTS (آماده Meilisearch)
    │   └── modules/                  # منطق دامنه و سرویس‌های سروری (auth, catalog, cart, checkout, order, payment, sms, cms, seo, reports, audit)
    └── worker/
        ├── index.ts                  # نقطه ورود مستقل پروسس Worker (مدیریت SIGINT/SIGTERM)
        └── processors/               # پردازشگرهای sms.processor.ts, order-expiry.processor.ts, notification.processor.ts
```

---

## ۳. اسکیمای کامل پایگاه داده (`prisma/schema.prisma`)

اسکیمای زیر تمام نیازمندی‌های فازهای ۰ تا ۷ را بدون نیاز به بازنویسی ساختاری پوشش می‌دهد. تمامی قیمت‌ها و مبالغ از نوع **`BigInt` (ریال)** و تمامی زمان‌ها **UTC (`Timestamptz`)** هستند.

```prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}

datasource db {
  provider = "postgresql"
}

// ============================================================================
// 1. ENUMS
// ============================================================================

enum UserRole {
  CUSTOMER
  SUPER_ADMIN
  STORE_MANAGER
  WAREHOUSE_MANAGER
  SUPPORT_AGENT
  CONTENT_EDITOR
}

enum OtpPurpose {
  LOGIN
  ADMIN_LOGIN
  PHONE_CHANGE
}

enum ProductType {
  SIMPLE
  VARIABLE
}

enum ProductStatus {
  DRAFT
  PUBLISHED
  ARCHIVED
}

enum AttributeInputType {
  SELECT
  COLOR
  TEXT
}

enum CouponType {
  PERCENTAGE
  FIXED_AMOUNT
  FREE_SHIPPING
}

enum ShippingCarrier {
  POST
  COURIER
  TIPAX
  PICKUP
}

enum OrderStatus {
  PENDING_PAYMENT
  PROCESSING
  SHIPPED
  DELIVERED
  CANCELLED
  REFUNDED
}

enum PaymentMethodType {
  ONLINE_GATEWAY
  CASH_ON_DELIVERY
  MANUAL
}

enum OrderPaymentStatus {
  UNPAID
  PAID
  PARTIALLY_REFUNDED
  REFUNDED
  FAILED
}

enum PaymentGatewayDriver {
  ZARINPAL
  ZIBAL
  IDPAY
  NEXTPAY
  SAMAN
  MELLAT
}

enum PaymentTransactionStatus {
  INITIATED
  PENDING_VERIFY
  VERIFIED
  FAILED
  REVERSED
  REFUNDED
}

enum SmsProviderDriver {
  KAVENEGAR
  MELIPAYAMAK
  SMS_IR
  GHASEDAK
  MOCK
}

enum SmsEventKey {
  OTP_LOGIN
  ORDER_CREATED
  PAYMENT_SUCCESS
  ORDER_STATUS_CHANGED
  ORDER_SHIPPED
  ORDER_CANCELLED
  ABANDONED_CART
  BACK_IN_STOCK
}

enum SmsCampaignStatus {
  DRAFT
  SCHEDULED
  PROCESSING
  COMPLETED
  CANCELLED
}

enum ModerationStatus {
  PENDING
  APPROVED
  REJECTED
}

enum TicketDepartment {
  ORDERS
  FINANCE
  TECHNICAL
  GENERAL
}

enum TicketPriority {
  LOW
  NORMAL
  HIGH
  URGENT
}

enum TicketStatus {
  OPEN
  PENDING_ADMIN
  PENDING_USER
  CLOSED
}

enum ContentStatus {
  DRAFT
  PUBLISHED
}

enum BannerPlacement {
  HERO_SLIDER
  HOME_PROMO_TOP
  HOME_PROMO_MID
  CATEGORY_TOP
}

enum MenuLocation {
  HEADER_MAIN
  MOBILE_DRAWER
  FOOTER_COL_1
  FOOTER_COL_2
  FOOTER_COL_3
}

enum StorageDriverType {
  LOCAL
  S3
}

// ============================================================================
// 2. USERS, AUTHENTICATION (OTP & ADMIN CREDENTIALS) & ADDRESSES
// ============================================================================

model User {
  id             String    @id @default(cuid())
  phone          String    @unique @db.VarChar(15) // نرمال‌شده با فرمت 09xxxxxxxxx
  email          String?   @unique @db.VarChar(255)
  passwordHash   String?   // Argon2id (مخصوص ورود جایگزین ادمین‌ها)
  fullName       String?   @db.VarChar(150)
  nationalCode   String?   @db.VarChar(10)
  role           UserRole  @default(CUSTOMER)
  isBanned       Boolean   @default(false)
  bannedReason   String?
  bannedAt       DateTime? @db.Timestamptz(3)
  sessionVersion Int       @default(1) // افزایش هنگام مسدودسازی یا تغییر نقش برای ابطال آنی JWT/Redis
  lastLoginAt    DateTime? @db.Timestamptz(3)
  createdAt      DateTime  @default(now()) @db.Timestamptz(3)
  updatedAt      DateTime  @updatedAt @db.Timestamptz(3)

  addresses          Address[]
  cart               Cart?
  orders             Order[]                    @relation("CustomerOrders")
  createdOrders      Order[]                    @relation("AdminCreatedOrders")
  orderNotes         OrderNote[]
  wishlistItems      WishlistItem[]
  reviews            Review[]                   @relation("UserReviews")
  repliedReviews     Review[]                   @relation("AdminRepliedReviews")
  questions          ProductQuestion[]          @relation("UserQuestions")
  answeredQuestions  ProductQuestion[]          @relation("AdminAnsweredQuestions")
  tickets            Ticket[]
  ticketMessages     TicketMessage[]
  blogPosts          BlogPost[]
  stockNotifications StockNotificationRequest[]
  allowedCoupons     CouponUser[]
  auditLogs          AuditLog[]
  uploadedMedia      MediaAsset[]

  @@index([role, isBanned])
  @@index([createdAt])
}

model OtpCode {
  id          String     @id @default(cuid())
  phone       String     @db.VarChar(15)
  codeHash    String     // هش کد ۵ یا ۶ رقمی
  purpose     OtpPurpose @default(LOGIN)
  attempts    Int        @default(0)
  maxAttempts Int        @default(5)
  ipAddress   String?    @db.VarChar(45)
  expiresAt   DateTime   @db.Timestamptz(3)
  consumedAt  DateTime?  @db.Timestamptz(3)
  createdAt   DateTime   @default(now()) @db.Timestamptz(3)

  @@index([phone, purpose, expiresAt])
  @@index([ipAddress, createdAt])
}

model Address {
  id             String   @id @default(cuid())
  userId         String
  title          String   @db.VarChar(80) // مثلاً «منزل» یا «محل کار»
  recipientName  String   @db.VarChar(150)
  recipientPhone String   @db.VarChar(15)
  province       String   @db.VarChar(80)
  city           String   @db.VarChar(80)
  postalCode     String   @db.VarChar(10)
  fullAddress    String
  plaque         String?  @db.VarChar(20)
  unit           String?  @db.VarChar(20)
  latitude       Float?
  longitude      Float?
  isDefault      Boolean  @default(false)
  createdAt      DateTime @default(now()) @db.Timestamptz(3)
  updatedAt      DateTime @updatedAt @db.Timestamptz(3)

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, isDefault])
  @@index([province, city])
}

// ============================================================================
// 3. CATALOG: MULTI-LEVEL CATEGORIES, BRANDS, TAGS, ATTRIBUTES & PRODUCTS
// ============================================================================

model Category {
  id             String   @id @default(cuid())
  parentId       String?
  level          Int      @default(0) // 0: مادر، 1: سطح دوم، 2: سطح سوم و ...
  materializedPath String @default("/") // برای کوئری سریع زیرشاخه‌ها
  name           String   @db.VarChar(150)
  slug           String   @unique @db.VarChar(200) // اسلاگ فارسی یکتا
  description    String?
  imageUrl       String?
  imageAlt       String?  @db.VarChar(200)
  iconName       String?  @db.VarChar(80)
  sortOrder      Int      @default(0)
  isActive       Boolean  @default(true)
  // فیلدهای سئو
  seoTitle       String?  @db.VarChar(200)
  seoDescription String?  @db.VarChar(350)
  canonicalUrl   String?
  isNoIndex      Boolean  @default(false)
  createdAt      DateTime @default(now()) @db.Timestamptz(3)
  updatedAt      DateTime @updatedAt @db.Timestamptz(3)

  parent            Category?         @relation("CategoryTree", fields: [parentId], references: [id], onDelete: Restrict)
  children          Category[]        @relation("CategoryTree")
  primaryProducts   Product[]         @relation("PrimaryCategory")
  productCategories ProductCategory[]
  couponCategories  CouponCategory[]

  @@index([parentId, sortOrder])
  @@index([isActive, sortOrder])
  @@index([materializedPath])
}

model Brand {
  id             String   @id @default(cuid())
  name           String   @db.VarChar(150)
  slug           String   @unique @db.VarChar(200)
  logoUrl        String?
  logoAlt        String?  @db.VarChar(200)
  description    String?
  isActive       Boolean  @default(true)
  sortOrder      Int      @default(0)
  seoTitle       String?  @db.VarChar(200)
  seoDescription String?  @db.VarChar(350)
  canonicalUrl   String?
  isNoIndex      Boolean  @default(false)
  createdAt      DateTime @default(now()) @db.Timestamptz(3)
  updatedAt      DateTime @updatedAt @db.Timestamptz(3)

  products Product[]

  @@index([isActive, sortOrder])
}

model Tag {
  id        String       @id @default(cuid())
  name      String       @db.VarChar(100)
  slug      String       @unique @db.VarChar(150)
  createdAt DateTime     @default(now()) @db.Timestamptz(3)
  products  ProductTag[]
}

model Attribute {
  id           String             @id @default(cuid())
  name         String             @db.VarChar(100) // رنگ، سایز، وزن، حجم و ...
  slug         String             @unique @db.VarChar(120)
  inputType    AttributeInputType @default(SELECT)
  isFilterable Boolean            @default(true)
  isVariation  Boolean            @default(true)
  sortOrder    Int                @default(0)
  createdAt    DateTime           @default(now()) @db.Timestamptz(3)

  values         AttributeValue[]
  productSpecs   ProductAttributeValue[]
  variantOptions VariantOption[]
}

model AttributeValue {
  id          String   @id @default(cuid())
  attributeId String
  value       String   @db.VarChar(120)
  slug        String   @db.VarChar(150)
  colorHex    String?  @db.VarChar(9)
  sortOrder   Int      @default(0)

  attribute      Attribute               @relation(fields: [attributeId], references: [id], onDelete: Cascade)
  productSpecs   ProductAttributeValue[]
  variantOptions VariantOption[]

  @@unique([attributeId, slug])
  @@index([attributeId, sortOrder])
}

model Product {
  id                String        @id @default(cuid())
  type              ProductType   @default(SIMPLE)
  status            ProductStatus @default(DRAFT)
  name              String        @db.VarChar(250)
  normalizedName    String        @db.VarChar(250) // نرمال‌شده (ی/ک و ارقام) برای جستجوی سریع فارسی
  slug              String        @unique @db.VarChar(280)
  sku               String?       @unique @db.VarChar(100)
  gtin              String?       @db.VarChar(50) // بارکد/شناسه کالا برای اسکیمای Product JSON-LD
  brandId           String?
  primaryCategoryId String
  shortDescription  String?
  descriptionHtml   String?       // محتوای پاک‌سازی‌شده با sanitize-html
  // قیمت‌گذاری بر مبنای ریال (BigInt)
  basePriceRial     BigInt
  salePriceRial     BigInt?
  saleStartsAt      DateTime?     @db.Timestamptz(3)
  saleEndsAt        DateTime?     @db.Timestamptz(3)
  // موجودی محصول ساده (در محصول متغیر، موجودی روی هر ProductVariant مدیریت می‌شود)
  trackInventory    Boolean       @default(true)
  stockQuantity     Int           @default(0)
  reservedQuantity  Int           @default(0)
  lowStockThreshold Int           @default(5)
  // مشخصات فیزیکی و تاریخ انقضا (ویژه سوپرمارکت و آرایشی‌بهداشتی)
  weightGrams       Int           @default(0)
  lengthCm          Float?
  widthCm           Float?
  heightCm          Float?
  expiresAt         DateTime?     @db.Timestamptz(3)
  // شاخص‌های ویترین و رتبه‌بندی
  isFeatured        Boolean       @default(false)
  salesCount        Int           @default(0)
  viewCount         Int           @default(0)
  ratingAvg         Float         @default(0)
  ratingCount       Int           @default(0)
  // فیلدهای سئو
  seoTitle          String?       @db.VarChar(200)
  seoDescription    String?       @db.VarChar(350)
  canonicalUrl      String?
  isNoIndex         Boolean       @default(false)
  publishedAt       DateTime?     @db.Timestamptz(3)
  createdAt         DateTime      @default(now()) @db.Timestamptz(3)
  updatedAt         DateTime      @updatedAt @db.Timestamptz(3)

  brand              Brand?                     @relation(fields: [brandId], references: [id], onDelete: SetNull)
  primaryCategory    Category                   @relation("PrimaryCategory", fields: [primaryCategoryId], references: [id], onDelete: Restrict)
  categories         ProductCategory[]
  tags               ProductTag[]
  images             ProductImage[]
  specifications     ProductAttributeValue[]
  variants           ProductVariant[]
  cartItems          CartItem[]
  orderItems         OrderItem[]
  wishlistItems      WishlistItem[]
  reviews            Review[]
  questions          ProductQuestion[]
  stockNotifications StockNotificationRequest[]

  @@index([status, primaryCategoryId])
  @@index([status, brandId])
  @@index([status, isFeatured])
  @@index([status, salesCount(sort: Desc)])
  @@index([status, createdAt(sort: Desc)])
  @@index([status, basePriceRial])
  @@index([normalizedName])
}

model ProductCategory {
  productId  String
  categoryId String
  product    Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  category   Category @relation(fields: [categoryId], references: [id], onDelete: Cascade)

  @@id([productId, categoryId])
  @@index([categoryId])
}

model ProductTag {
  productId String
  tagId     String
  product   Product @relation(fields: [productId], references: [id], onDelete: Cascade)
  tag       Tag     @relation(fields: [tagId], references: [id], onDelete: Cascade)

  @@id([productId, tagId])
  @@index([tagId])
}

model ProductImage {
  id        String   @id @default(cuid())
  productId String
  variantId String?
  url       String
  alt       String   @db.VarChar(250) // اجباری برای سئو و دسترس‌پذیری
  width     Int?
  height    Int?
  sortOrder Int      @default(0)
  isPrimary Boolean  @default(false)
  createdAt DateTime @default(now()) @db.Timestamptz(3)

  product Product         @relation(fields: [productId], references: [id], onDelete: Cascade)
  variant ProductVariant? @relation(fields: [variantId], references: [id], onDelete: SetNull)

  @@index([productId, sortOrder])
}

model ProductAttributeValue {
  id               String          @id @default(cuid())
  productId        String
  attributeId      String
  attributeValueId String?
  customText       String?         @db.VarChar(255) // برای مشخصات متنی غیرانتخابی در تب مشخصات فنی
  sortOrder        Int             @default(0)

  product        Product         @relation(fields: [productId], references: [id], onDelete: Cascade)
  attribute      Attribute       @relation(fields: [attributeId], references: [id], onDelete: Cascade)
  attributeValue AttributeValue? @relation(fields: [attributeValueId], references: [id], onDelete: SetNull)

  @@index([productId, sortOrder])
  @@index([attributeId, attributeValueId])
}

model ProductVariant {
  id                String    @id @default(cuid())
  productId         String
  sku               String    @unique @db.VarChar(100)
  title             String    @db.VarChar(200) // مثلاً «قرمز | وزن ۵۰۰ گرم»
  priceRial         BigInt
  salePriceRial     BigInt?
  saleStartsAt      DateTime? @db.Timestamptz(3)
  saleEndsAt        DateTime? @db.Timestamptz(3)
  stockQuantity     Int       @default(0)
  reservedQuantity  Int       @default(0)
  lowStockThreshold Int       @default(3)
  weightGrams       Int?
  expiresAt         DateTime? @db.Timestamptz(3)
  isActive          Boolean   @default(true)
  sortOrder         Int       @default(0)
  createdAt         DateTime  @default(now()) @db.Timestamptz(3)
  updatedAt         DateTime  @updatedAt @db.Timestamptz(3)

  product            Product                    @relation(fields: [productId], references: [id], onDelete: Cascade)
  options            VariantOption[]
  images             ProductImage[]
  cartItems          CartItem[]
  orderItems         OrderItem[]
  stockNotifications StockNotificationRequest[]

  @@index([productId, isActive, sortOrder])
}

model VariantOption {
  variantId        String
  attributeId      String
  attributeValueId String

  variant        ProductVariant @relation(fields: [variantId], references: [id], onDelete: Cascade)
  attribute      Attribute      @relation(fields: [attributeId], references: [id], onDelete: Cascade)
  attributeValue AttributeValue @relation(fields: [attributeValueId], references: [id], onDelete: Cascade)

  @@id([variantId, attributeId])
  @@index([attributeValueId])
}

model StockNotificationRequest {
  id         String    @id @default(cuid())
  productId  String
  variantId  String?
  userId     String?
  phone      String    @db.VarChar(15)
  notifiedAt DateTime? @db.Timestamptz(3)
  createdAt  DateTime  @default(now()) @db.Timestamptz(3)

  product Product         @relation(fields: [productId], references: [id], onDelete: Cascade)
  variant ProductVariant? @relation(fields: [variantId], references: [id], onDelete: Cascade)
  user    User?           @relation(fields: [userId], references: [id], onDelete: SetNull)

  @@unique([productId, variantId, phone])
  @@index([productId, notifiedAt])
}

// ============================================================================
// 4. CART, COUPONS & SHIPPING / TAX RULES
// ============================================================================

model Cart {
  id                 String    @id @default(cuid())
  userId             String    @unique
  couponCode         String?   @db.VarChar(60)
  abandonedSmsSentAt DateTime? @db.Timestamptz(3)
  updatedAt          DateTime  @updatedAt @db.Timestamptz(3)

  user  User       @relation(fields: [userId], references: [id], onDelete: Cascade)
  items CartItem[]
}

model CartItem {
  id        String   @id @default(cuid())
  cartId    String
  productId String
  variantId String?
  quantity  Int
  createdAt DateTime @default(now()) @db.Timestamptz(3)
  updatedAt DateTime @updatedAt @db.Timestamptz(3)

  cart    Cart            @relation(fields: [cartId], references: [id], onDelete: Cascade)
  product Product         @relation(fields: [productId], references: [id], onDelete: Cascade)
  variant ProductVariant? @relation(fields: [variantId], references: [id], onDelete: Cascade)

  @@unique([cartId, productId, variantId])
}

model Coupon {
  id                 String     @id @default(cuid())
  code               String     @unique @db.VarChar(60)
  description        String?    @db.VarChar(255)
  type               CouponType
  value              BigInt     // درصد (۱ تا ۱۰۰) یا مبلغ ثابت به ریال
  maxDiscountRial    BigInt?    // سقف تخفیف برای نوع درصدی
  minOrderAmountRial BigInt?    // حداقل مبلغ خرید به ریال
  startsAt           DateTime?  @db.Timestamptz(3)
  endsAt             DateTime?  @db.Timestamptz(3)
  usageLimitTotal    Int?
  usageLimitPerUser  Int        @default(1)
  usedCount          Int        @default(0)
  isActive           Boolean    @default(true)
  createdAt          DateTime   @default(now()) @db.Timestamptz(3)
  updatedAt          DateTime   @updatedAt @db.Timestamptz(3)

  allowedCategories CouponCategory[]
  allowedUsers      CouponUser[]
  orders            Order[]

  @@index([isActive, startsAt, endsAt])
}

model CouponCategory {
  couponId   String
  categoryId String
  coupon     Coupon   @relation(fields: [couponId], references: [id], onDelete: Cascade)
  category   Category @relation(fields: [categoryId], references: [id], onDelete: Cascade)

  @@id([couponId, categoryId])
}

model CouponUser {
  couponId String
  userId   String
  coupon   Coupon @relation(fields: [couponId], references: [id], onDelete: Cascade)
  user     User   @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@id([couponId, userId])
}

model ShippingZone {
  id        String           @id @default(cuid())
  name      String           @db.VarChar(120) // مثلاً «تهران»، «مراکز استان‌ها»، «سراسر کشور»
  provinces String[]         // آرایه نام استان‌ها (خالی = پیش‌فرض سراسری)
  cities    String[]         // آرایه شهرهای خاص در صورت نیاز
  priority  Int              @default(0)
  isActive  Boolean          @default(true)
  createdAt DateTime         @default(now()) @db.Timestamptz(3)
  updatedAt DateTime         @updatedAt @db.Timestamptz(3)
  methods   ShippingMethod[]

  @@index([isActive, priority(sort: Desc)])
}

model ShippingMethod {
  id                  String          @id @default(cuid())
  zoneId              String
  carrier             ShippingCarrier
  name                String          @db.VarChar(120)
  description         String?         @db.VarChar(255)
  baseCostRial        BigInt
  costPerKgRial       BigInt          @default(0)
  freeShippingMinRial BigInt?
  minWeightGrams      Int?
  maxWeightGrams      Int?
  estimatedDaysMin    Int             @default(1)
  estimatedDaysMax    Int             @default(3)
  supportsCod         Boolean         @default(false) // پشتیبانی از پرداخت در محل
  sortOrder           Int             @default(0)
  isActive            Boolean         @default(true)

  zone ShippingZone @relation(fields: [zoneId], references: [id], onDelete: Cascade)

  @@index([zoneId, isActive, sortOrder])
}

// ============================================================================
// 5. ORDERS, INVENTORY LOCKS, PAYMENT GATEWAYS & REFUNDS
// ============================================================================

model Order {
  id                    String             @id @default(cuid())
  orderNumber           String             @unique @db.VarChar(40) // مثلاً KKM-14050914-1001
  userId                String
  createdByAdminId      String?            // در صورت ثبت سفارش دستی از داشبورد
  status                OrderStatus        @default(PENDING_PAYMENT)
  paymentMethod         PaymentMethodType
  paymentStatus         OrderPaymentStatus @default(UNPAID)
  // مبالغ قطعی محاسبه‌شده منحصراً در سرور (بر حسب ریال BigInt)
  subtotalRial          BigInt
  discountRial          BigInt             @default(0)
  taxRatePercent        Float              @default(0)
  taxAmountRial         BigInt             @default(0)
  shippingCostRial      BigInt             @default(0)
  payableAmountRial     BigInt
  // اطلاعات تخفیف و ارسال در لحظه ثبت (Snapshot)
  couponId              String?
  couponCodeSnapshot    String?            @db.VarChar(60)
  shippingCarrier       ShippingCarrier
  shippingMethodName    String             @db.VarChar(120)
  trackingCode          String?            @db.VarChar(100)
  addressSnapshot       Json               // اسنپ‌شات تغییرناپذیر آدرس گیرنده در لحظه ثبت سفارش
  customerNote          String?
  // چرخه قفل موجودی و زمان‌بندی‌ها
  reservationExpiresAt  DateTime?          @db.Timestamptz(3)
  inventoryReleasedAt   DateTime?          @db.Timestamptz(3)
  paidAt                DateTime?          @db.Timestamptz(3)
  shippedAt             DateTime?          @db.Timestamptz(3)
  deliveredAt           DateTime?          @db.Timestamptz(3)
  cancelledAt           DateTime?          @db.Timestamptz(3)
  cancelReason          String?
  createdAt             DateTime           @default(now()) @db.Timestamptz(3)
  updatedAt             DateTime           @updatedAt @db.Timestamptz(3)

  user           User                 @relation("CustomerOrders", fields: [userId], references: [id], onDelete: Restrict)
  createdByAdmin User?                @relation("AdminCreatedOrders", fields: [createdByAdminId], references: [id], onDelete: SetNull)
  coupon         Coupon?              @relation(fields: [couponId], references: [id], onDelete: SetNull)
  items          OrderItem[]
  notes          OrderNote[]
  transactions   PaymentTransaction[]
  refunds        Refund[]
  tickets        Ticket[]

  @@index([userId, createdAt(sort: Desc)])
  @@index([status, createdAt(sort: Desc)])
  @@index([paymentStatus, reservationExpiresAt])
  @@index([orderNumber])
}

model OrderItem {
  id                   String   @id @default(cuid())
  orderId              String
  productId            String
  variantId            String?
  productNameSnapshot  String   @db.VarChar(250)
  variantTitleSnapshot String?  @db.VarChar(200)
  skuSnapshot          String?  @db.VarChar(100)
  imageUrlSnapshot     String?
  quantity             Int
  unitPriceRial        BigInt
  unitDiscountRial     BigInt   @default(0)
  totalPriceRial       BigInt
  weightGramsSnapshot  Int      @default(0)

  order   Order           @relation(fields: [orderId], references: [id], onDelete: Cascade)
  product Product         @relation(fields: [productId], references: [id], onDelete: Restrict)
  variant ProductVariant? @relation(fields: [variantId], references: [id], onDelete: SetNull)

  @@index([orderId])
  @@index([productId])
}

model OrderNote {
  id                String   @id @default(cuid())
  orderId           String
  authorId          String?
  content           String
  isCustomerVisible Boolean  @default(false) // یادداشت داخلی ادمین یا قابل نمایش به مشتری
  createdAt         DateTime @default(now()) @db.Timestamptz(3)

  order  Order @relation(fields: [orderId], references: [id], onDelete: Cascade)
  author User? @relation(fields: [authorId], references: [id], onDelete: SetNull)

  @@index([orderId, createdAt])
}

model PaymentGatewayConfig {
  id                   String               @id @default(cuid())
  driver               PaymentGatewayDriver @unique
  displayName          String               @db.VarChar(100)
  encryptedCredentials String               // رمزنگاری‌شده با AES-256-GCM (شامل merchantId و ...)
  isSandbox            Boolean              @default(true)
  isActive             Boolean              @default(false)
  isDefault            Boolean              @default(false)
  sortOrder            Int                  @default(0)
  updatedAt            DateTime             @updatedAt @db.Timestamptz(3)
}

model PaymentTransaction {
  id                String                   @id @default(cuid())
  orderId           String
  gatewayDriver     PaymentGatewayDriver?    // null برای پرداخت در محل یا ثبت دستی
  amountRial        BigInt
  authority         String                   @unique @db.VarChar(120) // کلید یکتا برای تضمین Idempotency در دیتابیس
  refId             String?                  @db.VarChar(120)
  maskedCardPan     String?                  @db.VarChar(30)
  cardHash          String?                  @db.VarChar(128)
  feeRial           BigInt?
  status            PaymentTransactionStatus @default(INITIATED)
  errorCode         String?                  @db.VarChar(50)
  errorMessage      String?
  rawRequest        Json?
  rawCallback       Json?
  rawVerifyResponse Json?
  verifiedAt        DateTime?                @db.Timestamptz(3)
  createdByAdminId  String?
  createdAt         DateTime                 @default(now()) @db.Timestamptz(3)
  updatedAt         DateTime                 @updatedAt @db.Timestamptz(3)

  order   Order    @relation(fields: [orderId], references: [id], onDelete: Restrict)
  refunds Refund[]

  @@index([orderId, createdAt(sort: Desc)])
  @@index([status, createdAt])
}

model Refund {
  id                   String   @id @default(cuid())
  orderId              String
  paymentTransactionId String?
  amountRial           BigInt
  reason               String
  referenceCode        String?  @db.VarChar(100)
  restockItems         Boolean  @default(true)
  processedById        String
  processedAt          DateTime @default(now()) @db.Timestamptz(3)

  order              Order               @relation(fields: [orderId], references: [id], onDelete: Restrict)
  paymentTransaction PaymentTransaction? @relation(fields: [paymentTransactionId], references: [id], onDelete: SetNull)

  @@index([orderId])
}

// ============================================================================
// 6. SMS PROVIDERS, TEMPLATES, CAMPAIGNS & DELIVERY LOGS
// ============================================================================

model SmsProviderConfig {
  id                   String            @id @default(cuid())
  driver               SmsProviderDriver @unique
  displayName          String            @db.VarChar(100)
  encryptedCredentials String            // رمزنگاری‌شده با AES-256-GCM (API Key / Username / Password)
  senderLine           String?           @db.VarChar(50)
  isActive             Boolean           @default(false)
  isDefault            Boolean           @default(false)
  updatedAt            DateTime          @updatedAt @db.Timestamptz(3)
}

model SmsTemplate {
  id                   String      @id @default(cuid())
  eventKey             SmsEventKey @unique
  title                String      @db.VarChar(120)
  bodyTemplate         String      // پشتیبانی از متغیرهای {name}, {order_id}, {tracking_code} و ...
  providerTemplateCode String?     @db.VarChar(100) // کد پترن خدماتی در پنل پیامکی (در صورت استفاده از ارسال سریع)
  isActive             Boolean     @default(true)
  updatedAt            DateTime    @updatedAt @db.Timestamptz(3)
}

model SmsCampaign {
  id              String            @id @default(cuid())
  title           String            @db.VarChar(150)
  messageBody     String
  filterCriteria  Json              // فیلتر شهر، حداقل خرید، تاریخ آخرین سفارش و ...
  scheduledAt     DateTime?         @db.Timestamptz(3)
  status          SmsCampaignStatus @default(DRAFT)
  totalRecipients Int               @default(0)
  sentCount       Int               @default(0)
  failedCount     Int               @default(0)
  createdById     String
  createdAt       DateTime          @default(now()) @db.Timestamptz(3)
  completedAt     DateTime?         @db.Timestamptz(3)

  logs SmsLog[]

  @@index([status, scheduledAt])
}

model SmsLog {
  id                String            @id @default(cuid())
  providerDriver    SmsProviderDriver
  recipientPhone    String            @db.VarChar(15)
  eventKey          SmsEventKey?
  campaignId        String?
  messageBody       String
  providerMessageId String?           @db.VarChar(120)
  deliveryStatus    String            @db.VarChar(50)
  costRial          BigInt?
  errorMessage      String?
  sentAt            DateTime          @default(now()) @db.Timestamptz(3)

  campaign SmsCampaign? @relation(fields: [campaignId], references: [id], onDelete: SetNull)

  @@index([recipientPhone, sentAt(sort: Desc)])
  @@index([eventKey, sentAt(sort: Desc)])
  @@index([campaignId])
}

// ============================================================================
// 7. CUSTOMER ENGAGEMENT: WISHLIST, REVIEWS, Q&A & SUPPORT TICKETS
// ============================================================================

model WishlistItem {
  userId    String
  productId String
  createdAt DateTime @default(now()) @db.Timestamptz(3)

  user    User    @relation(fields: [userId], references: [id], onDelete: Cascade)
  product Product @relation(fields: [productId], references: [id], onDelete: Cascade)

  @@id([userId, productId])
}

model Review {
  id                 String           @id @default(cuid())
  productId          String
  userId             String
  isVerifiedPurchase Boolean          @default(false)
  rating             Int              // 1..5
  title              String?          @db.VarChar(150)
  comment            String
  pros               String[]
  cons               String[]
  status             ModerationStatus @default(PENDING)
  adminReply         String?
  repliedById        String?
  repliedAt          DateTime?        @db.Timestamptz(3)
  createdAt          DateTime         @default(now()) @db.Timestamptz(3)
  updatedAt          DateTime         @updatedAt @db.Timestamptz(3)

  product   Product @relation(fields: [productId], references: [id], onDelete: Cascade)
  user      User    @relation("UserReviews", fields: [userId], references: [id], onDelete: Cascade)
  repliedBy User?   @relation("AdminRepliedReviews", fields: [repliedById], references: [id], onDelete: SetNull)

  @@index([productId, status, createdAt(sort: Desc)])
  @@index([userId])
}

model ProductQuestion {
  id           String           @id @default(cuid())
  productId    String
  userId       String
  question     String
  status       ModerationStatus @default(PENDING)
  answer       String?
  answeredById String?
  answeredAt   DateTime?        @db.Timestamptz(3)
  createdAt    DateTime         @default(now()) @db.Timestamptz(3)

  product    Product @relation(fields: [productId], references: [id], onDelete: Cascade)
  user       User    @relation("UserQuestions", fields: [userId], references: [id], onDelete: Cascade)
  answeredBy User?   @relation("AdminAnsweredQuestions", fields: [answeredById], references: [id], onDelete: SetNull)

  @@index([productId, status, createdAt(sort: Desc)])
}

model Ticket {
  id           String           @id @default(cuid())
  ticketNumber String           @unique @db.VarChar(30)
  userId       String
  orderId      String?
  subject      String           @db.VarChar(200)
  department   TicketDepartment @default(GENERAL)
  priority     TicketPriority   @default(NORMAL)
  status       TicketStatus     @default(OPEN)
  createdAt    DateTime         @default(now()) @db.Timestamptz(3)
  updatedAt    DateTime         @updatedAt @db.Timestamptz(3)

  user     User            @relation(fields: [userId], references: [id], onDelete: Cascade)
  order    Order?          @relation(fields: [orderId], references: [id], onDelete: SetNull)
  messages TicketMessage[]

  @@index([userId, updatedAt(sort: Desc)])
  @@index([status, priority, updatedAt(sort: Desc)])
}

model TicketMessage {
  id            String   @id @default(cuid())
  ticketId      String
  senderId      String
  body          String
  attachmentUrl String?
  isInternal    Boolean  @default(false)
  createdAt     DateTime @default(now()) @db.Timestamptz(3)

  ticket Ticket @relation(fields: [ticketId], references: [id], onDelete: Cascade)
  sender User   @relation(fields: [senderId], references: [id], onDelete: Cascade)

  @@index([ticketId, createdAt])
}

// ============================================================================
// 8. CMS (BLOG, PAGES, BANNERS, MENUS), SEO REDIRECTS, MEDIA, SETTINGS & AUDIT
// ============================================================================

model BlogCategory {
  id          String     @id @default(cuid())
  name        String     @db.VarChar(120)
  slug        String     @unique @db.VarChar(150)
  description String?
  posts       BlogPost[]
}

model BlogPost {
  id              String        @id @default(cuid())
  categoryId      String
  authorId        String
  title           String        @db.VarChar(250)
  slug            String        @unique @db.VarChar(280)
  excerpt         String?
  contentHtml     String        // پاک‌سازی‌شده با sanitize-html
  coverImageUrl   String?
  coverImageAlt   String?       @db.VarChar(250)
  readingTimeMins Int           @default(3)
  status          ContentStatus @default(DRAFT)
  publishedAt     DateTime?     @db.Timestamptz(3)
  seoTitle        String?       @db.VarChar(200)
  seoDescription  String?       @db.VarChar(350)
  canonicalUrl    String?
  isNoIndex       Boolean       @default(false)
  createdAt       DateTime      @default(now()) @db.Timestamptz(3)
  updatedAt       DateTime      @updatedAt @db.Timestamptz(3)

  category BlogCategory @relation(fields: [categoryId], references: [id], onDelete: Restrict)
  author   User         @relation(fields: [authorId], references: [id], onDelete: Restrict)

  @@index([status, publishedAt(sort: Desc)])
}

model StaticPage {
  id             String        @id @default(cuid())
  slug           String        @unique @db.VarChar(150) // about-us, contact-us, terms, privacy, faq
  title          String        @db.VarChar(200)
  contentHtml    String
  faqItems       Json?         // آرایه پرسش‌وپاسخ برای رندر و تولید FAQPage JSON-LD
  status         ContentStatus @default(PUBLISHED)
  seoTitle       String?       @db.VarChar(200)
  seoDescription String?       @db.VarChar(350)
  canonicalUrl   String?
  isNoIndex      Boolean       @default(false)
  updatedAt      DateTime      @updatedAt @db.Timestamptz(3)
}

model Banner {
  id              String          @id @default(cuid())
  placement       BannerPlacement
  title           String          @db.VarChar(200)
  subtitle        String?         @db.VarChar(255)
  badgeText       String?         @db.VarChar(80)
  ctaText         String?         @db.VarChar(80)
  ctaHref         String?
  imageDesktopUrl String
  imageMobileUrl  String?
  imageAlt        String          @db.VarChar(250)
  startsAt        DateTime?       @db.Timestamptz(3)
  endsAt          DateTime?       @db.Timestamptz(3)
  sortOrder       Int             @default(0)
  isActive        Boolean         @default(true)
  createdAt       DateTime        @default(now()) @db.Timestamptz(3)

  @@index([placement, isActive, sortOrder])
}

model NavigationMenu {
  id        String       @id @default(cuid())
  location  MenuLocation @unique
  itemsJson Json         // ساختار درختی آیتم‌های منو یا ستون‌های فوتر
  updatedAt DateTime     @updatedAt @db.Timestamptz(3)
}

model SeoRedirect {
  id              String   @id @default(cuid())
  sourcePath      String   @unique @db.VarChar(500) // مسیر decode/normalize شده قدیم
  destinationPath String   @db.VarChar(500)         // مسیر جدید
  statusCode      Int      @default(301)
  isAutoGenerated Boolean  @default(true)           // ثبت خودکار هنگام تغییر اسلاگ محصول/دسته/مقاله
  hitCount        Int      @default(0)
  isActive        Boolean  @default(true)
  createdAt       DateTime @default(now()) @db.Timestamptz(3)
  updatedAt       DateTime @updatedAt @db.Timestamptz(3)

  @@index([isActive, sourcePath])
}

model MediaAsset {
  id            String            @id @default(cuid())
  storageDriver StorageDriverType
  storageKey    String            @unique
  url           String
  originalName  String            @db.VarChar(255)
  mimeType      String            @db.VarChar(100)
  sizeBytes     Int
  width         Int?
  height        Int?
  altText       String            @db.VarChar(250)
  uploadedById  String?
  createdAt     DateTime          @default(now()) @db.Timestamptz(3)

  uploadedBy User? @relation(fields: [uploadedById], references: [id], onDelete: SetNull)

  @@index([createdAt(sort: Desc)])
}

model SiteSetting {
  key       String   @id @db.VarChar(100) // مثلاً currency_display, tax_config, seo_defaults, enamad_html, analytics_config
  group     String   @db.VarChar(50)
  valueJson Json
  updatedAt DateTime @updatedAt @db.Timestamptz(3)

  @@index([group])
}

model AuditLog {
  id         String   @id @default(cuid())
  actorId    String
  actorRole  UserRole
  action     String   @db.VarChar(120) // مثلاً product.price_updated, user.banned, gateway.updated
  entityType String   @db.VarChar(80)
  entityId   String?  @db.VarChar(100)
  beforeJson Json?
  afterJson  Json?
  ipAddress  String?  @db.VarChar(45)
  userAgent  String?
  createdAt  DateTime @default(now()) @db.Timestamptz(3)

  actor User @relation(fields: [actorId], references: [id], onDelete: Restrict)

  @@index([actorId, createdAt(sort: Desc)])
  @@index([entityType, entityId])
  @@index([createdAt(sort: Desc)])
}
```

---

## ۴. خلاصه سیستم طراحی (`DESIGN.md`)

فایل کامل در [DESIGN.md](file:///d:/kokam/DESIGN.md) ذخیره شده و خلاصه اجرایی آن به شرح زیر است:

- **الهام بصری و پالت رنگی (برگرفته از تصویر مرجع Zesty + استانداردهای WCAG AA در `ui-ux-pro-max`):**
  - **پس‌زمینه فروشگاه:** کرم عاجی گرم (`#FFFBF7`) و سکشن‌های ملایم هلو-کرم (`#FFF5EC`) در ترکیب با کارت‌های سفید برجسته (`#FFFFFF`).
  - **رنگ برند و CTA اصلی:** نارنجی مرجانی پرانرژی (`#EA580C` / هاور `#C2410C`) با دکمه‌های کپسولی (`rounded-full`)، بج‌های تخفیف و قرص‌های دسته‌بندی فعال.
  - **توکن‌های معنایی:** سبز زمردی `#059669` (موجود/پرداخت موفق)، کهربایی `#D97706`/`#F59E0B` (امتیاز ستاره‌ای/حراج زمان‌دار/کمبود موجودی)، قرمز `#DC2626` (خطا/ناموجود/هشدار تاریخ انقضا).
  - **داشبورد مدیریت (`/admin`):** الگوی *Shopify Polaris* با تراکم بالا (`density: 8/10`)، پس‌زمینه خنثی `#F8FAFC` برای خوانایی طولانی‌مدت جداول و پشتیبانی از حالت تیره اختیاری.
- **تایپوگرافی لوکال فارسی:** فونت متغیر **`Vazirmatn` (`Vazirmatn[wght].woff2`)** با `next/font/local`، ویژگی `tabular-nums` برای هم‌ترازی ستونی مبالغ و نمایش پیش‌فرض **تومان** با ارقام فارسی.
- **معماری سخت‌گیرانه RTL و موبایل‌محور:**
  - فقط کلاس‌های منطقی Tailwind (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`)، `<DirectionProvider direction="rtl">` و آینه‌ای شدن هوشمند آیکون‌های جهت‌دار (`rtl:-scale-x-100`).
  - طراحی اولویت‌دار برای `360px–430px`، حداقل ابعاد لمسی `44×44px`، ناوبری پایین ۵تایی موبایل، فیلترها در `Bottom Sheet` و نوار چسبان «افزودن به سبد» در صفحه محصول.
