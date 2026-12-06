import * as React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { JsonLdScript } from "@/components/seo/json-ld-script";
import { ProductCard } from "@/components/storefront/product-card";
import { ProductDetailClient } from "@/components/storefront/product-detail-client";
import { getDictionary } from "@/i18n";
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
        specifications: {
          include: {
            attribute: { select: { name: true } },
            attributeValue: { select: { value: true } },
          },
          orderBy: { sortOrder: "asc" },
        },
      },
    })
    .catch(() => null);

  if (!product || product.status !== "PUBLISHED") {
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
          shortDescription: product.shortDescription,
          descriptionHtml: product.descriptionHtml,
          basePriceRial: product.basePriceRial.toString(),
          salePriceRial: product.salePriceRial?.toString() ?? null,
          stockQuantity: product.stockQuantity,
          lowStockThreshold: product.lowStockThreshold,
          expiresAtIso: product.expiresAt?.toISOString() ?? null,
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
