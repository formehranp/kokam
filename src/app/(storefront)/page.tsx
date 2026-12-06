import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Baby,
  Clock,
  Heart,
  ShieldCheck,
  ShoppingBasket,
  Sparkles,
  Star,
  Truck,
  UtensilsCrossed,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { JsonLdScript } from "@/components/seo/json-ld-script";
import { getDictionary } from "@/i18n";
import { formatJalaliMonthYear } from "@/lib/jalali";
import { calculateDiscountPercent, formatMoneyFa } from "@/lib/money";
import { toPersianDigits } from "@/lib/persian";
import {
  buildOrganizationJsonLd,
  buildWebsiteSearchActionJsonLd,
} from "@/lib/seo/json-ld";

const t = getDictionary();

const CATEGORIES = [
  {
    key: "supermarket",
    ...t.storefront.categoriesSection.items.supermarket,
    Icon: ShoppingBasket,
  },
  {
    key: "homeKitchen",
    ...t.storefront.categoriesSection.items.homeKitchen,
    Icon: UtensilsCrossed,
  },
  {
    key: "beautyCare",
    ...t.storefront.categoriesSection.items.beautyCare,
    Icon: Sparkles,
  },
  {
    key: "babyKids",
    ...t.storefront.categoriesSection.items.babyKids,
    Icon: Baby,
  },
] as const;

const SAMPLE_PRODUCTS = [
  {
    id: "sample-1",
    name: "پک خشکبار چهارمغز دست‌چین ممتاز ۵۰۰ گرمی",
    slug: "پک-خشکبار-چهارمغز-ممتاز-500-گرمی",
    basePriceRial: 6800000n,
    salePriceRial: 5440000n,
    rating: "۴.۹",
    reviewsCount: 142,
    expiresAt: new Date("2027-05-10T00:00:00.000Z"),
  },
  {
    id: "sample-2",
    name: "سرم آبرسان هیالورونیک اسید مناسب انواع پوست ۳۰ میل",
    slug: "سرم-آبرسان-هیالورونیک-اسید-30-میل",
    basePriceRial: 4900000n,
    salePriceRial: 3920000n,
    rating: "۴.۸",
    reviewsCount: 89,
    expiresAt: new Date("2027-08-15T00:00:00.000Z"),
  },
  {
    id: "sample-3",
    name: "ست ظروف نگهداری غذای کودک فاقد BPA بسته ۳ عددی",
    slug: "ست-ظروف-نگهداری-غذای-کودک",
    basePriceRial: 3600000n,
    salePriceRial: null,
    rating: "۴.۷",
    reviewsCount: 54,
    expiresAt: null,
  },
  {
    id: "sample-4",
    name: "سرویس قابلمه گرانیتی نچسب ۶ پارچه رنگ کرم مات",
    slug: "سرویس-قابلمه-گرانیتی-6-پارچه",
    basePriceRial: 24500000n,
    salePriceRial: 20800000n,
    rating: "۴.۹",
    reviewsCount: 210,
    expiresAt: null,
  },
] as const;

