import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Clock,
  Gamepad2,
  ShieldCheck,
  ShoppingBasket,
  Sparkles,
  SprayCan,
  Star,
  Truck,
  UtensilsCrossed,
  Watch,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { JsonLdScript } from "@/components/seo/json-ld-script";
import { getDictionary } from "@/i18n";
import { DEFAULT_MASTER_CATEGORIES } from "@/lib/catalog/default-categories";
import { REAL_SAMPLE_PRODUCTS } from "@/lib/catalog/sample-products";
import { ProductCard, type ProductCardData } from "@/components/storefront/product-card";
import { prisma } from "@/server/db/prisma";
import {
  buildOrganizationJsonLd,
  buildWebsiteSearchActionJsonLd,
} from "@/lib/seo/json-ld";

const t = getDictionary();

function getCategoryIcon(iconName: string): React.ComponentType<{ className?: string }> {
  switch (iconName) {
    case "Sparkles":
      return Sparkles;
    case "SprayCan":
      return SprayCan;
    case "UtensilsCrossed":
      return UtensilsCrossed;
    case "Watch":
      return Watch;
    case "Gamepad2":
      return Gamepad2;
    case "ShoppingBasket":
    default:
      return ShoppingBasket;
  }
}

export default async function StorefrontHomePage(): Promise<React.JSX.Element> {
  let homeProducts: ProductCardData[] = [];
  try {
    const rows = await prisma.product.findMany({
      where: { status: "PUBLISHED" },
      orderBy: [{ isFeatured: "desc" }, { salesCount: "desc" }],
      take: 20,
      include: {
        images: {
          orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
          take: 1,
          select: { url: true },
        },
      },
    });
    homeProducts = rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      basePriceRial: row.basePriceRial,
      salePriceRial: row.salePriceRial,
      ratingAvg: row.ratingAvg,
      ratingCount: row.ratingCount,
      expiresAt: row.expiresAt,
      stockQuantity: row.stockQuantity,
      imageUrl: row.images[0]?.url ?? null,
    }));
  } catch {
    // در نبود اتصال دیتابیس، محصولات نمونه واقعی نمایش داده می‌شوند
  }

  if (homeProducts.length === 0) {
    homeProducts = REAL_SAMPLE_PRODUCTS.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      basePriceRial: p.basePriceRial,
      salePriceRial: p.salePriceRial,
      ratingAvg: p.ratingAvg,
      ratingCount: p.ratingCount,
      expiresAt: p.expiresAt,
      stockQuantity: p.stockQuantity,
      imageUrl: p.imageUrl,
    }));
  }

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

      {/* دسته‌بندی‌های مادر شش‌گانه */}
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

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
          {DEFAULT_MASTER_CATEGORIES.map((category) => {
            const Icon = getCategoryIcon(category.iconName);
            return (
              <Link
                key={category.key}
                href={`/category/${encodeURIComponent(category.slug)}`}
                className="group flex flex-col items-center rounded-2xl border border-border bg-card p-4 text-center shadow-[var(--shadow-card)] transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[var(--shadow-card-hover)] sm:p-5"
              >
                <span className="flex size-16 items-center justify-center rounded-full bg-accent/80 text-primary ring-4 ring-background-subtle transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <Icon className="size-7" aria-hidden="true" />
                </span>
                <h3 className="mt-3.5 text-sm font-bold text-foreground">
                  {category.name}
                </h3>
                <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-muted-foreground">
                  {category.sub}
                </p>
              </Link>
            );
          })}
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
          {homeProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>
    </div>
  );
}
