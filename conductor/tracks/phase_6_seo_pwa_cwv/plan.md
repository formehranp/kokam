# برنامه اجرایی (فاز ۶ — سئو کامل (Metadata، JSON-LD، Sitemap، ریدایرکت ۳۰۱)، PWA و بهینه‌سازی Core Web Vitals)

## تسک‌های اجرایی فاز

- [ ] Task: پیاده‌سازی موتور Metadata پویا، `sitemap.ts` چندبخشی، `robots.ts` و مدیریت ریدایرکت ۳۰۱
  - [ ] تکمیل `generateMetadata`، تگ‌های `canonical` صفحه‌بندی و فیلدهای سئوی داشبورد
  - [ ] پیاده‌سازی `sitemap.ts`، `robots.ts` و جدول مدیریت ریدایرکت‌های ۳۰۱ با کش Redis
- [ ] Task: پیاده‌سازی سازنده‌های تایپ‌سیف JSON-LD برای تمام موجودیت‌های فروشگاه و بلاگ
  - [ ] نوشتن تست‌های واحد اعتبارسنجی ساختار JSON-LD (`Product`, `BreadcrumbList`, `Organization`, `WebSite`, `FAQPage`, `Article`)
  - [ ] تزریق امن اسکیماها در صفحات مربوطه
- [ ] Task: پیاده‌سازی PWA کاملاً لوکال، یکپارچه‌سازی آنالیتیکس Self-Hosted و بهینه‌سازی CWV
  - [ ] ایجاد `manifest.ts`، آیکون‌های استاندارد، صفحه آفلاین و پشتیبانی Umami/Matomo و تگ Search Console
  - [ ] ممیزی تصاویر `next/image`، باندل‌های کلاینت، کش ISR و رساندن شاخص‌های موبایل به سطح هدف >90
- [ ] Task: Phase Verification & Checkpoint (Refer to workflow.md)
  - [ ] اجرای تست‌ها، تایپ‌چک، بیلد، بررسی خروجی سئو/JSON-LD و ریویو CodeRabbit
