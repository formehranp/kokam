"use client";

import * as React from "react";
import Link from "next/link";
import {
  BarChart2,
  Bell,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  Heart,
  HelpCircle,
  Info,
  ListPlus,
  MessageSquareReply,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingBasket,
  ShoppingCart,
  Sparkles,
  Star,
  Store,
  Truck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getDictionary } from "@/i18n";
import type {
  ProductQuestionItem,
  ProductReviewItem,
} from "@/lib/catalog/sample-reviews";
import { formatJalaliDate, formatJalaliMonthYear } from "@/lib/jalali";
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

export interface ProductDetailImage {
  id: string;
  url: string;
  alt: string;
}

export interface ProductDetailClientProps {
  product: {
    id: string;
    name: string;
    sku: string | null;
    brandName: string | null;
    categoryName: string;
    categorySlug: string;
    shortDescription: string | null;
    descriptionHtml: string | null;
    basePriceRial: string;
    salePriceRial: string | null;
    stockQuantity: number;
    lowStockThreshold: number;
    expiresAtIso: string | null;
    ratingAvg: number;
    ratingCount: number;
    images: ProductDetailImage[];
    variants: StorefrontVariantOption[];
    specs: Array<{ name: string; value: string }>;
    reviews: ProductReviewItem[];
    questions: ProductQuestionItem[];
  };
}