export default function StorefrontHomePage(): React.JSX.Element {
  return (
    <div className="flex flex-col gap-12 py-6 md:gap-16 md:py-10">
      <JsonLdScript data={buildOrganizationJsonLd()} />
      <JsonLdScript data={buildWebsiteSearchActionJsonLd()} />
      {/* بنر قهرمان (الهام‌گرفته از تصویر مرجع Zesty با چیدمان راست‌به‌چپ فارسی) */}
      <section className="mx-auto w-full max-w-7xl px-4 lg:px-6">
        <div className="relative overflow-hidden rounded-3xl border border-border bg-background-subtle p-6 sm:p-10 lg:p-12">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="flex flex-col items-start gap-5 lg:col-span-7">
              <Badge variant="soft" className="px-3.5 py-1 text-xs">
                <Zap className="size-3.5 text-primary" aria-hidden="true" />
                <span>{t.storefront.hero.badge}</span>
              </Badge>

              <h1 className="text-3xl font-extrabold leading-[1.38] tracking-tight text-foreground sm:text-4xl lg:text-[2.75rem]">
                {t.storefront.hero.titleStart}{" "}
                <span className="text-primary">
                  {t.storefront.hero.titleHighlight}
                </span>{" "}
                {t.storefront.hero.titleEnd}
              </h1>

              <p className="max-w-xl text-sm leading-7 text-muted-foreground sm:text-base">
                {t.storefront.hero.subtitle}
              </p>

              <div className="flex w-full flex-wrap items-center gap-3 pt-1 sm:w-auto">
                <Button asChild size="lg" className="w-full sm:w-auto">
                  <Link href="/products">
                    <span>{t.storefront.hero.primaryCta}</span>
                    <ArrowLeft className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="w-full sm:w-auto"
                >
                  <Link href="/products?filter=sale">
                    <span>{t.storefront.hero.secondaryCta}</span>
                  </Link>
                </Button>
              </div>

              <div className="mt-2 flex items-center gap-3 text-xs font-medium text-muted-foreground sm:text-sm">
                <div className="flex items-center gap-1 rounded-full bg-card px-3 py-1.5 shadow-2xs">
                  <Star
                    className="size-4 fill-warning text-warning"
                    aria-hidden="true"
                  />
                  <span className="tabular-fa font-bold text-foreground">
                    {t.storefront.hero.ratingScore}
                  </span>
                </div>
                <span>{t.storefront.hero.happyCustomers}</span>
              </div>
            </div>

            {/* کارت‌های شناور اعتمادساز الهام‌گرفته از تصویر مرجع */}
            <div className="relative flex flex-col gap-4 lg:col-span-5">
              <div className="rounded-3xl border border-border bg-card p-6 shadow-[var(--shadow-floating)]">
                <div className="flex items-center justify-between gap-4 border-b border-border pb-4">
                  <div className="flex items-center gap-3">
                    <span className="flex size-12 items-center justify-center rounded-2xl bg-accent text-primary">
                      <Clock className="size-6" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {t.storefront.hero.deliveryFloatLabel}
                      </p>
                      <p className="tabular-fa text-base font-extrabold text-foreground">
                        {t.storefront.hero.deliveryFloatValue}
                      </p>
                    </div>
                  </div>
                  <Badge variant="success">
                    {t.storefront.featuredProducts.inStock}
                  </Badge>
                </div>

                <div className="mt-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-base font-extrabold text-primary">
                      {t.storefront.hero.promoFloatTitle}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t.storefront.hero.promoFloatSubtitle}
                    </p>
                  </div>
                  <span className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <ShoppingBasket className="size-5" aria-hidden="true" />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* سه ویژگی اعتمادساز */}
      <section className="mx-auto w-full max-w-7xl px-4 lg:px-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card className="border-border/70">
            <CardContent className="flex items-start gap-4 p-5">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-accent text-primary">
                <Truck className="size-6" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="text-sm font-bold text-foreground">
                  {t.storefront.features.fastDeliveryTitle}
                </h2>
                <p className="text-xs leading-6 text-muted-foreground">
                  {t.storefront.features.fastDeliveryDesc}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardContent className="flex items-start gap-4 p-5">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-success-soft text-success">
                <ShieldCheck className="size-6" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="text-sm font-bold text-foreground">
                  {t.storefront.features.authenticityTitle}
                </h2>
                <p className="text-xs leading-6 text-muted-foreground">
                  {t.storefront.features.authenticityDesc}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardContent className="flex items-start gap-4 p-5">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-warning-soft text-warning">
                <Zap className="size-6" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="text-sm font-bold text-foreground">
                  {t.storefront.features.securePaymentTitle}
                </h2>
                <p className="text-xs leading-6 text-muted-foreground">
                  {t.storefront.features.securePaymentDesc}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* دسته‌بندی‌های مادر چهارگانه */}
      <section className="mx-auto w-full max-w-7xl px-4 lg:px-6">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold text-primary">
              {t.storefront.categoriesSection.eyebrow}
            </p>
            <h2 className="mt-1 text-xl font-extrabold text-foreground sm:text-2xl">
              {t.storefront.categoriesSection.title}
            </h2>
          </div>
          <Link
            href="/products"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            <span>{t.storefront.categoriesSection.viewAll}</span>
            <ArrowLeft className="size-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {CATEGORIES.map(({ key, name, sub, slug, Icon }) => (
            <Link
              key={key}
              href={`/category/${encodeURIComponent(slug)}`}
              className="group rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[var(--shadow-card-hover)] sm:p-5"
            >
              <span className="flex size-12 items-center justify-center rounded-2xl bg-accent text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <Icon className="size-6" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-sm font-bold text-foreground sm:text-base">
                {name}
              </h3>
              <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">
                {sub}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* پیش‌نمایش کارت محصولات منطبق بر DESIGN.md */}
      <section className="mx-auto w-full max-w-7xl px-4 lg:px-6">
        <div className="mb-5">
          <p className="text-xs font-bold text-primary">
            {t.storefront.featuredProducts.eyebrow}
          </p>
          <h2 className="mt-1 text-xl font-extrabold text-foreground sm:text-2xl">
            {t.storefront.featuredProducts.title}
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {SAMPLE_PRODUCTS.map((product) => {
            const discountPercent = calculateDiscountPercent(
              product.basePriceRial,
              product.salePriceRial,
            );
            const finalPriceRial =
              product.salePriceRial ?? product.basePriceRial;

            return (
              <Card
                key={product.id}
                className="group relative overflow-hidden transition-shadow duration-200 hover:shadow-[var(--shadow-card-hover)]"
              >
                <div className="relative aspect-square bg-background-subtle p-4">
                  {discountPercent > 0 ? (
                    <Badge className="tabular-fa absolute top-2.5 start-2.5 z-10">
                      {`${toPersianDigits(discountPercent)}٪-`}
                    </Badge>
                  ) : null}

                  <button
                    type="button"
                    aria-label={t.storefront.featuredProducts.addWishlist}
                    className="absolute top-1.5 end-1.5 z-10 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-card/90 text-muted-foreground shadow-2xs transition-colors hover:text-destructive"
                  >
                    <Heart className="size-4" aria-hidden="true" />
                  </button>

                  <div className="flex h-full w-full items-center justify-center rounded-xl border border-dashed border-border/80 bg-card/60 text-primary/70">
                    <ShoppingBasket className="size-12" aria-hidden="true" />
                  </div>
                </div>

                <CardContent className="flex flex-1 flex-col justify-between gap-3 p-3.5 sm:p-4">
                  <div className="flex flex-col gap-1.5">
                    {product.expiresAt ? (
                      <span className="text-[11px] font-medium text-success">
                        {`${t.storefront.featuredProducts.expiryPrefix} ${formatJalaliMonthYear(product.expiresAt)}`}
                      </span>
                    ) : null}

                    <Link
                      href={`/product/${encodeURIComponent(product.slug)}`}
                      className="line-clamp-2 text-xs font-semibold leading-5 text-foreground hover:text-primary sm:text-sm"
                    >
                      {product.name}
                    </Link>

                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Star
                        className="size-3.5 fill-warning text-warning"
                        aria-hidden="true"
                      />
                      <span className="tabular-fa font-semibold text-foreground">
                        {product.rating}
                      </span>
                      <span className="tabular-fa">
                        ({toPersianDigits(product.reviewsCount)})
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5 border-t border-border/60 pt-2.5">
                    <div className="flex flex-col items-end">
                      {product.salePriceRial ? (
                        <span className="tabular-fa text-xs text-muted-foreground line-through">
                          {formatMoneyFa(product.basePriceRial, "TOMAN", {
                            withUnit: false,
                          })}
                        </span>
                      ) : null}
                      <span className="tabular-fa text-sm font-extrabold text-foreground sm:text-base">
                        {formatMoneyFa(finalPriceRial, "TOMAN")}
                      </span>
                    </div>

                    <Button size="sm" className="min-h-11 w-full text-xs">
                      {t.storefront.featuredProducts.addToCart}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
