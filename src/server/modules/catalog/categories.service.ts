import { z } from "zod";
import { createPersianSlug, normalizePersianText } from "@/lib/persian";
import { prisma } from "@/server/db/prisma";
import { prismaAuditLogWriter } from "@/server/modules/audit/audit.service";
import type { AuthenticatedActor } from "@/server/modules/rbac/policy";
import { revalidateCatalogCategory } from "./revalidation";

export const categoryInputSchema = z.object({
  name: z.string().min(2).max(150),
  slug: z.string().min(2).max(200).optional(),
  parentId: z.string().nullable().optional(),
  description: z.string().max(2000).nullable().optional(),
  imageUrl: z.string().max(500).nullable().optional(),
  imageAlt: z.string().max(200).nullable().optional(),
  iconName: z.string().max(80).nullable().optional(),
  sortOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
  seoTitle: z.string().max(200).nullable().optional(),
  seoDescription: z.string().max(350).nullable().optional(),
  canonicalUrl: z.string().max(500).nullable().optional(),
  isNoIndex: z.boolean().default(false),
});

export type CategoryInput = z.infer<typeof categoryInputSchema>;

export interface FlatCategoryNode {
  id: string;
  parentId: string | null;
  level: number;
  materializedPath: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  imageAlt: string | null;
  iconName: string | null;
  sortOrder: number;
  isActive: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  isNoIndex: boolean;
}

export interface CategoryTreeNode extends FlatCategoryNode {
  children: CategoryTreeNode[];
}

/**
 * تبدیل لیست تخت دسته‌بندی‌ها به درخت چندسطحی مرتب‌شده بر اساس sortOrder.
 */
export function buildCategoryTree(
  categories: readonly FlatCategoryNode[],
): CategoryTreeNode[] {
  const byId = new Map<string, CategoryTreeNode>();
  const roots: CategoryTreeNode[] = [];

  for (const cat of categories) {
    byId.set(cat.id, { ...cat, children: [] });
  }

  for (const node of byId.values()) {
    if (node.parentId && byId.has(node.parentId)) {
      byId.get(node.parentId)?.children.push(node);
    } else {
      roots.push(node);
    }
  }

  const sortRecursive = (nodes: CategoryTreeNode[]): void => {
    nodes.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "fa"));
    for (const n of nodes) {
      sortRecursive(n.children);
    }
  };

  sortRecursive(roots);
  return roots;
}

/**
 * جلوگیری از ایجاد چرخه در درخت دسته‌بندی هنگام جابه‌جایی (Drag & Drop).
 */
export function wouldCreateCategoryCycle(
  categories: ReadonlyArray<{ id: string; parentId: string | null }>,
  movingId: string,
  targetParentId: string | null,
): boolean {
  if (!targetParentId) return false;
  if (movingId === targetParentId) return true;

  const parentMap = new Map(categories.map((c) => [c.id, c.parentId]));
  let cursor: string | null | undefined = targetParentId;
  const visited = new Set<string>();

  while (cursor) {
    if (cursor === movingId) return true;
    if (visited.has(cursor)) return true;
    visited.add(cursor);
    cursor = parentMap.get(cursor);
  }
  return false;
}

export async function createCategory(
  input: CategoryInput,
  actor: AuthenticatedActor,
  meta?: { ipAddress?: string; userAgent?: string },
) {
  const name = normalizePersianText(input.name);
  const slug = createPersianSlug(input.slug ?? name);
  if (!slug) {
    throw new Error("اسلاگ فارسی معتبر قابل ساخت نیست.");
  }

  let level = 0;
  let materializedPath = "/";

  if (input.parentId) {
    const parent = await prisma.category.findUnique({
      where: { id: input.parentId },
      select: { id: true, level: true, materializedPath: true },
    });
    if (!parent) {
      throw new Error("دسته‌بندی والد یافت نشد.");
    }
    level = parent.level + 1;
    materializedPath = `${parent.materializedPath}${parent.id}/`;
  }

  const created = await prisma.category.create({
    data: {
      name,
      slug,
      parentId: input.parentId ?? null,
      level,
      materializedPath,
      description: input.description ?? null,
      imageUrl: input.imageUrl ?? null,
      imageAlt: input.imageAlt ?? name,
      iconName: input.iconName ?? null,
      sortOrder: input.sortOrder,
      isActive: input.isActive,
      seoTitle: input.seoTitle ?? null,
      seoDescription: input.seoDescription ?? null,
      canonicalUrl: input.canonicalUrl ?? null,
      isNoIndex: input.isNoIndex,
    },
  });

  await prismaAuditLogWriter.record({
    actorId: actor.id,
    actorRole: actor.role,
    action: "category.created",
    entityType: "Category",
    entityId: created.id,
    after: { name: created.name, slug: created.slug, parentId: created.parentId },
    ipAddress: meta?.ipAddress,
    userAgent: meta?.userAgent,
  });

  revalidateCatalogCategory(created.slug);
  return created;
}

/**
 * ویرایش دسته‌بندی؛ در صورت تغییر اسلاگ، ریدایرکت ۳۰۱ خودکار در جدول SeoRedirect ثبت می‌شود.
 */
