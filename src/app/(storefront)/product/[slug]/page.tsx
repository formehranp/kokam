import * as React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { JsonLdScript } from "@/components/seo/json-ld-script";
import { ProductCard } from "@/components/storefront/product-card";
import { ProductDetailClient } from "@/components/storefront/product-detail-client";
import { getDictionary } from "@/i18n";
import {
  REAL_SAMPLE_PRODUCTS,
  findSampleProductBySlug,
} from "@/lib/catalog/sample-products";
import {
  getSampleQuestionsForProduct,
  getSampleReviewsForProduct,
} from "@/lib/catalog/sample-reviews";
import { env } from "@/lib/env";
import { safeDecodeSlug } from "@/lib/persian";
import {
  buildBreadcrumbJsonLd,
  buildProductJsonLd,
} from "@/lib/seo/json-ld";
import { prisma } from "@/server/db/prisma";
import { getEffectivePriceRial } from "@/server/modules/catalog/products.service";

export const revalidate = 60;

const t = getDictionary();

export async function generateMetadata(props: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await props.params;
  const decoded = safeDecodeSlug(slug);
  const product = await prisma.product
    .findUnique({
      where: { slug: decoded },
      select: {
        name: true,
        shortDescription: true,
        seoTitle: true,
        seoDescription: true,
        canonicalUrl: true,
        isNoIndex: true,
      },
    })
    .catch(() => null);

  if (!product) {
    return { title: "محصول یافت نشد" };
  }

  const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  return {
    title: product.seoTitle ?? product.name,
    description: product.seoDescription ?? product.shortDescription ?? product.name,
    alternates: {
      canonical:
        product.canonicalUrl ?? `${baseUrl}/product/${encodeURIComponent(decoded)}`,
    },
    robots: product.isNoIndex
      ? { index: false, follow: true }
      : { index: true, follow: true },
  };
}

