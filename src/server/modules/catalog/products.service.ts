import { z } from "zod";
import {
  createPersianSlug,
  normalizePersianText,
  toEnglishDigits,
} from "@/lib/persian";
import { sanitizeRichHtml } from "@/lib/security/sanitize";
import { prisma } from "@/server/db/prisma";
import { prismaAuditLogWriter } from "@/server/modules/audit/audit.service";
import type { AuthenticatedActor } from "@/server/modules/rbac/policy";
import { revalidateCatalogProduct } from "./revalidation";

const nonNegativeRialSchema = z
  .union([z.bigint(), z.number().int().nonnegative(), z.string()])
  .transform((val) => {
    if (typeof val === "bigint") return val;
    if (typeof val === "number") return BigInt(Math.trunc(val));
    const clean = toEnglishDigits(val).replace(/[,٬\s]/g, "");
    if (!/^\d+$/.test(clean)) {
      throw new Error("مبلغ ریالی نامعتبر است");
    }
    return BigInt(clean);
  })
  .refine((v) => v >= 0n, "مبلغ نمی‌تواند منفی باشد");

const optionalDateSchema = z
  .string()
  .datetime({ offset: true })
  .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
  .nullable()
  .optional()
  .transform((val) => (val ? new Date(val) : null));

export const productVariantInputSchema = z.object({
  sku: z.string().min(2).max(100),
  title: z.string().min(1).max(200),
  priceRial: nonNegativeRialSchema,
  salePriceRial: nonNegativeRialSchema.nullable().optional(),
  saleStartsAt: optionalDateSchema,
  saleEndsAt: optionalDateSchema,
  stockQuantity: z.number().int().min(0).default(0),
  lowStockThreshold: z.number().int().min(0).default(3),
  weightGrams: z.number().int().min(0).nullable().optional(),
  expiresAt: optionalDateSchema,
  isActive: z.boolean().default(true),
  options: z
    .array(
      z.object({
        attributeId: z.string().min(1),
        attributeValueId: z.string().min(1),
      }),
    )
    .default([]),
});

export const productInputSchema = z
  .object({
    type: z.enum(["SIMPLE", "VARIABLE"]).default("SIMPLE"),
    status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).default("DRAFT"),
    name: z.string().min(2).max(250),
    slug: z.string().min(2).max(280).optional(),
    sku: z.string().max(100).nullable().optional(),
    gtin: z.string().max(50).nullable().optional(),
    brandId: z.string().nullable().optional(),
    primaryCategoryId: z.string().min(1),
    extraCategoryIds: z.array(z.string().min(1)).default([]),
    shortDescription: z.string().max(600).nullable().optional(),
    descriptionHtml: z.string().max(50_000).nullable().optional(),
    basePriceRial: nonNegativeRialSchema,
    salePriceRial: nonNegativeRialSchema.nullable().optional(),
    saleStartsAt: optionalDateSchema,
    saleEndsAt: optionalDateSchema,
    trackInventory: z.boolean().default(true),
    stockQuantity: z.number().int().min(0).default(0),
    lowStockThreshold: z.number().int().min(0).default(5),
    weightGrams: z.number().int().min(0).default(0),
    lengthCm: z.number().nonnegative().nullable().optional(),
    widthCm: z.number().nonnegative().nullable().optional(),
    heightCm: z.number().nonnegative().nullable().optional(),
    expiresAt: optionalDateSchema,
    isFeatured: z.boolean().default(false),
    seoTitle: z.string().max(200).nullable().optional(),
    seoDescription: z.string().max(350).nullable().optional(),
    isNoIndex: z.boolean().default(false),
    images: z
      .array(
        z.object({
          url: z.string().min(1),
          alt: z.string().min(1).max(250),
          isPrimary: z.boolean().default(false),
        }),
      )
      .default([]),
    variants: z.array(productVariantInputSchema).default([]),
  })
  .refine(
    (data) =>
      data.salePriceRial === null ||
      data.salePriceRial === undefined ||
      data.salePriceRial < data.basePriceRial,
    {
      message: "قیمت حراج باید کمتر از قیمت پایه باشد.",
      path: ["salePriceRial"],
    },
  );

