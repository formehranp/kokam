"use client";

import * as React from "react";
import { CalendarClock, CheckCircle2, ShoppingBasket, ShoppingCart } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getDictionary } from "@/i18n";
import { formatJalaliMonthYear } from "@/lib/jalali";
import { calculateDiscountPercent, formatMoneyFa } from "@/lib/money";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";

const t = getDictionary();

export interface StorefrontVariantOption {
  id: string;
  sku: string;
  title: string;
  priceRial: string;
  salePriceRial: string | null;
  stockQuantity: number;
  lowStockThreshold: number;
  expiresAtIso: string | null;
}

export interface ProductDetailClientProps {
  product: {
    id: string;
    name: string;
    sku: string | null;
    brandName: string | null;
    shortDescription: string | null;
    descriptionHtml: string | null;
    basePriceRial: string;
    salePriceRial: string | null;
    stockQuantity: number;
    lowStockThreshold: number;
    expiresAtIso: string | null;
    variants: StorefrontVariantOption[];
    specs: Array<{ name: string; value: string }>;
  };
}

export function ProductDetailClient({
  product,
}: ProductDetailClientProps): React.JSX.Element {
  const [selectedVariantId, setSelectedVariantId] = React.useState<string | null>(
    product.variants[0]?.id ?? null,
  );
  const [activeTab, setActiveTab] = React.useState<
    "DESC" | "SPECS" | "REVIEWS" | "QA"
  >("DESC");
  const [addingToCart, setAddingToCart] = React.useState(false);
  const [cartNotice, setCartNotice] = React.useState<string | null>(null);

  async function handleAddToCart(): Promise<void> {
    setAddingToCart(true);
    setCartNotice(null);
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          variantId: selectedVariantId,
          quantityDelta: 1,
        }),
      });
      const data = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setCartNotice(data.message ?? "خطا در افزودن به سبد خرید");
        return;
      }
      setCartNotice("کالا با موفقیت به سبد خرید اضافه شد.");
    } finally {
      setAddingToCart(false);
    }
  }

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? null;

  const baseRial = BigInt(activeVariant?.priceRial ?? product.basePriceRial);
  const saleRial = activeVariant
    ? activeVariant.salePriceRial
      ? BigInt(activeVariant.salePriceRial)
      : null
    : product.salePriceRial
      ? BigInt(product.salePriceRial)
      : null;

  const finalPriceRial = saleRial ?? baseRial;
  const discountPercent = calculateDiscountPercent(baseRial, saleRial);
  const stockQty = activeVariant?.stockQuantity ?? product.stockQuantity;
  const lowThreshold =
    activeVariant?.lowStockThreshold ?? product.lowStockThreshold;
  const expiryIso = activeVariant?.expiresAtIso ?? product.expiresAtIso;
  const displaySku = activeVariant?.sku ?? product.sku;

  return (
    <div className="flex flex-col gap-10 pb-20 lg:pb-0">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* گالری محصول */}
        <div className="lg:col-span-5">
          <div className="relative flex aspect-square items-center justify-center rounded-3xl border border-border bg-background-subtle p-8">
            {discountPercent > 0 ? (
              <Badge className="tabular-fa absolute top-4 start-4 px-3 py-1 text-sm">
                {`${toPersianDigits(discountPercent)}٪-`}
              </Badge>
            ) : null}
            <ShoppingBasket
              className="size-28 text-primary/60"
              aria-hidden="true"
            />
          </div>
        </div>

        {/* اطلاعات اصلی، متغیرها و باکس خرید */}
        <div className="flex flex-col gap-5 lg:col-span-7">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {product.brandName ? (
                <Badge variant="soft">
                  {`${t.catalog.storefront.brandLabel}: ${product.brandName}`}
                </Badge>
              ) : null}
              {displaySku ? (
                <span>{`${t.catalog.storefront.skuLabel}: ${displaySku}`}</span>
              ) : null}
            </div>

            <h1 className="text-2xl font-extrabold leading-snug text-foreground sm:text-3xl">
              {product.name}
            </h1>

            {product.shortDescription ? (
              <p className="text-sm leading-7 text-muted-foreground">
                {product.shortDescription}
              </p>
            ) : null}
          </div>

          {/* انتخابگر متغیرها */}
          {product.variants.length > 0 ? (
            <div className="flex flex-col gap-2.5">
              <p className="text-sm font-bold text-foreground">
                {t.catalog.storefront.selectVariant}
              </p>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((variant) => {
                  const selected = variant.id === selectedVariantId;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => setSelectedVariantId(variant.id)}
                      className={cn(
                        "min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors",
                        selected
                          ? "border-primary bg-accent text-accent-foreground"
                          : "border-border bg-card text-foreground hover:border-primary/40",
                      )}
                    >
                      {variant.title}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* وضعیت موجودی و تاریخ انقضا */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            {stockQty > 0 ? (
              <Badge variant="success" className="px-3 py-1">
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                <span>
                  {stockQty <= lowThreshold
                    ? t.catalog.storefront.lowStockWarning
                    : t.catalog.storefront.inStockLabel}
                </span>
              </Badge>
            ) : (
              <Badge variant="destructive" className="px-3 py-1">
                {t.catalog.storefront.outOfStockLabel}
              </Badge>
            )}

            {expiryIso ? (
              <Badge variant="outline" className="px-3 py-1">
                <CalendarClock
                  className="size-3.5 text-primary"
                  aria-hidden="true"
                />
                <span>
                  {`${t.catalog.storefront.expiryLabel}: ${formatJalaliMonthYear(expiryIso)}`}
                </span>
              </Badge>
            ) : null}
          </div>

          {/* باکس قیمت و دکمه خرید دسکتاپ */}
          <Card className="hidden border-border bg-card lg:block">
            <CardContent className="flex items-center justify-between gap-4 p-5">
              <div className="flex flex-col">
                {saleRial ? (
                  <span className="tabular-fa text-sm text-muted-foreground line-through">
                    {formatMoneyFa(baseRial, "TOMAN", { withUnit: false })}
                  </span>
                ) : null}
                <span className="tabular-fa text-2xl font-extrabold text-foreground">
                  {formatMoneyFa(finalPriceRial, "TOMAN")}
                </span>
              </div>

              <Button
                size="lg"
                disabled={stockQty <= 0 || addingToCart}
                onClick={() => void handleAddToCart()}
                className="min-w-52"
              >
                <ShoppingCart className="size-5" aria-hidden="true" />
                <span>{t.catalog.storefront.addToCartCta}</span>
              </Button>
            </CardContent>
          </Card>

          {cartNotice ? (
            <div className="rounded-xl border border-success/30 bg-success-soft px-4 py-2 text-xs font-semibold text-success-foreground">
              {cartNotice}
            </div>
          ) : null}
        </div>
      </div>

      {/* تب‌های توضیحات، مشخصات فنی، دیدگاه‌ها و پرسش‌وپاسخ */}
      <div className="flex flex-col gap-4">
        <div
          role="tablist"
          className="flex gap-2 overflow-x-auto border-b border-border pb-2"
        >
          {(
            [
              ["DESC", t.catalog.storefront.tabDescription],
              ["SPECS", t.catalog.storefront.tabSpecs],
              ["REVIEWS", t.catalog.storefront.tabReviews],
              ["QA", t.catalog.storefront.tabQa],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={activeTab === key}
              onClick={() => setActiveTab(key)}
              className={cn(
                "min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold transition-colors",
                activeTab === key
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <Card>
          <CardContent className="p-5 text-sm leading-7 text-foreground">
            {activeTab === "DESC" ? (
              product.descriptionHtml ? (
                <div
                  className="prose prose-sm max-w-none"
                  dangerouslySetInnerHTML={{ __html: product.descriptionHtml }}
                />
              ) : (
                <p className="text-muted-foreground">
                  {product.shortDescription ?? product.name}
                </p>
              )
            ) : null}

            {activeTab === "SPECS" ? (
              product.specs.length > 0 ? (
                <dl className="divide-y divide-border">
                  {product.specs.map((spec) => (
                    <div
                      key={`${spec.name}-${spec.value}`}
                      className="grid grid-cols-3 gap-3 py-2.5"
                    >
                      <dt className="font-semibold text-muted-foreground">
                        {spec.name}
                      </dt>
                      <dd className="col-span-2 font-medium text-foreground">
                        {spec.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-muted-foreground">{product.name}</p>
              )
            ) : null}

            {activeTab === "REVIEWS" ? (
              <p className="text-muted-foreground">
                {t.catalog.storefront.noReviewsYet}
              </p>
            ) : null}

            {activeTab === "QA" ? (
              <p className="text-muted-foreground">
                {t.catalog.storefront.noQaYet}
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* نوار چسبان «افزودن به سبد خرید» مخصوص موبایل (مطابق DESIGN.md) */}
      <div className="fixed inset-x-0 bottom-[60px] z-30 border-t border-border bg-card/95 px-4 py-3 shadow-[var(--shadow-sticky-bottom)] backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
          <Button
            size="default"
            disabled={stockQty <= 0 || addingToCart}
            onClick={() => void handleAddToCart()}
            className="flex-1"
          >
            <ShoppingCart className="size-4" aria-hidden="true" />
            <span>{t.catalog.storefront.addToCartCta}</span>
          </Button>
          <div className="flex flex-col items-end">
            {saleRial ? (
              <span className="tabular-fa text-xs text-muted-foreground line-through">
                {formatMoneyFa(baseRial, "TOMAN", { withUnit: false })}
              </span>
            ) : null}
            <span className="tabular-fa text-base font-extrabold text-foreground">
              {formatMoneyFa(finalPriceRial, "TOMAN")}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
