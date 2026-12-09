import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { createPersianSlug, normalizePersianText } from "../src/lib/persian";
import { DEFAULT_MASTER_CATEGORIES } from "../src/lib/catalog/default-categories";
import { REAL_SAMPLE_PRODUCTS } from "../src/lib/catalog/sample-products";
import {
  getSampleQuestionsForProduct,
  getSampleReviewsForProduct,
} from "../src/lib/catalog/sample-reviews";

const connectionString =
  process.env["DATABASE_URL"] ??
  "postgresql://kokam:kokam_secret@localhost:5432/kokam_db?schema=public";

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const MASTER_CATEGORY_TREE = DEFAULT_MASTER_CATEGORIES;

async function seed(): Promise<void> {
  const categorySlugToId = new Map<string, string>();

  for (let rootIdx = 0; rootIdx < MASTER_CATEGORY_TREE.length; rootIdx += 1) {
    const root = MASTER_CATEGORY_TREE[rootIdx];
    if (!root) continue;
    const rootName = normalizePersianText(root.name);
    const rootSlug = root.slug;

    const rootRecord = await prisma.category.upsert({
      where: { slug: rootSlug },
      update: {
        name: rootName,
        iconName: root.iconName,
        seoDescription: root.seoDescription,
        level: 0,
        materializedPath: "/",
        sortOrder: rootIdx,
        isActive: true,
      },
      create: {
        name: rootName,
        slug: rootSlug,
        iconName: root.iconName,
        seoDescription: root.seoDescription,
        level: 0,
        materializedPath: "/",
        sortOrder: rootIdx,
        isActive: true,
      },
    });
    categorySlugToId.set(rootSlug, rootRecord.id);

    for (let l1Idx = 0; l1Idx < root.children.length; l1Idx += 1) {
      const l1 = root.children[l1Idx];
      if (!l1) continue;
      const l1Name = normalizePersianText(l1.name);
      const l1Slug = createPersianSlug(l1Name);

      const l1Record = await prisma.category.upsert({
        where: { slug: l1Slug },
        update: {
          name: l1Name,
          parentId: rootRecord.id,
          level: 1,
          materializedPath: `/${rootRecord.id}/`,
          sortOrder: l1Idx,
          isActive: true,
        },
        create: {
          name: l1Name,
          slug: l1Slug,
          parentId: rootRecord.id,
          level: 1,
          materializedPath: `/${rootRecord.id}/`,
          sortOrder: l1Idx,
          isActive: true,
        },
      });
      categorySlugToId.set(l1Slug, l1Record.id);

      for (let l2Idx = 0; l2Idx < l1.children.length; l2Idx += 1) {
        const l2Raw = l1.children[l2Idx];
        if (!l2Raw) continue;
        const l2Name = normalizePersianText(l2Raw);
        const l2Slug = createPersianSlug(l2Name);

        const l2Record = await prisma.category.upsert({
          where: { slug: l2Slug },
          update: {
            name: l2Name,
            parentId: l1Record.id,
            level: 2,
            materializedPath: `/${rootRecord.id}/${l1Record.id}/`,
            sortOrder: l2Idx,
            isActive: true,
          },
          create: {
            name: l2Name,
            slug: l2Slug,
            parentId: l1Record.id,
            level: 2,
            materializedPath: `/${rootRecord.id}/${l1Record.id}/`,
            sortOrder: l2Idx,
            isActive: true,
          },
        });
        categorySlugToId.set(l2Slug, l2Record.id);
      }
    }
  }

  // برندها، ویژگی‌ها و ۲۰ محصول واقعی
  const brandSlugToId = new Map<string, string>();
  const attrSlugToId = new Map<string, string>();

  for (const item of REAL_SAMPLE_PRODUCTS) {
    const brandName = normalizePersianText(item.brandName);
    const brandSlug = createPersianSlug(brandName);
    let brandId = brandSlugToId.get(brandSlug);
    if (!brandId) {
      const brandRecord = await prisma.brand.upsert({
        where: { slug: brandSlug },
        update: { name: brandName, isActive: true },
        create: { name: brandName, slug: brandSlug, isActive: true },
      });
      brandId = brandRecord.id;
      brandSlugToId.set(brandSlug, brandId);
    }

    const leafCatId =
      categorySlugToId.get(createPersianSlug(item.leafCategoryName)) ??
      categorySlugToId.get(item.categorySlug);
    if (!leafCatId) continue;

    const prodRecord = await prisma.product.upsert({
      where: { slug: item.slug },
      update: {
        name: item.name,
        normalizedName: normalizePersianText(item.name),
        shortDescription: item.shortDescription,
        descriptionHtml: item.descriptionHtml,
        basePriceRial: item.basePriceRial,
        salePriceRial: item.salePriceRial,
        stockQuantity: item.stockQuantity,
        weightGrams: item.weightGrams,
        expiresAt: item.expiresAt,
        ratingAvg: item.ratingAvg,
        ratingCount: item.ratingCount,
        salesCount: item.salesCount,
        isFeatured: item.isFeatured,
        brandId,
        primaryCategoryId: leafCatId,
      },
      create: {
        type: item.variants.length > 0 ? "VARIABLE" : "SIMPLE",
        status: "PUBLISHED",
        name: item.name,
        normalizedName: normalizePersianText(item.name),
        slug: item.slug,
        sku: item.sku,
        brandId,
        primaryCategoryId: leafCatId,
        shortDescription: item.shortDescription,
        descriptionHtml: item.descriptionHtml,
        basePriceRial: item.basePriceRial,
        salePriceRial: item.salePriceRial,
        stockQuantity: item.stockQuantity,
        weightGrams: item.weightGrams,
        expiresAt: item.expiresAt,
        ratingAvg: item.ratingAvg,
        ratingCount: item.ratingCount,
        salesCount: item.salesCount,
        isFeatured: item.isFeatured,
        publishedAt: new Date(),
        categories: { create: [{ categoryId: leafCatId }] },
        images: {
          create: [
            {
              url: item.imageUrl,
              alt: item.name,
              isPrimary: true,
              sortOrder: 0,
            },
          ],
        },
        variants:
          item.variants.length > 0
            ? {
                create: item.variants.map((v, vIdx) => ({
                  sku: v.sku,
                  title: v.title,
                  priceRial: v.priceRial,
                  salePriceRial: v.salePriceRial,
                  stockQuantity: v.stockQuantity,
                  weightGrams: v.weightGrams,
                  expiresAt: item.expiresAt,
                  sortOrder: vIdx,
                })),
              }
            : undefined,
      },
    });

    for (let sIdx = 0; sIdx < item.specs.length; sIdx += 1) {
      const spec = item.specs[sIdx];
      if (!spec) continue;
      const attrSlug = createPersianSlug(spec.name);
      let attrId = attrSlugToId.get(attrSlug);
      if (!attrId) {
        const attrRecord = await prisma.attribute.upsert({
          where: { slug: attrSlug },
          update: { name: spec.name },
          create: {
            name: spec.name,
            slug: attrSlug,
            inputType: "TEXT",
            isFilterable: false,
            isVariation: false,
          },
        });
        attrId = attrRecord.id;
        attrSlugToId.set(attrSlug, attrId);
      }

      const existingSpec = await prisma.productAttributeValue.findFirst({
        where: { productId: prodRecord.id, attributeId: attrId },
      });
      if (!existingSpec) {
        await prisma.productAttributeValue.create({
          data: {
            productId: prodRecord.id,
            attributeId: attrId,
            customText: spec.value,
            sortOrder: sIdx,
          },
        });
      }
    }
  }

  // کاربران نمونه برای ثبت دیدگاه‌ها و پاسخ پشتیبانی
  const supportAdmin = await prisma.user.upsert({
    where: { phone: "09120000001" },
    update: { fullName: "پشتیبانی کوکام", role: "SUPPORT_AGENT" },
    create: {
      phone: "09120000001",
      fullName: "پشتیبانی کوکام",
      role: "SUPPORT_AGENT",
    },
  });

  const reviewerProfiles = [
    { phone: "09120000101", fullName: "مهسا رضایی" },
    { phone: "09120000102", fullName: "امیرحسین کریمی" },
    { phone: "09120000103", fullName: "زهرا محمدی" },
  ] as const;
  const reviewerIds: string[] = [];
  for (const profile of reviewerProfiles) {
    const u = await prisma.user.upsert({
      where: { phone: profile.phone },
      update: {},
      create: {
        phone: profile.phone,
        fullName: profile.fullName,
        role: "CUSTOMER",
      },
    });
    reviewerIds.push(u.id);
  }

  let totalSeededReviews = 0;
  for (const item of REAL_SAMPLE_PRODUCTS) {
    const dbProduct = await prisma.product.findUnique({
      where: { slug: item.slug },
      select: { id: true },
    });
    if (!dbProduct) continue;

    const existingReviewsCount = await prisma.review.count({
      where: { productId: dbProduct.id },
    });
    if (existingReviewsCount >= 3) continue;

    const sampleReviews = getSampleReviewsForProduct({
      id: item.id,
      name: item.name,
      categorySlug: item.categorySlug,
    });

    for (let rIdx = 0; rIdx < sampleReviews.length; rIdx += 1) {
      const rev = sampleReviews[rIdx];
      const userId = reviewerIds[rIdx % reviewerIds.length];
      if (!rev || !userId) continue;

      await prisma.review.create({
        data: {
          productId: dbProduct.id,
          userId,
          isVerifiedPurchase: rev.isVerifiedPurchase,
          rating: rev.rating,
          title: rev.title,
          comment: rev.comment,
          pros: rev.pros,
          cons: rev.cons,
          status: "APPROVED",
          adminReply: rev.adminReply,
          repliedById: supportAdmin.id,
          repliedAt: rev.repliedAtIso ? new Date(rev.repliedAtIso) : new Date(),
          createdAt: new Date(rev.createdAtIso),
        },
      });
      totalSeededReviews += 1;
    }

    const existingQaCount = await prisma.productQuestion.count({
      where: { productId: dbProduct.id },
    });
    if (existingQaCount < 2) {
      const sampleQuestions = getSampleQuestionsForProduct({
        id: item.id,
        categorySlug: item.categorySlug,
      });
      for (let qIdx = 0; qIdx < sampleQuestions.length; qIdx += 1) {
        const qa = sampleQuestions[qIdx];
        const userId = reviewerIds[qIdx % reviewerIds.length];
        if (!qa || !userId) continue;

        await prisma.productQuestion.create({
          data: {
            productId: dbProduct.id,
            userId,
            question: qa.question,
            status: "APPROVED",
            answer: qa.answer,
            answeredById: supportAdmin.id,
            answeredAt: qa.answeredAtIso ? new Date(qa.answeredAtIso) : new Date(),
            createdAt: new Date(qa.createdAtIso),
          },
        });
      }
    }
  }

  console.log(
    `✅ Seed اولیه کامل شد: ${categorySlugToId.size} دسته‌بندی (۶ دسته مادر در ۳ سطح)، ${REAL_SAMPLE_PRODUCTS.length} محصول واقعی و ${totalSeededReviews} دیدگاه با پاسخ ثبت شدند.`,
  );
}

seed()
  .catch((err: unknown) => {
    console.error("❌ خطا در اجرای Seed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