export const quickEditProductSchema = z.object({
  basePriceRial: nonNegativeRialSchema.optional(),
  salePriceRial: nonNegativeRialSchema.nullable().optional(),
  stockQuantity: z.number().int().min(0).optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
  isFeatured: z.boolean().optional(),
});

export const bulkProductsActionSchema = z.object({
  productIds: z.array(z.string().min(1)).min(1).max(200),
  action: z.enum(["PUBLISH", "DRAFT", "ARCHIVE"]),
});

/**
 * بررسی فعال بودن حراج زمان‌دار محصول در لحظه فعلی (UTC).
 */
export function isSaleCurrentlyActive(
  basePriceRial: bigint,
  salePriceRial: bigint | null | undefined,
  saleStartsAt: Date | null | undefined,
  saleEndsAt: Date | null | undefined,
  now: Date = new Date(),
): boolean {
  if (
    salePriceRial === null ||
    salePriceRial === undefined ||
    salePriceRial >= basePriceRial
  ) {
    return false;
  }
  if (saleStartsAt && now < saleStartsAt) return false;
  if (saleEndsAt && now > saleEndsAt) return false;
  return true;
}

export function getEffectivePriceRial(product: {
  basePriceRial: bigint;
  salePriceRial: bigint | null;
  saleStartsAt: Date | null;
  saleEndsAt: Date | null;
}): bigint {
  return isSaleCurrentlyActive(
    product.basePriceRial,
    product.salePriceRial,
    product.saleStartsAt,
    product.saleEndsAt,
  ) && product.salePriceRial !== null
    ? product.salePriceRial
    : product.basePriceRial;
}

export async function createProduct(
  input: z.infer<typeof productInputSchema>,
  actor: AuthenticatedActor,
  meta?: { ipAddress?: string; userAgent?: string },
) {
  const name = normalizePersianText(input.name);
  const slug = createPersianSlug(input.slug ?? name);
  if (!slug) {
    throw new Error("اسلاگ فارسی معتبر قابل تولید نیست.");
  }

  const sanitizedDescription = input.descriptionHtml
    ? sanitizeRichHtml(input.descriptionHtml)
    : null;

  const categoryIds = Array.from(
    new Set([input.primaryCategoryId, ...input.extraCategoryIds]),
  );

  const created = await prisma.product.create({
    data: {
      type: input.type,
      status: input.status,
      name,
      normalizedName: name,
      slug,
      sku: input.sku?.trim() || null,
      gtin: input.gtin?.trim() || null,
      brandId: input.brandId ?? null,
      primaryCategoryId: input.primaryCategoryId,
      shortDescription: input.shortDescription ?? null,
      descriptionHtml: sanitizedDescription,
      basePriceRial: input.basePriceRial,
      salePriceRial: input.salePriceRial ?? null,
      saleStartsAt: input.saleStartsAt ?? null,
      saleEndsAt: input.saleEndsAt ?? null,
      trackInventory: input.trackInventory,
      stockQuantity: input.stockQuantity,
      lowStockThreshold: input.lowStockThreshold,
      weightGrams: input.weightGrams,
      lengthCm: input.lengthCm ?? null,
      widthCm: input.widthCm ?? null,
      heightCm: input.heightCm ?? null,
      expiresAt: input.expiresAt ?? null,
      isFeatured: input.isFeatured,
      seoTitle: input.seoTitle ?? null,
      seoDescription: input.seoDescription ?? null,
      isNoIndex: input.isNoIndex,
      publishedAt: input.status === "PUBLISHED" ? new Date() : null,
      categories: {
        create: categoryIds.map((categoryId) => ({ categoryId })),
      },
      images: {
        create: input.images.map((img, idx) => ({
          url: img.url,
          alt: normalizePersianText(img.alt),
          isPrimary: idx === 0 ? true : img.isPrimary,
          sortOrder: idx,
        })),
      },
      variants:
        input.type === "VARIABLE" && input.variants.length > 0
          ? {
              create: input.variants.map((variant, idx) => ({
                sku: variant.sku.trim(),
                title: normalizePersianText(variant.title),
                priceRial: variant.priceRial,
                salePriceRial: variant.salePriceRial ?? null,
                saleStartsAt: variant.saleStartsAt ?? null,
                saleEndsAt: variant.saleEndsAt ?? null,
                stockQuantity: variant.stockQuantity,
                lowStockThreshold: variant.lowStockThreshold,
                weightGrams: variant.weightGrams ?? null,
                expiresAt: variant.expiresAt ?? null,
                isActive: variant.isActive,
                sortOrder: idx,
                options: {
                  create: variant.options.map((opt) => ({
                    attributeId: opt.attributeId,
                    attributeValueId: opt.attributeValueId,
                  })),
                },
              })),
            }
          : undefined,
    },
    include: {
      variants: true,
      images: true,
    },
  });

  await prismaAuditLogWriter.record({
    actorId: actor.id,
    actorRole: actor.role,
    action: "product.created",
    entityType: "Product",
    entityId: created.id,
    after: {
      name: created.name,
      slug: created.slug,
      basePriceRial: created.basePriceRial,
      type: created.type,
    },
    ipAddress: meta?.ipAddress,
    userAgent: meta?.userAgent,
  });

  revalidateCatalogProduct(created.slug);
  return created;
}

