import type { Prisma } from "@/generated/prisma/client";
import { normalizePersianText, toEnglishDigits } from "@/lib/persian";
import { prisma } from "@/server/db/prisma";
import { getEffectivePriceRial } from "@/server/modules/catalog/products.service";
import type {
  ProductSearchFilter,
  ProductSearchResult,
  ProductSortOption,
  SearchProvider,
  SearchSuggestion,
} from "./types";

/**
 * استخراج توکن‌های نرمال‌شده فارسی برای جستجوی چندکلمه‌ای دقیق (AND across tokens).
 */
export function tokenizePersianSearchQuery(rawQuery: string): string[] {
  const normalized = normalizePersianText(toEnglishDigits(rawQuery));
  if (!normalized) return [];
  return normalized
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 1)
    .slice(0, 8);
}

function buildOrderBy(
  sort: ProductSortOption = "newest",
): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case "bestselling":
      return [{ salesCount: "desc" }, { createdAt: "desc" }];
    case "price_asc":
      return [{ basePriceRial: "asc" }, { createdAt: "desc" }];
    case "price_desc":
      return [{ basePriceRial: "desc" }, { createdAt: "desc" }];
    case "top_rated":
      return [{ ratingAvg: "desc" }, { ratingCount: "desc" }];
    case "newest":
    default:
      return [{ createdAt: "desc" }];
  }
}

export class PostgresSearchProvider implements SearchProvider {
  readonly driverName = "POSTGRES_FTS" as const;

  async searchProducts(filter: ProductSearchFilter): Promise<ProductSearchResult> {
    const page = Math.max(1, filter.page ?? 1);
    const pageSize = Math.min(48, Math.max(4, filter.pageSize ?? 16));
    const tokens = filter.query ? tokenizePersianSearchQuery(filter.query) : [];

    const andConditions: Prisma.ProductWhereInput[] = [{ status: "PUBLISHED" }];

    for (const token of tokens) {
      andConditions.push({
        OR: [
          { normalizedName: { contains: token, mode: "insensitive" } },
          { sku: { contains: token, mode: "insensitive" } },
          { shortDescription: { contains: token, mode: "insensitive" } },
          { brand: { name: { contains: token, mode: "insensitive" } } },
        ],
      });
    }

    if (filter.categorySlug) {
      const cat = await prisma.category.findUnique({
        where: { slug: filter.categorySlug },
        select: { id: true },
      });
      if (cat) {
        andConditions.push({
          OR: [
            { primaryCategoryId: cat.id },
            { categories: { some: { categoryId: cat.id } } },
            { primaryCategory: { materializedPath: { contains: `/${cat.id}/` } } },
          ],
        });
      } else {
        return { items: [], total: 0, page, pageSize, totalPages: 0 };
      }
    }

    if (filter.brandSlug) {
      andConditions.push({ brand: { slug: filter.brandSlug } });
    }

    if (filter.minPriceRial !== undefined) {
      andConditions.push({ basePriceRial: { gte: filter.minPriceRial } });
    }

    if (filter.maxPriceRial !== undefined) {
      andConditions.push({ basePriceRial: { lte: filter.maxPriceRial } });
    }

    if (filter.inStockOnly) {
      andConditions.push({
        OR: [
          { type: "SIMPLE", stockQuantity: { gt: 0 } },
          {
            type: "VARIABLE",
            variants: { some: { isActive: true, stockQuantity: { gt: 0 } } },
          },
        ],
      });
    }

    if (filter.onSaleOnly) {
      const now = new Date();
      andConditions.push({
        salePriceRial: { not: null },
        OR: [{ saleStartsAt: null }, { saleStartsAt: { lte: now } }],
        AND: [{ OR: [{ saleEndsAt: null }, { saleEndsAt: { gte: now } }] }],
      });
    }

    if (filter.minRating && filter.minRating > 0) {
      andConditions.push({ ratingAvg: { gte: filter.minRating } });
    }

    if (filter.attributeValueIds && filter.attributeValueIds.length > 0) {
      andConditions.push({
        OR: [
          {
            specifications: {
              some: { attributeValueId: { in: filter.attributeValueIds } },
            },
          },
          {
            variants: {
              some: {
                isActive: true,
                options: {
                  some: { attributeValueId: { in: filter.attributeValueIds } },
                },
              },
            },
          },
        ],
      });
    }

    const where: Prisma.ProductWhereInput = { AND: andConditions };

    const [total, rows] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        orderBy: buildOrderBy(filter.sort),
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          primaryCategory: { select: { name: true } },
          brand: { select: { name: true } },
        },
      }),
    ]);

    return {
      items: rows.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        basePriceRial: p.basePriceRial,
        salePriceRial: p.salePriceRial,
        ratingAvg: p.ratingAvg,
        ratingCount: p.ratingCount,
        expiresAt: p.expiresAt,
        stockQuantity: p.stockQuantity,
        categoryName: p.primaryCategory.name,
        brandName: p.brand?.name ?? null,
      })),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async suggestProducts(
    rawQuery: string,
    limit: number = 6,
  ): Promise<SearchSuggestion[]> {
    const tokens = tokenizePersianSearchQuery(rawQuery);
    if (tokens.length === 0) return [];

    const rows = await prisma.product.findMany({
      where: {
        status: "PUBLISHED",
        AND: tokens.map((token) => ({
          OR: [
            { normalizedName: { contains: token, mode: "insensitive" } },
            { sku: { contains: token, mode: "insensitive" } },
          ],
        })),
      },
      orderBy: [{ salesCount: "desc" }, { viewCount: "desc" }],
      take: Math.min(12, Math.max(1, limit)),
      include: {
        primaryCategory: { select: { name: true } },
      },
    });

    return rows.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      categoryName: p.primaryCategory.name,
      effectivePriceRial: getEffectivePriceRial(p),
    }));
  }
}

export function getSearchProvider(): SearchProvider {
  return new PostgresSearchProvider();
}