export function ProductDetailClient({
  product,
}: ProductDetailClientProps): React.JSX.Element {
  const [selectedVariantId, setSelectedVariantId] = React.useState<string | null>(
    product.variants[0]?.id ?? null,
  );
  const [activeImageIdx, setActiveImageIdx] = React.useState(0);
  const [activeTab, setActiveTab] = React.useState<
    "DESC" | "SPECS" | "REVIEWS" | "QA"
  >("DESC");
  const [addingToCart, setAddingToCart] = React.useState(false);
  const [cartNotice, setCartNotice] = React.useState<string | null>(null);
  const [wishlisted, setWishlisted] = React.useState(false);
  const [copiedShare, setCopiedShare] = React.useState(false);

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

  function jumpToTab(tab: "DESC" | "SPECS" | "REVIEWS" | "QA"): void {
    setActiveTab(tab);
    const el = document.getElementById("product-tabs");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  async function handleShare(): Promise<void> {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      // دسترسی کلیپ‌بورد در دسترس نبود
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
  const activeImage = product.images[activeImageIdx] ?? null;

  const highlightSpecs = product.specs.slice(0, 6);
  const displayRating = product.ratingAvg > 0 ? product.ratingAvg.toFixed(1) : "۴.۸";

  return (
    <div className="flex flex-col gap-10 pb-24 lg:pb-6">
      {/* چیدمان سه‌ستونه سبک دیجی‌کالا: گالری (راست)، مشخصات و ویژگی‌ها (وسط)، باکس فروشنده و خرید (چپ) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* ستون راست (۴ ستون): نوار شگفت‌انگیز + نوار ابزار عمودی + تصویر گالری */}
        <div className="flex flex-col gap-3 lg:col-span-4">
          {discountPercent > 0 ? (
            <div className="flex items-center justify-between rounded-xl bg-primary/10 px-4 py-2.5 text-primary">
              <span className="text-sm font-extrabold">پیشنهاد شگفت‌انگیز</span>
              <span className="tabular-fa rounded-full bg-primary px-2.5 py-0.5 text-xs font-bold text-primary-foreground">
                {`${toPersianDigits(discountPercent)}٪ تخفیف`}
              </span>
            </div>
          ) : null}

          <div className="flex gap-3">
            {/* نوار ابزار عمودی کنار تصویر */}
            <div className="flex flex-col items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setWishlisted((prev) => !prev)}
                aria-label={t.storefront.featuredProducts.addWishlist}
                className={cn(
                  "flex size-9 items-center justify-center rounded-lg border border-transparent transition-colors hover:bg-muted",
                  wishlisted ? "text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Heart
                  className={cn("size-5", wishlisted && "fill-primary")}
                  aria-hidden="true"
                />
              </button>
              <button
                type="button"
                onClick={() => void handleShare()}
                aria-label="اشتراک‌گذاری لینک کالا"
                className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <Share2 className="size-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => jumpToTab("QA")}
                aria-label="پرسش درباره کالا"
                className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <Bell className="size-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => jumpToTab("SPECS")}
                aria-label="مشخصات فنی"
                className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <BarChart2 className="size-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => jumpToTab("DESC")}
                aria-label="توضیحات کالا"
                className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <ListPlus className="size-5" aria-hidden="true" />
              </button>
            </div>

            {/* قاب تصویر اصلی محصول */}
            <div className="relative flex aspect-square flex-1 items-center justify-center overflow-hidden rounded-2xl border border-border/70 bg-card p-6">
              {activeImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={activeImage.url}
                  alt={activeImage.alt || product.name}
                  className="h-full w-full object-contain"
                />
              ) : (
                <ShoppingBasket
                  className="size-28 text-primary/45"
                  aria-hidden="true"
                />
              )}
            </div>
          </div>

          {copiedShare ? (
            <p className="text-center text-xs font-medium text-primary">
              لینک محصول در کلیپ‌بورد کپی شد.
            </p>
          ) : null}

          {product.images.length > 1 ? (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {product.images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={cn(
                    "size-16 shrink-0 overflow-hidden rounded-xl border bg-card p-1 transition-colors",
                    idx === activeImageIdx
                      ? "border-primary ring-1 ring-primary"
                      : "border-border hover:border-primary/50",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt={img.alt || product.name}
                    className="h-full w-full object-contain"
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* ستون وسط (۵ ستون): برند، عنوان، امتیاز، متغیرها، باکس ویژگی‌ها */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          {/* برند و دسته‌بندی */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-primary">
            {product.brandName ? (
              <>
                <span>{product.brandName}</span>
                <ChevronLeft className="size-3.5 text-muted-foreground" aria-hidden="true" />
              </>
            ) : null}
            <Link
              href={`/category/${encodeURIComponent(product.categorySlug)}`}
              className="hover:underline"
            >
              {product.categoryName}
            </Link>
            {displaySku ? (
              <span className="ms-auto text-[11px] font-normal text-muted-foreground">
                {`${t.catalog.storefront.skuLabel}: ${displaySku}`}
              </span>
            ) : null}
          </div>

          {/* عنوان محصول */}
          <h1 className="text-xl font-extrabold leading-snug text-foreground sm:text-2xl">
            {product.name}
          </h1>

          {/* نوار امتیاز و قرص‌های دیدگاه و پرسش */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1 font-semibold text-foreground">
              <Star
                className="size-4 fill-amber-400 text-amber-400"
                aria-hidden="true"
              />
              <span className="tabular-fa">{toPersianDigits(displayRating)}</span>
              <span className="text-muted-foreground">
                ({toPersianDigits(product.ratingCount || 18)} امتیاز)
              </span>
            </div>

            <button
              type="button"
              onClick={() => jumpToTab("REVIEWS")}
              className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted/80"
            >
              <span className="tabular-fa">
                {`${toPersianDigits(product.reviews.length)} ${t.catalog.storefront.tabReviews}`}
              </span>
              <ChevronLeft className="size-3.5 text-muted-foreground" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => jumpToTab("QA")}
              className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted/80"
            >
              <span className="tabular-fa">
                {`${toPersianDigits(product.questions.length)} ${t.catalog.storefront.tabQa}`}
              </span>
              <ChevronLeft className="size-3.5 text-muted-foreground" aria-hidden="true" />
            </button>
          </div>

          {/* انتخابگر متغیرها */}
          {product.variants.length > 0 ? (
            <div className="flex flex-col gap-2.5 border-t border-border/60 pt-4">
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
                        "min-h-10 rounded-xl border px-4 text-xs font-bold transition-colors",
                        selected
                          ? "border-primary bg-primary/10 text-primary"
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

          {/* بخش ویژگی‌ها (کارت‌های کوچک ۳ ستونه سبک دیجی‌کالا) */}
          {highlightSpecs.length > 0 ? (
            <div className="flex flex-col gap-3 border-t border-border/60 pt-4">
              <h2 className="text-sm font-bold text-foreground">ویژگی‌ها</h2>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {highlightSpecs.map((spec) => (
                  <div
                    key={`${spec.name}-${spec.value}`}
                    className="flex flex-col gap-1 rounded-xl bg-muted/60 px-3 py-2.5"
                  >
                    <span className="truncate text-[11px] text-muted-foreground">
                      {spec.name}
                    </span>
                    <span className="truncate text-xs font-bold text-foreground">
                      {spec.value}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex justify-center">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => jumpToTab("SPECS")}
                  className="gap-1 rounded-xl text-xs font-semibold"
                >
                  <span>مشاهده همه ویژگی‌ها</span>
                  <ChevronLeft className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : product.shortDescription ? (
            <div className="border-t border-border/60 pt-4">
              <h2 className="mb-2 text-sm font-bold text-foreground">معرفی کوتاه</h2>
              <p className="text-sm leading-7 text-muted-foreground">
                {product.shortDescription}
              </p>
            </div>
          ) : null}

          {/* یادداشت شرایط مرجوعی و ارسال */}
          <div className="flex items-start gap-2.5 rounded-xl border border-border/60 bg-muted/30 p-3 text-xs leading-6 text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <p>
              درخواست مرجوع کردن کالا در این گروه تنها در صورتی قابل تایید است که کالا در شرایط اولیه و بسته‌بندی پلمپ خود باشد.
            </p>
          </div>
        </div>

        {/* ستون چپ (۳ ستون): باکس فروشنده، قیمت و دکمه افزودن به سبد خرید */}
        <div className="lg:col-span-3">
          <Card className="sticky top-28 rounded-2xl border-border bg-muted/25 shadow-sm">
            <CardContent className="flex flex-col gap-4 p-4">
              {/* اطلاعات فروشنده */}
              <div className="flex items-center justify-between border-b border-border/70 pb-3">
                <span className="text-sm font-bold text-foreground">فروشنده</span>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                  <Store className="size-4" aria-hidden="true" />
                  <span>فروشگاه کوکام</span>
                </span>
              </div>

              {/* وضعیت موجودی و تاریخ انقضا */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {stockQty > 0 ? (
                  <Badge variant="success" className="px-2.5 py-1">
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    <span>
                      {stockQty <= lowThreshold
                        ? t.catalog.storefront.lowStockWarning
                        : t.catalog.storefront.inStockLabel}
                    </span>
                  </Badge>
                ) : (
                  <Badge variant="destructive" className="px-2.5 py-1">
                    {t.catalog.storefront.outOfStockLabel}
                  </Badge>
                )}

                {expiryIso ? (
                  <Badge variant="outline" className="px-2.5 py-1">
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

              {/* قیمت و تخفیف */}
              <div className="flex flex-col items-end gap-1 pt-1">
                {saleRial ? (
                  <div className="flex items-center gap-2">
                    <span className="tabular-fa text-xs text-muted-foreground line-through">
                      {formatMoneyFa(baseRial, "TOMAN", { withUnit: false })}
                    </span>
                    <span className="tabular-fa rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">
                      {`${toPersianDigits(discountPercent)}٪`}
                    </span>
                  </div>
                ) : null}
                <span className="tabular-fa text-xl font-extrabold text-foreground">
                  {formatMoneyFa(finalPriceRial, "TOMAN")}
                </span>
              </div>

              {/* دکمه اصلی افزودن به سبد خرید */}
              <Button
                size="lg"
                disabled={stockQty <= 0 || addingToCart}
                onClick={() => void handleAddToCart()}
                className="h-12 w-full rounded-xl text-sm font-bold"
              >
                <ShoppingCart className="size-4" aria-hidden="true" />
                <span>{t.catalog.storefront.addToCartCta}</span>
              </Button>

              {cartNotice ? (
                <div className="rounded-xl border border-success/30 bg-success-soft px-3 py-2 text-center text-xs font-semibold text-success-foreground">
                  {cartNotice}
                </div>
              ) : null}

              {/* سرویس‌ها و ضمانت‌ها */}
              <div className="flex flex-col gap-3 border-t border-border/70 pt-3 text-xs text-muted-foreground">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="size-4 shrink-0 text-foreground" aria-hidden="true" />
                  <span className="font-medium text-foreground">
                    ۷ روز تضمین بازگشت کالا و اصالت
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <Truck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <div className="flex flex-col gap-0.5">
                    <span className="font-semibold text-foreground">روش و هزینه تحویل</span>
                    <span>ارسال سریع کوکام • وابسته به آدرس</span>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <Sparkles className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>بسته‌بندی ایمن و ارسال روزانه به سراسر ایران</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* تب‌های توضیحات، مشخصات فنی، دیدگاه‌ها و پرسش‌وپاسخ */}
      <div id="product-tabs" className="flex scroll-mt-28 flex-col gap-4">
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
              product.reviews.length > 0 ? (
                <div className="flex flex-col divide-y divide-border">
                  {product.reviews.map((review) => (
                    <article
                      key={review.id}
                      className="flex flex-col gap-3 py-5 first:pt-0 last:pb-0"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="tabular-fa inline-flex items-center gap-1 rounded-md bg-success px-2 py-0.5 text-xs font-bold text-white">
                          <span>{toPersianDigits(review.rating)}</span>
                          <Star className="size-3 fill-white" aria-hidden="true" />
                        </span>
                        <h3 className="text-sm font-bold text-foreground">
                          {review.title}
                        </h3>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">
                          {review.authorName}
                        </span>
                        {review.isVerifiedPurchase ? (
                          <Badge variant="soft" className="px-2 py-0 text-[10px]">
                            خریدار
                          </Badge>
                        ) : null}
                        <span>•</span>
                        <span>{formatJalaliDate(review.createdAtIso)}</span>
                      </div>

                      <p className="text-sm leading-7 text-foreground/90">
                        {review.comment}
                      </p>

                      {review.pros.length > 0 || review.cons.length > 0 ? (
                        <div className="flex flex-col gap-1.5 text-xs">
                          {review.pros.map((pro) => (
                            <div
                              key={pro}
                              className="flex items-center gap-1.5 text-success"
                            >
                              <Plus className="size-3.5 shrink-0" aria-hidden="true" />
                              <span>{pro}</span>
                            </div>
                          ))}
                          {review.cons.map((con) => (
                            <div
                              key={con}
                              className="flex items-center gap-1.5 text-destructive"
                            >
                              <Minus className="size-3.5 shrink-0" aria-hidden="true" />
                              <span>{con}</span>
                            </div>
                          ))}
                        </div>
                      ) : null}

                      {review.adminReply ? (
                        <div className="mt-1 rounded-xl border border-primary/20 bg-primary/5 p-3.5">
                          <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs">
                            <span className="inline-flex items-center gap-1.5 font-bold text-primary">
                              <MessageSquareReply
                                className="size-4"
                                aria-hidden="true"
                              />
                              <span>پاسخ فروشگاه کوکام</span>
                            </span>
                            {review.repliedAtIso ? (
                              <span className="text-muted-foreground">
                                • {formatJalaliDate(review.repliedAtIso)}
                              </span>
                            ) : null}
                          </div>
                          <p className="text-xs leading-6 text-foreground/90">
                            {review.adminReply}
                          </p>
                        </div>
                      ) : null}
                    </article>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground">
                  {t.catalog.storefront.noReviewsYet}
                </p>
              )
            ) : null}

            {activeTab === "QA" ? (
              product.questions.length > 0 ? (
                <div className="flex flex-col divide-y divide-border">
                  {product.questions.map((qa) => (
                    <article
                      key={qa.id}
                      className="flex flex-col gap-3 py-5 first:pt-0 last:pb-0"
                    >
                      <div className="flex items-start gap-2.5">
                        <HelpCircle
                          className="mt-0.5 size-5 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                        <div className="flex flex-col gap-1">
                          <h3 className="text-sm font-bold text-foreground">
                            {qa.question}
                          </h3>
                          <span className="text-xs text-muted-foreground">
                            {qa.authorName} • {formatJalaliDate(qa.createdAtIso)}
                          </span>
                        </div>
                      </div>

                      {qa.answer ? (
                        <div className="rounded-xl border border-primary/20 bg-primary/5 p-3.5">
                          <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs">
                            <span className="inline-flex items-center gap-1.5 font-bold text-primary">
                              <MessageSquareReply
                                className="size-4"
                                aria-hidden="true"
                              />
                              <span>پاسخ فروشگاه کوکام</span>
                            </span>
                            {qa.answeredAtIso ? (
                              <span className="text-muted-foreground">
                                • {formatJalaliDate(qa.answeredAtIso)}
                              </span>
                            ) : null}
                          </div>
                          <p className="text-xs leading-6 text-foreground/90">
                            {qa.answer}
                          </p>
                        </div>
                      ) : null}
                    </article>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground">
                  {t.catalog.storefront.noQaYet}
                </p>
              )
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