export default async function ProductDetailPage(props: {
  params: Promise<{ slug: string }>;
}): Promise<React.JSX.Element> {
  const { slug: rawSlug } = await props.params;
  const decodedSlug = safeDecodeSlug(rawSlug);

  const redirectRow = await prisma.seoRedirect
    .findUnique({
      where: { sourcePath: `/product/${decodedSlug}` },
    })
    .catch(() => null);
  if (redirectRow?.isActive) {
    permanentRedirect(redirectRow.destinationPath);
  }

  const product = await prisma.product
    .findUnique({
      where: { slug: decodedSlug },
      include: {
        brand: { select: { name: true } },
        primaryCategory: { select: { id: true, name: true, slug: true } },
        variants: {
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
        },
        images: {
          orderBy: { sortOrder: "asc" },
          select: { id: true, url: true, alt: true },
        },
        specifications: {
          include: {
            attribute: { select: { name: true } },
            attributeValue: { select: { value: true } },
          },
          orderBy: { sortOrder: "asc" },
        },
        reviews: {
          where: { status: "APPROVED" },
          orderBy: { createdAt: "desc" },
          take: 20,
          include: {
            user: { select: { fullName: true } },
          },
        },
        questions: {
          where: { status: "APPROVED" },
          orderBy: { createdAt: "desc" },
          take: 20,
          include: {
            user: { select: { fullName: true } },
          },
        },
      },
    })
    .catch(() => null);

  if (!product) {
    const sample = findSampleProductBySlug(decodedSlug);
    if (!sample) {
      notFound();
    }
    const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
    const effectivePriceRial = sample.salePriceRial ?? sample.basePriceRial;
    const sampleRelated = REAL_SAMPLE_PRODUCTS.filter(
      (p) => p.categorySlug === sample.categorySlug && p.id !== sample.id,
    ).slice(0, 4);

    return (
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-6 lg:px-6">
        <JsonLdScript
          data={buildBreadcrumbJsonLd([
            { name: t.catalog.storefront.breadcrumbHome, url: baseUrl },
            {
              name: sample.categoryName,
              url: `${baseUrl}/category/${encodeURIComponent(sample.categorySlug)}`,
            },
            {
              name: sample.name,
              url: `${baseUrl}/product/${encodeURIComponent(sample.slug)}`,
            },
          ])}
        />
        <JsonLdScript
          data={buildProductJsonLd({
            name: sample.name,
            description: sample.shortDescription,
            url: `${baseUrl}/product/${encodeURIComponent(sample.slug)}`,
            sku: sample.sku,
            brandName: sample.brandName,
            priceRial: effectivePriceRial,
            inStock: sample.stockQuantity > 0,
            ratingAvg: sample.ratingAvg,
            ratingCount: sample.ratingCount,
          })}
        />
        <nav
          aria-label="مسیر راهنما"
          className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"
        >
          <Link href="/" className="hover:text-primary">
            {t.catalog.storefront.breadcrumbHome}
          </Link>
          <ChevronLeft className="size-3.5" aria-hidden="true" />
          <Link
            href={`/category/${encodeURIComponent(sample.categorySlug)}`}
            className="hover:text-primary"
          >
            {sample.categoryName}
          </Link>
          <ChevronLeft className="size-3.5" aria-hidden="true" />
          <span className="font-semibold text-foreground">{sample.name}</span>
        </nav>

        <ProductDetailClient
          product={{
            id: sample.id,
            name: sample.name,
            sku: sample.sku,
            brandName: sample.brandName,
            categoryName: sample.categoryName,
            categorySlug: sample.categorySlug,
            shortDescription: sample.shortDescription,
            descriptionHtml: sample.descriptionHtml,
            basePriceRial: sample.basePriceRial.toString(),
            salePriceRial: sample.salePriceRial?.toString() ?? null,
            stockQuantity: sample.stockQuantity,
            lowStockThreshold: 5,
            expiresAtIso: sample.expiresAt?.toISOString() ?? null,
            ratingAvg: sample.ratingAvg,
            ratingCount: sample.ratingCount,
            images: [{ id: `${sample.id}-img`, url: sample.imageUrl, alt: sample.name }],
            variants: sample.variants.map((v) => ({
              id: v.id,
              sku: v.sku,
              title: v.title,
              priceRial: v.priceRial.toString(),
              salePriceRial: v.salePriceRial?.toString() ?? null,
              stockQuantity: v.stockQuantity,
              lowStockThreshold: 3,
              expiresAtIso: sample.expiresAt?.toISOString() ?? null,
            })),
            specs: [...sample.specs],
            reviews: getSampleReviewsForProduct({
              id: sample.id,
              name: sample.name,
              categorySlug: sample.categorySlug,
            }),
            questions: getSampleQuestionsForProduct({
              id: sample.id,
              categorySlug: sample.categorySlug,
            }),
          }}
        />

        {sampleRelated.length > 0 ? (
          <section className="flex flex-col gap-4">
            <h2 className="text-xl font-extrabold text-foreground">
              {t.catalog.storefront.relatedProductsTitle}
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {sampleRelated.map((item) => (
                <ProductCard
                  key={item.id}
                  product={{
                    id: item.id,
                    name: item.name,
                    slug: item.slug,
                    basePriceRial: item.basePriceRial,
                    salePriceRial: item.salePriceRial,
                    ratingAvg: item.ratingAvg,
                    ratingCount: item.ratingCount,
                    expiresAt: item.expiresAt,
                    stockQuantity: item.stockQuantity,
                    imageUrl: item.imageUrl,
                  }}
                />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    );
  }

  if (product.status !== "PUBLISHED") {
    notFound();
  }

  const relatedProducts = await prisma.product.findMany({
    where: {
      status: "PUBLISHED",
      primaryCategoryId: product.primaryCategoryId,
      id: { not: product.id },
    },
    orderBy: { salesCount: "desc" },
    take: 4,
  });

  const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  const effectivePriceRial = getEffectivePriceRial(product);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-6 lg:px-6">
      <JsonLdScript
        data={buildBreadcrumbJsonLd([
          { name: t.catalog.storefront.breadcrumbHome, url: baseUrl },
          {
            name: product.primaryCategory.name,
            url: `${baseUrl}/category/${encodeURIComponent(product.primaryCategory.slug)}`,
          },
          {
            name: product.name,
            url: `${baseUrl}/product/${encodeURIComponent(product.slug)}`,
          },
        ])}
      />
      <JsonLdScript
        data={buildProductJsonLd({
          name: product.name,
          description: product.shortDescription,
          url: `${baseUrl}/product/${encodeURIComponent(product.slug)}`,
          sku: product.sku,
          gtin: product.gtin,
          brandName: product.brand?.name,
          priceRial: effectivePriceRial,
          inStock: product.stockQuantity > 0 || product.variants.some((v) => v.stockQuantity > 0),
          ratingAvg: product.ratingAvg,
          ratingCount: product.ratingCount,
        })}
      />
      <nav
        aria-label="مسیر راهنما"
        className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"
      >
        <Link href="/" className="hover:text-primary">
          {t.catalog.storefront.breadcrumbHome}
        </Link>
        <ChevronLeft className="size-3.5" aria-hidden="true" />
        <Link
          href={`/category/${encodeURIComponent(product.primaryCategory.slug)}`}
          className="hover:text-primary"
        >
          {product.primaryCategory.name}
        </Link>
        <ChevronLeft className="size-3.5" aria-hidden="true" />
        <span className="font-semibold text-foreground">{product.name}</span>
      </nav>

      <ProductDetailClient
        product={{
          id: product.id,
          name: product.name,
          sku: product.sku,
          brandName: product.brand?.name ?? null,
          categoryName: product.primaryCategory.name,
          categorySlug: product.primaryCategory.slug,
          shortDescription: product.shortDescription,
          descriptionHtml: product.descriptionHtml,
          basePriceRial: product.basePriceRial.toString(),
          salePriceRial: product.salePriceRial?.toString() ?? null,
          stockQuantity: product.stockQuantity,
          lowStockThreshold: product.lowStockThreshold,
          expiresAtIso: product.expiresAt?.toISOString() ?? null,
          ratingAvg: product.ratingAvg,
          ratingCount: product.ratingCount,
          images: product.images,
          variants: product.variants.map((v) => ({
            id: v.id,
            sku: v.sku,
            title: v.title,
            priceRial: v.priceRial.toString(),
            salePriceRial: v.salePriceRial?.toString() ?? null,
            stockQuantity: v.stockQuantity,
            lowStockThreshold: v.lowStockThreshold,
            expiresAtIso: v.expiresAt?.toISOString() ?? null,
          })),
          specs: product.specifications.map((s) => ({
            name: s.attribute.name,
            value: s.attributeValue?.value ?? s.customText ?? "",
          })),
          reviews:
            product.reviews.length > 0
              ? product.reviews.map((r) => ({
                  id: r.id,
                  authorName: r.user.fullName?.trim() || "کاربر کوکام",
                  isVerifiedPurchase: r.isVerifiedPurchase,
                  rating: r.rating,
                  title: r.title ?? "دیدگاه خریدار",
                  comment: r.comment,
                  pros: r.pros,
                  cons: r.cons,
                  createdAtIso: r.createdAt.toISOString(),
                  adminReply: r.adminReply,
                  repliedAtIso: r.repliedAt?.toISOString() ?? null,
                }))
              : getSampleReviewsForProduct({
                  id: product.id,
                  name: product.name,
                  categorySlug: product.primaryCategory.slug,
                }),
          questions:
            product.questions.length > 0
              ? product.questions.map((q) => ({
                  id: q.id,
                  authorName: q.user.fullName?.trim() || "کاربر کوکام",
                  question: q.question,
                  answer: q.answer,
                  createdAtIso: q.createdAt.toISOString(),
                  answeredAtIso: q.answeredAt?.toISOString() ?? null,
                }))
              : getSampleQuestionsForProduct({
                  id: product.id,
                  categorySlug: product.primaryCategory.slug,
                }),
        }}
      />

      {relatedProducts.length > 0 ? (
        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-extrabold text-foreground">
            {t.catalog.storefront.relatedProductsTitle}
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {relatedProducts.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