export async function updateCategory(
  id: string,
  input: Partial<CategoryInput>,
  actor: AuthenticatedActor,
  meta?: { ipAddress?: string; userAgent?: string },
) {
  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) {
    throw new Error("دسته‌بندی موردنظر یافت نشد.");
  }

  const nextName = input.name ? normalizePersianText(input.name) : existing.name;
  const nextSlug = input.slug ? createPersianSlug(input.slug) : existing.slug;
  if (!nextSlug) {
    throw new Error("اسلاگ فارسی معتبر نیست.");
  }

  let nextParentId = existing.parentId;
  let nextLevel = existing.level;
  let nextPath = existing.materializedPath;

  if (input.parentId !== undefined && input.parentId !== existing.parentId) {
    const allCats = await prisma.category.findMany({
      select: { id: true, parentId: true },
    });
    if (wouldCreateCategoryCycle(allCats, id, input.parentId)) {
      throw new Error("امکان انتقال دسته به زیرمجموعه خودش وجود ندارد.");
    }
    nextParentId = input.parentId;
    if (nextParentId) {
      const parent = await prisma.category.findUnique({
        where: { id: nextParentId },
        select: { id: true, level: true, materializedPath: true },
      });
      if (!parent) throw new Error("دسته والد یافت نشد.");
      nextLevel = parent.level + 1;
      nextPath = `${parent.materializedPath}${parent.id}/`;
    } else {
      nextLevel = 0;
      nextPath = "/";
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.category.update({
      where: { id },
      data: {
        name: nextName,
        slug: nextSlug,
        parentId: nextParentId,
        level: nextLevel,
        materializedPath: nextPath,
        description:
          input.description !== undefined ? input.description : existing.description,
        imageUrl: input.imageUrl !== undefined ? input.imageUrl : existing.imageUrl,
        imageAlt: input.imageAlt !== undefined ? input.imageAlt : existing.imageAlt,
        iconName: input.iconName !== undefined ? input.iconName : existing.iconName,
        sortOrder: input.sortOrder ?? existing.sortOrder,
        isActive: input.isActive ?? existing.isActive,
        seoTitle: input.seoTitle !== undefined ? input.seoTitle : existing.seoTitle,
        seoDescription:
          input.seoDescription !== undefined
            ? input.seoDescription
            : existing.seoDescription,
        canonicalUrl:
          input.canonicalUrl !== undefined ? input.canonicalUrl : existing.canonicalUrl,
        isNoIndex: input.isNoIndex ?? existing.isNoIndex,
      },
    });

    if (nextSlug !== existing.slug) {
      const oldPath = `/category/${existing.slug}`;
      const newPath = `/category/${nextSlug}`;
      await tx.seoRedirect.upsert({
        where: { sourcePath: oldPath },
        update: {
          destinationPath: newPath,
          statusCode: 301,
          isActive: true,
          isAutoGenerated: true,
        },
        create: {
          sourcePath: oldPath,
          destinationPath: newPath,
          statusCode: 301,
          isActive: true,
          isAutoGenerated: true,
        },
      });
    }

    return row;
  });

  await prismaAuditLogWriter.record({
    actorId: actor.id,
    actorRole: actor.role,
    action: "category.updated",
    entityType: "Category",
    entityId: updated.id,
    before: { name: existing.name, slug: existing.slug, parentId: existing.parentId },
    after: { name: updated.name, slug: updated.slug, parentId: updated.parentId },
    ipAddress: meta?.ipAddress,
    userAgent: meta?.userAgent,
  });

  revalidateCatalogCategory(existing.slug);
  revalidateCatalogCategory(updated.slug);
  return updated;
}

export const reorderCategoriesSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        parentId: z.string().nullable(),
        sortOrder: z.number().int().min(0),
      }),
    )
    .min(1),
});

export async function reorderCategories(
  items: z.infer<typeof reorderCategoriesSchema>["items"],
  actor: AuthenticatedActor,
): Promise<void> {
  const existing = await prisma.category.findMany({
    select: { id: true, parentId: true },
  });
  const simulated = existing.map((c) => {
    const patch = items.find((i) => i.id === c.id);
    return patch ? { id: c.id, parentId: patch.parentId } : c;
  });

  for (const item of items) {
    if (wouldCreateCategoryCycle(simulated, item.id, item.parentId)) {
      throw new Error("ساختار درختی ارسال‌شده دارای چرخه نامعتبر است.");
    }
  }

  const parentById = new Map(simulated.map((c) => [c.id, c.parentId]));
  const computeDepthAndPath = (id: string): { level: number; path: string } => {
    const ancestors: string[] = [];
    let cursor = parentById.get(id) ?? null;
    while (cursor) {
      ancestors.unshift(cursor);
      cursor = parentById.get(cursor) ?? null;
    }
    return {
      level: ancestors.length,
      path: ancestors.length === 0 ? "/" : `/${ancestors.join("/")}/`,
    };
  };

  await prisma.$transaction(
    items.map((item) => {
      const { level, path } = computeDepthAndPath(item.id);
      return prisma.category.update({
        where: { id: item.id },
        data: {
          parentId: item.parentId,
          sortOrder: item.sortOrder,
          level,
          materializedPath: path,
        },
      });
    }),
  );

  await prismaAuditLogWriter.record({
    actorId: actor.id,
    actorRole: actor.role,
    action: "category.reordered",
    entityType: "Category",
    after: { count: items.length },
  });

  revalidateCatalogCategory();
}
