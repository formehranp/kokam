import { NextResponse } from "next/server";
import { createPersianSlug } from "@/lib/persian";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import { prisma } from "@/server/db/prisma";
import {
  parseProductsCsv,
  parseProductsXlsx,
} from "@/server/modules/catalog/products-io.service";
import { revalidateCatalogProduct } from "@/server/modules/catalog/revalidation";
import {
  AuthorizationError,
  requirePermission,
} from "@/server/modules/rbac/permissions";

const MAX_IMPORT_BYTES = 10 * 1024 * 1024;

export async function POST(request: Request): Promise<NextResponse> {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json(
      { ok: false, message: "درخواست نامعتبر است." },
      { status: 403 },
    );
  }

  try {
    await requirePermission("products:write");
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, message: "فایل CSV یا اکسل انتخاب نشده است." },
        { status: 400 },
      );
    }

    if (file.size > MAX_IMPORT_BYTES) {
      return NextResponse.json(
        { ok: false, message: "حجم فایل ورودی نباید بیش از ۱۰ مگابایت باشد." },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const lowerName = file.name.toLowerCase();
    const parsed = lowerName.endsWith(".xlsx")
      ? await parseProductsXlsx(buffer)
      : parseProductsCsv(buffer.toString("utf8"));

    if (parsed.rows.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          message: "هیچ ردیف معتبری برای درون‌ریزی یافت نشد.",
          errors: parsed.errors,
        },
        { status: 400 },
      );
    }

    let importedCount = 0;
    const rowErrors = [...parsed.errors];

    for (const row of parsed.rows) {
      const category = await prisma.category.findUnique({
        where: { slug: row.categorySlug },
        select: { id: true },
      });
      if (!category) {
        rowErrors.push(`SKU ${row.sku}: دسته با اسلاگ «${row.categorySlug}» یافت نشد.`);
        continue;
      }

      const brand = row.brandSlug
        ? await prisma.brand.findUnique({
            where: { slug: row.brandSlug },
            select: { id: true },
          })
        : null;

      await prisma.product.upsert({
        where: { sku: row.sku },
        update: {
          name: row.name,
          normalizedName: row.name,
          primaryCategoryId: category.id,
          brandId: brand?.id ?? null,
          basePriceRial: row.basePriceRial,
          salePriceRial: row.salePriceRial,
          stockQuantity: row.stockQuantity,
          status: row.status,
          weightGrams: row.weightGrams,
        },
        create: {
          type: "SIMPLE",
          sku: row.sku,
          name: row.name,
          normalizedName: row.name,
          slug: `${createPersianSlug(row.name)}-${row.sku.toLowerCase()}`,
          primaryCategoryId: category.id,
          brandId: brand?.id ?? null,
          basePriceRial: row.basePriceRial,
          salePriceRial: row.salePriceRial,
          stockQuantity: row.stockQuantity,
          status: row.status,
          weightGrams: row.weightGrams,
          publishedAt: row.status === "PUBLISHED" ? new Date() : null,
        },
      });
      importedCount += 1;
    }

    revalidateCatalogProduct();
    return NextResponse.json(
      { ok: true, importedCount, errors: rowErrors },
      { status: 200 },
    );
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json(
        { ok: false, message: err.message },
        { status: err.statusCode },
      );
    }
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : "خطای سرور" },
      { status: 500 },
    );
  }
}
