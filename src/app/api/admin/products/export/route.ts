import { NextResponse } from "next/server";
import { prisma } from "@/server/db/prisma";
import {
  type ProductExportRow,
  serializeProductsToCsv,
  serializeProductsToXlsx,
} from "@/server/modules/catalog/products-io.service";
import {
  AuthorizationError,
  requirePermission,
} from "@/server/modules/rbac/permissions";

export async function GET(request: Request): Promise<NextResponse> {
  try {
    await requirePermission("products:read");
    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format") === "xlsx" ? "xlsx" : "csv";

    const products = await prisma.product.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        primaryCategory: { select: { slug: true } },
        brand: { select: { slug: true } },
      },
    });

    const rows: ProductExportRow[] = products.map((p) => ({
      sku: p.sku ?? "",
      name: p.name,
      categorySlug: p.primaryCategory.slug,
      brandSlug: p.brand?.slug ?? "",
      basePriceRial: p.basePriceRial.toString(),
      salePriceRial: p.salePriceRial?.toString() ?? "",
      stockQuantity: p.stockQuantity,
      status: p.status,
      weightGrams: p.weightGrams,
    }));

    if (format === "xlsx") {
      const xlsxBuffer = await serializeProductsToXlsx(rows);
      return new NextResponse(new Uint8Array(xlsxBuffer), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": 'attachment; filename="kokam-products.xlsx"',
        },
      });
    }

    const csv = serializeProductsToCsv(rows);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="kokam-products.csv"',
      },
    });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json(
        { ok: false, message: err.message },
        { status: err.statusCode },
      );
    }
    return NextResponse.json(
      { ok: false, message: "خطا در تولید فایل خروجی محصولات." },
      { status: 500 },
    );
  }
}
