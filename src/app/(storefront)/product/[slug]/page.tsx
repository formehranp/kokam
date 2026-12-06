import * as React from "react";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { ProductCard } from "@/components/storefront/product-card";
import { ProductDetailClient } from "@/components/storefront/product-detail-client";
import { getDictionary } from "@/i18n";
import { safeDecodeSlug } from "@/lib/persian";
import { prisma } from "@/server/db/prisma";

export const revalidate = 60;

const t = getDictionary();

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

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-6 lg:px-6">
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
