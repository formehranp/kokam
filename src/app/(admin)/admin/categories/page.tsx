import * as React from "react";
import { redirect } from "next/navigation";
import { CategoriesManager } from "@/components/admin/categories-manager";
import { getDictionary } from "@/i18n";
import { prisma } from "@/server/db/prisma";
import type { FlatCategoryNode } from "@/server/modules/catalog/categories.service";
import {
  getVerifiedActor,
  hasPermission,
} from "@/server/modules/rbac/permissions";

export const dynamic = "force-dynamic";

const t = getDictionary();

export default async function AdminCategoriesPage(): Promise<React.JSX.Element> {
  const actor = await getVerifiedActor();
  if (!actor || !hasPermission(actor.role, "categories:manage")) {
    redirect("/admin");
  }

  let categories: FlatCategoryNode[] = [];
  let brands: Array<{ id: string; name: string; slug: string; isActive: boolean }> =
    [];
  let attributes: Array<{
    id: string;
    name: string;
    slug: string;
    inputType: string;
    values: Array<{ id: string; value: string; colorHex: string | null }>;
  }> = [];

  try {
    const [cats, brs, attrs] = await Promise.all([
      prisma.category.findMany({
        orderBy: [{ level: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
      }),
      prisma.brand.findMany({
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: { id: true, name: true, slug: true, isActive: true },
      }),
      prisma.attribute.findMany({
        include: {
          values: {
            orderBy: { sortOrder: "asc" },
            select: { id: true, value: true, colorHex: true },
          },
        },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      }),
    ]);
    categories = cats;
    brands = brs;
    attributes = attrs;
  } catch {
    // نمایش امن صفحه در حالت آفلاین بودن دیتابیس
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-extrabold text-foreground">
          {t.catalog.admin.categoriesTitle}
        </h2>
        <p className="text-xs text-muted-foreground">
          {t.catalog.admin.categoriesSubtitle}
        </p>
      </div>
      <CategoriesManager
        initialCategories={categories}
        initialBrands={brands}
        initialAttributes={attributes}
      />
    </div>
  );
}