export async function quickUpdateProduct(
  id: string,
  patch: z.infer<typeof quickEditProductSchema>,
  actor: AuthenticatedActor,
) {
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) {
    throw new Error("محصول موردنظر یافت نشد.");
  }

  const nextBasePrice = patch.basePriceRial ?? existing.basePriceRial;
  if (
    patch.salePriceRial !== undefined &&
    patch.salePriceRial !== null &&
    patch.salePriceRial >= nextBasePrice
  ) {
    throw new Error("قیمت حراج باید کمتر از قیمت پایه باشد.");
  }

  const updated = await prisma.product.update({
    where: { id },
    data: {
      basePriceRial: nextBasePrice,
      salePriceRial:
        patch.salePriceRial !== undefined
          ? patch.salePriceRial
          : existing.salePriceRial,
      stockQuantity: patch.stockQuantity ?? existing.stockQuantity,
      status: patch.status ?? existing.status,
      isFeatured: patch.isFeatured ?? existing.isFeatured,
      publishedAt:
        patch.status === "PUBLISHED" && !existing.publishedAt
          ? new Date()
          : existing.publishedAt,
    },
  });

  await prismaAuditLogWriter.record({
    actorId: actor.id,
    actorRole: actor.role,
    action: "product.quick_updated",
    entityType: "Product",
    entityId: updated.id,
    before: {
      basePriceRial: existing.basePriceRial,
      stockQuantity: existing.stockQuantity,
      status: existing.status,
    },
    after: {
      basePriceRial: updated.basePriceRial,
      stockQuantity: updated.stockQuantity,
      status: updated.status,
    },
  });

  revalidateCatalogProduct(updated.slug);
  return updated;
}

export async function bulkUpdateProductsStatus(
  input: z.infer<typeof bulkProductsActionSchema>,
  actor: AuthenticatedActor,
): Promise<number> {
  const statusMap = {
    PUBLISH: "PUBLISHED",
    DRAFT: "DRAFT",
    ARCHIVE: "ARCHIVED",
  } as const;

  const nextStatus = statusMap[input.action];
  const res = await prisma.product.updateMany({
    where: { id: { in: input.productIds } },
    data: {
      status: nextStatus,
      ...(nextStatus === "PUBLISHED" ? { publishedAt: new Date() } : {}),
    },
  });

  await prismaAuditLogWriter.record({
    actorId: actor.id,
    actorRole: actor.role,
    action: "product.bulk_status_changed",
    entityType: "Product",
    after: { count: res.count, status: nextStatus },
  });

  revalidateCatalogProduct();
  return res.count;
}
