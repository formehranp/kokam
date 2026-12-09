import * as React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ProductsFilterControls } from "@/components/storefront/filter-bottom-sheet";
import { ProductCard } from "@/components/storefront/product-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getDictionary } from "@/i18n";
import { DEFAULT_MASTER_CATEGORIES } from "@/lib/catalog/default-categories";
import { REAL_SAMPLE_PRODUCTS } from "@/lib/catalog/sample-products";
import { tomanToRial } from "@/lib/money";
import { normalizePersianText, safeDecodeSlug, toEnglishDigits, toPersianDigits } from "@/lib/persian";
import { getSearchProvider } from "@/server/adapters/search/postgres-search.provider";
import type { ProductSortOption } from "@/server/adapters/search/types";
import { prisma } from "@/server/db/prisma";

export const dynamic = "force-dynamic";

const t = getDictionary();

export async function generateMetadata(props: {
  searchParams: Promise<Record<string, string | undefined>>;
}): Promise<Metadata> {
  const sp = await props.searchParams;
  const hasFilterParams = Boolean(
    sp["q"] || sp["minPrice"] || sp["maxPrice"] || sp["inStock"] || sp["sort"],
  );

  return {
    title: t.checkout.productsPage.title,
    robots: hasFilterParams ? { index: false, follow: true } : { index: true, follow: true },
  };
}

export default async function ProductsPage(props: {
  searchParams: Promise<Record<string, string | undefined>>;
}): Promise<React.JSX.Element> {
  const sp = await props.searchParams;
  const q = sp["q"] ?? "";
  const category = sp["category"] ? safeDecodeSlug(sp["category"]) : "";
  const brand = sp["brand"] ? safeDecodeSlug(sp["brand"]) : "";
  const minPriceStr = sp["minPrice"] ? toEnglishDigits(sp["minPrice"]) : "";
  const maxPriceStr = sp["maxPrice"] ? toEnglishDigits(sp["maxPrice"]) : "";
  const inStock = sp["inStock"] === "1";
  const onSale = sp["filter"] === "sale";
  const sort = (sp["sort"] as ProductSortOption | undefined) ?? "newest";
  const page = Math.max(1, Number.parseInt(sp["page"] ?? "1", 10) || 1);

  const searchProvider = getSearchProvider();

  let searchResult = {
    items: [] as Awaited<ReturnType<typeof searchProvider.searchProducts>>["items"],
    total: 0,
    page,
    pageSize: 16,
    totalPages: 0,
  };
  let categories: Array<{ name: string; slug: string }> = [];
  let brands: Array<{ name: string; slug: string }> = [];

  try {
    const [res, catRows, brandRows] = await Promise.all([
      searchProvider.searchProducts({
        query: q || undefined,
        categorySlug: category || undefined,
        brandSlug: brand || undefined,
        minPriceRial: /^\d+$/.test(minPriceStr)
          ? tomanToRial(BigInt(minPriceStr))
          : undefined,
        maxPriceRial: /^\d+$/.test(maxPriceStr)
          ? tomanToRial(BigInt(maxPriceStr))
          : undefined,
        inStockOnly: inStock,
        onSaleOnly: onSale,
        sort,
        page,
        pageSize: 16,
      }),
      prisma.category.findMany({
        where: { isActive: true, level: { lte: 1 } },
        orderBy: [{ level: "asc" }, { sortOrder: "asc" }],
        select: { name: true, slug: true },
      }),
      prisma.brand.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        select: { name: true, slug: true },
      }),
    ]);
    searchResult = res;
    categories = catRows;
    brands = brandRows;
  } catch {
    // محافظت در برابر عدم دسترسی دیتابیس: نمایش و فیلتر ۲۰ محصول واقعی
  }

  if (searchResult.items.length === 0 && categories.length === 0) {
    const normalizedQuery = q ? normalizePersianText(q) : "";
    const filtered = REAL_SAMPLE_PRODUCTS.filter((p) => {
      if (normalizedQuery) {
        const haystack = normalizePersianText(`${p.name} ${p.brandName} ${p.categoryName}`);
        if (!haystack.includes(normalizedQuery)) return false;
      }
      if (category && p.categorySlug !== category) return false;
      if (inStock && p.stockQuantity <= 0) return false;
      if (onSale && !p.salePriceRial) return false;
      return true;
    });

    const pageSize = 16;
    const startIdx = (page - 1) * pageSize;
    const paged = filtered.slice(startIdx, startIdx + pageSize);

    searchResult = {
      items: paged.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        basePriceRial: p.basePriceRial,
        salePriceRial: p.salePriceRial,
        ratingAvg: p.ratingAvg,
        ratingCount: p.ratingCount,
        expiresAt: p.expiresAt,
        stockQuantity: p.stockQuantity,
        categoryName: p.categoryName,
        brandName: p.brandName,
        imageUrl: p.imageUrl,
      })),
      total: filtered.length,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(filtered.length / pageSize)),
    };

    categories = DEFAULT_MASTER_CATEGORIES.map((c) => ({
      name: c.name,
      slug: c.slug,
    }));

    const brandSet = new Set<string>();
    for (const p of REAL_SAMPLE_PRODUCTS) {
      if (!brandSet.has(p.brandName)) {
        brandSet.add(p.brandName);
        brands.push({ name: p.brandName, slug: p.brandName });
      }
    }
  }

  function buildPageHref(targetPage: number): string {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) {
      if (v && k !== "page") params.set(k, v);
    }
    if (targetPage > 1) params.set("page", String(targetPage));
    const qs = params.toString();
    return qs ? `/products?${qs}` : "/products";
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 lg:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground">
            {t.checkout.productsPage.title}
          </h1>
          {q ? (
            <p className="mt-1 text-xs text-muted-foreground">
              {`نتایج جستجو برای: «${q}»`}
            </p>
          ) : null}
        </div>
        <Badge variant="soft" className="tabular-fa px-3 py-1">
          {`${toPersianDigits(searchResult.total)} ${t.catalog.storefront.productsCountSuffix}`}
        </Badge>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-3">
          <ProductsFilterControls
            categories={categories}
            brands={brands}
            current={{
              q,
              category,
              brand,
              minPriceToman: minPriceStr,
              maxPriceToman: maxPriceStr,
              inStock,
              onSale,
              sort,
            }}
          />
        </div>

        <div className="flex flex-col gap-6 lg:col-span-9">
          {searchResult.items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
              {t.checkout.productsPage.noResults}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
              {searchResult.items.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          )}

          {/* صفحه‌بندی سئوپسند با لینک واقعی + دکمه مشاهده بیشتر */}
          {searchResult.totalPages > 1 ? (
            <nav
              aria-label="صفحه‌بندی محصولات"
              className="flex flex-wrap items-center justify-center gap-2 pt-2"
            >
              {page > 1 ? (
                <Button asChild variant="outline" size="sm">
                  <Link href={buildPageHref(page - 1)}>
                    {t.checkout.productsPage.prevPage}
                  </Link>
                </Button>
              ) : null}

              <span className="tabular-fa px-3 text-xs font-semibold text-muted-foreground">
                {`صفحه ${toPersianDigits(page)} از ${toPersianDigits(searchResult.totalPages)}`}
              </span>

              {page < searchResult.totalPages ? (
                <Button asChild variant="default" size="sm">
                  <Link href={buildPageHref(page + 1)}>
                    {t.checkout.productsPage.nextPage}
                  </Link>
                </Button>
              ) : null}
            </nav>
          ) : null}
        </div>
      </div>
    </div>
  );
}
