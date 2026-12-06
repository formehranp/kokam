import * as React from "react";
import { redirect } from "next/navigation";
import {
  type AdminProductTableRow,
  ProductsDataTable,
} from "@/components/admin/products-data-table";
import { getDictionary } from "@/i18n";
import { prisma } from "@/server/db/prisma";
import {
  getVerifiedActor,
  hasPermission,
} from "@/server/modules/rbac/permissions";

export const dynamic = "force-dynamic";

const t = getDictionary();

export default async function AdminProductsPage(): Promise<React.JSX.Element> {
  const actor = await getVerifiedActor();
  if (!actor || !hasPermission(actor.role, "products:read")) {
    redirect("/admin");
  }

  let products: AdminProductTableRow[] = [];
  let categories: Array<{ id: string; name: string; level: number }> = [];
  let brands: Array<{ id: string; name: string }> = [];

  try {
    const [prodRows, catRows, brandRows] = await Promise.all([
      prisma.product.findMany({
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          primaryCategory: { select: { name: true } },
          _count: { select: { variants: true } },
        },
      }),
      prisma.category.findMany({
        orderBy: [{ level: "asc" }, { sortOrder: "asc" }],
        select: { id: true, name: true, level: true },
      }),
      prisma.brand.findMany({
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: { id: true, name: true },
      }),
    ]);

    products = prodRows.map((p) => ({
      id: p.id,
      type: p.type,
      status: p.status,
      name: p.name,
      slug: p.slug,
      sku: p.sku,
      basePriceRial: p.basePriceRial.toString(),
      salePriceRial: p.salePriceRial?.toString() ?? null,
      stockQuantity: p.stockQuantity,
      lowStockThreshold: p.lowStockThreshold,
      categoryName: p.primaryCategory.name,
      variantsCount: p._count.variants,
    }));
    categories = catRows;
    brands = brandRows;
  } catch {
    // نمایش ایمن صفحه در حالت آفلاین بودن پایگاه داده
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-extrabold text-foreground">
          {t.catalog.admin.productsTitle}
        </h2>
        <p className="text-xs text-muted-foreground">
          {t.catalog.admin.productsSubtitle}
        </p>
      </div>
      <ProductsDataTable
        initialProducts={products}
        categories={categories}
        brands={brands}
      />
    </div>
  );
}
