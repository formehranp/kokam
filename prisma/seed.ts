import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { createPersianSlug, normalizePersianText } from "../src/lib/persian";

const connectionString =
  process.env["DATABASE_URL"] ??
  "postgresql://kokam:kokam_secret@localhost:5432/kokam_db?schema=public";

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

interface SeedCategoryTree {
  name: string;
  iconName: string;
  seoDescription: string;
  children: Array<{
    name: string;
    children: string[];
  }>;
}

const MASTER_CATEGORY_TREE: readonly SeedCategoryTree[] = [
  {
    name: "خانه و آشپزخانه",
    iconName: "UtensilsCrossed",
    seoDescription: "خرید آنلاین لوازم آشپزخانه، ظروف پخت‌وپز و محصولات نظافت منزل با ضمانت اصالت.",
    children: [
      { name: "لوازم آشپزخانه", children: ["قابلمه و تابه", "ابزار پخت‌وپز"] },
      { name: "ظروف", children: ["سرویس غذاخوری", "ظروف نگهداری غذا"] },
      { name: "نظافت", children: ["شوینده سطوح و ظرفشویی", "لوازم نظافت منزل"] },
    ],
  },
  {
    name: "آرایشی و بهداشتی",
    iconName: "Sparkles",
    seoDescription: "خرید محصولات اصل مراقبت پوست، مراقبت مو و عطر و ادکلن با تاریخ انقضای معتبر.",
    children: [
      { name: "مراقبت پوست", children: ["سرم و آبرسان", "کرم ضدآفتاب"] },
      { name: "مراقبت مو", children: ["شامپو و نرم‌کننده", "ماسک و روغن مو"] },
      { name: "عطر", children: ["عطر و ادکلن زنانه", "عطر و ادکلن مردانه"] },
    ],
  },
  {
    name: "کودک",
    iconName: "Baby",
    seoDescription: "خرید پوشاک کودک، پوشک، لوازم بهداشتی نوزاد و اسباب‌بازی‌های استاندارد و ایمن.",
    children: [
      { name: "پوشاک کودک", children: ["لباس نوزادی", "ست راحتی کودک"] },
      { name: "پوشک و بهداشت", children: ["پوشک کامل کودک", "دستمال مرطوب و شامپو کودک"] },
      { name: "اسباب‌بازی", children: ["اسباب‌بازی فکری و آموزشی", "لگو و ساختنی"] },
    ],
  },
  {
    name: "سوپرمارکت و خوراکی",
    iconName: "ShoppingBasket",
    seoDescription: "خرید روزانه لبنیات تازه، کنسرو، نوشیدنی و خشکبار با تحویل سریع و کنترل تاریخ انقضا.",
    children: [
      { name: "لبنیات", children: ["شیر و ماست تازه", "پنیر و کره"] },
      { name: "کنسرو", children: ["کنسرو تن ماهی", "خوراک آماده"] },
      { name: "نوشیدنی", children: ["چای و دمنوش", "آبمیوه و شربت"] },
      { name: "خشکبار", children: ["آجیل و مغزیجات", "میوه خشک و خرما"] },
    ],
  },
];

async function seed(): Promise<void> {
  const categorySlugToId = new Map<string, string>();

  for (let rootIdx = 0; rootIdx < MASTER_CATEGORY_TREE.length; rootIdx += 1) {
    const root = MASTER_CATEGORY_TREE[rootIdx];
    if (!root) continue;
    const rootName = normalizePersianText(root.name);
    const rootSlug = createPersianSlug(rootName);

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

  // برندها و ویژگی‌های نمونه
  const kokamBrand = await prisma.brand.upsert({
    where: { slug: "کوکام-سلکت" },
    update: { name: "کوکام سلکت", isActive: true },
    create: { name: "کوکام سلکت", slug: "کوکام-سلکت", isActive: true },
  });

  const weightAttr = await prisma.attribute.upsert({
    where: { slug: "وزن" },
    update: { name: "وزن", inputType: "SELECT", isVariation: true },
    create: {
      name: "وزن",
      slug: "وزن",
      inputType: "SELECT",
      isFilterable: true,
      isVariation: true,
    },
  });

  const val500 = await prisma.attributeValue.upsert({
    where: { attributeId_slug: { attributeId: weightAttr.id, slug: "500-گرم" } },
    update: { value: "۵۰۰ گرم" },
    create: { attributeId: weightAttr.id, value: "۵۰۰ گرم", slug: "500-گرم", sortOrder: 0 },
  });

  const val1000 = await prisma.attributeValue.upsert({
    where: { attributeId_slug: { attributeId: weightAttr.id, slug: "1-کیلوگرم" } },
    update: { value: "۱ کیلوگرم" },
    create: { attributeId: weightAttr.id, value: "۱ کیلوگرم", slug: "1-کیلوگرم", sortOrder: 1 },
  });

  const nutsCatId = categorySlugToId.get(createPersianSlug("آجیل و مغزیجات"));
  if (nutsCatId) {
    const prodSlug = createPersianSlug("پک خشکبار چهارمغز دست‌چین ممتاز");
    await prisma.product.upsert({
      where: { slug: prodSlug },
      update: {},
      create: {
        type: "VARIABLE",
        status: "PUBLISHED",
        name: "پک خشکبار چهارمغز دست‌چین ممتاز",
        normalizedName: normalizePersianText("پک خشکبار چهارمغز دست‌چین ممتاز"),
        slug: prodSlug,
        sku: "KKM-NUTS-001",
        brandId: kokamBrand.id,
        primaryCategoryId: nutsCatId,
        shortDescription: "ترکیب تازه پسته اکبری، بادام درختی، فندق و مغز گردو با بسته‌بندی زیپ‌کیپ.",
        descriptionHtml: "<p>خشکبار ممتاز کوکام از باغ‌های منتخب ایران تهیه و پیش از ارسال کنترل کیفیت می‌شود.</p>",
        basePriceRial: 6800000n,
        salePriceRial: 5440000n,
        stockQuantity: 40,
        weightGrams: 500,
        expiresAt: new Date("2027-06-01T00:00:00.000Z"),
        isFeatured: true,
        publishedAt: new Date(),
        categories: { create: [{ categoryId: nutsCatId }] },
        variants: {
          create: [
            {
              sku: "KKM-NUTS-500G",
              title: "بسته ۵۰۰ گرمی",
              priceRial: 6800000n,
              salePriceRial: 5440000n,
              stockQuantity: 25,
              weightGrams: 500,
              expiresAt: new Date("2027-06-01T00:00:00.000Z"),
              sortOrder: 0,
              options: {
                create: [{ attributeId: weightAttr.id, attributeValueId: val500.id }],
              },
            },
            {
              sku: "KKM-NUTS-1KG",
              title: "بسته ۱ کیلوگرمی",
              priceRial: 13200000n,
              salePriceRial: 10560000n,
              stockQuantity: 15,
              weightGrams: 1000,
              expiresAt: new Date("2027-06-01T00:00:00.000Z"),
              sortOrder: 1,
              options: {
                create: [{ attributeId: weightAttr.id, attributeValueId: val1000.id }],
              },
            },
          ],
        },
      },
    });
  }

  console.log(
    `✅ Seed اولیه کامل شد: ${categorySlugToId.size} دسته‌بندی (۴ دسته مادر در ۳ سطح) و محصولات نمونه ثبت شدند.`,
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
