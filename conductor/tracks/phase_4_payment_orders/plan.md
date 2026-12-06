# برنامه اجرایی (فاز ۴ — لایه درگاه پرداخت و مدیریت سفارش‌ها)

## تسک‌های اجرایی فاز

- [x] Task: پیاده‌سازی رزرو اتمیک موجودی، ثبت سفارش و Job آزادسازی خودکار در سرویس Worker
  - [x] پیاده‌سازی `reserveInventoryInTx`, `commitReservedInventoryInTx`, `releaseReservedInventoryInTx` با کوئری شرطی اتمیک
  - [x] پیاده‌سازی پردازشگر `order-expiry-queue` در سرویس مستقل `src/worker/index.ts`
- [x] Task: پیاده‌سازی لایه `PaymentGateway`، درگاه زرین‌پال v4 (+ Sandbox) و قفل Idempotency
  - [x] نوشتن تست‌های واحد زرین‌پال v4 (کدهای ۱۰۰ و ۱۰۱) و تست هم‌زمانی قفل Redis
  - [x] پیاده‌سازی `/api/checkout`, `/api/payment/[driver]/callback` و `/payment/callback`
- [x] Task: پیاده‌سازی مدیریت سفارش‌ها، چاپ فاکتور/برچسب پستی و رهگیری سفارش
  - [x] پیاده‌سازی `/admin/orders` و قالب چاپ `@media print` در `/admin/orders/[id]/print`
  - [x] پیاده‌سازی صفحه عمومی رهگیری سفارش (`/track-order`) و اتصال پیامک‌های رویدادی سفارش
