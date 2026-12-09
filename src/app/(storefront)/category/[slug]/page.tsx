import * as React from "react";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { ProductCard } from "@/components/storefront/product-card";
import { Badge } from "@/components/ui/badge";
import { getDictionary } from "@/i18n";
import { DEFAULT_MASTER_CATEGORIES } from "@/lib/catalog/default-categories";
import { REAL_SAMPLE_PRODUCTS } from "@/lib/catalog/sample-products";
import { createPersianSlug, safeDecodeSlug, toPersianDigits } from "@/lib/persian";
import { prisma } from "@/server/db/prisma";

export const revalidate = 60;

const t = getDictionary();

export default async function CategoryPage(props: {
  params: Promise<{ slug: string }>;
}): Promise<React.JSX.Element> {
  const { slug: rawSlug } = await props.params;
  const decodedSlug = safeDecodeSlug(rawSlug);

  // بررسی ریدایرکت ۳۰۱ خودکار در صورت تغییر اسلاگ قبلی دسته
  const redirectRow = await prisma.seoRedirect
    .findUnique({
      where: { sourcePath: `/category/${decodedSlug}` },
    })
    .catch(() => null);
  if (redirectRow?.isActive) {
    permanentRedirect(redirectRow.destinationPath);
  }

  const category = await prisma.category
    .findUnique({
      where: { slug: decodedSlug },
      include: {
        children: {
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
        },
      },
    })
    .catch(() => null);

  if (!category) {
    const masterMatch = DEFAULT_MASTER_CATEGORIES.find(
      (m) =>
        m.slug === decodedSlug ||
        m.children.some(
          (g) =>
            createPersianSlug(g.name) === decodedSlug ||
            g.children.some((leaf) => createPersianSlug(leaf) === decodedSlug),
        ),
    );
    if (!masterMatch) {
      notFound();
    }

    const matchedProducts = REAL_SAMPLE_PRODUCTS.filter(
      (p) =>
        p.categorySlug === decodedSlug ||
        p.categorySlug === masterMatch.slug ||
        createPersianSlug(p.leafCategoryName) === decodedSlug,
    );

    const subCategories = masterMatch.children.map((g) => ({
      id: createPersianSlug(g.name),
      name: g.name,
      slug: createPersianSlug(g.name),
    }));

    return (
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 lg:px-6">
        <nav aria-label="مسیر راهنما" className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Link href="/" className="hover:text-primary">
            {t.catalog.storefront.breadcrumbHome}
          </Link>
          <ChevronLeft className="size-3.5" aria-hidden="true" />
          <span className="font-semibold text-foreground">{masterMatch.name}</span>
        </nav>

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-foreground sm:text-3xl">
              {masterMatch.name}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {masterMatch.seoDescription}
            </p>
          </div>
          <Badge variant="soft" className="tabular-fa px-3 py-1">
            {`${toPersianDigits(matchedProducts.length)} ${t.catalog.storefront.productsCountSuffix}`}
          </Badge>
        </div>

        <div className="flex flex-wrap gap-2">
          {subCategories.map((child) => (
            <Link
              key={child.id}
              href={`/category/${encodeURIComponent(child.slug)}`}
              className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-4 text-xs font-semibold text-foreground transition-colors hover:border-primary hover:bg-accent hover:text-accent-foreground"
            >
              {child.name}
            </Link>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {matchedProducts.map((item) => (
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
      </div>
    );
  }

  if (!category.isActive) {
    notFound();
  }

  const products = await prisma.product.findMany({
    where: {
      status: "PUBLISHED",
      OR: [
        { primaryCategoryId: category.id },
        { categories: { some: { categoryId: category.id } } },
        { primaryCategory: { materializedPath: { contains: `/${category.id}/` } } },
      ],
    },
    orderBy: [{ salesCount: "desc" }, { createdAt: "desc" }],
    take: 24,
  });

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 lg:px-6">
      <nav aria-label="مسیر راهنما" className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Link href="/" className="hover:text-primary">
          {t.catalog.storefront.breadcrumbHome}
        </Link>
        <ChevronLeft className="size-3.5" aria-hidden="true" />
        <span className="font-semibold text-foreground">{category.name}</span>
      </nav>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground sm:text-3xl">
            {category.name}
          </h1>
          {category.description ? (
            <p className="mt-1 text-sm text-muted-foreground">
              {category.description}
            </p>
          ) : null}
        </div>
        <Badge variant="soft" className="tabular-fa px-3 py-1">
          {`${toPersianDigits(products.length)} ${t.catalog.storefront.productsCountSuffix}`}
        </Badge>
      </div>

      {category.children.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {category.children.map((child) => (
            <Link
              key={child.id}
              href={`/category/${encodeURIComponent(child.slug)}`}
              className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-4 text-xs font-semibold text-foreground transition-colors hover:border-primary hover:bg-accent hover:text-accent-foreground"
            >
              {child.name}
            </Link>
          ))}
        </div>
      ) : null}

      {products.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          {t.catalog.storefront.emptyCategory}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
