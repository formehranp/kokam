import { z } from "zod";
import { createPersianSlug, normalizePersianText } from "@/lib/persian";
import { prisma } from "@/server/db/prisma";
import { prismaAuditLogWriter } from "@/server/modules/audit/audit.service";
import type { AuthenticatedActor } from "@/server/modules/rbac/policy";
import { revalidateCatalogCategory } from "./revalidation";

export const brandInputSchema = z.object({
  name: z.string().min(2).max(150),
  slug: z.string().min(2).max(200).optional(),
  logoUrl: z.string().max(500).nullable().optional(),
  logoAlt: z.string().max(200).nullable().optional(),
  description: z.string().max(2000).nullable().optional(),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
});

export const attributeInputSchema = z.object({
  name: z.string().min(1).max(100),
  slug: z.string().min(1).max(120).optional(),
  inputType: z.enum(["SELECT", "COLOR", "TEXT"]).default("SELECT"),
  isFilterable: z.boolean().default(true),
  isVariation: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
  values: z
    .array(
      z.object({
        value: z.string().min(1).max(120),
        colorHex: z
          .string()
          .regex(/^#[0-9a-fA-F]{6}$/)
          .nullable()
          .optional(),
      }),
    )
    .default([]),
});

export async function createBrand(
  input: z.infer<typeof brandInputSchema>,
  actor: AuthenticatedActor,
) {
  const name = normalizePersianText(input.name);
  const slug = createPersianSlug(input.slug ?? name);
  const created = await prisma.brand.create({
    data: {
      name,
      slug,
      logoUrl: input.logoUrl ?? null,
      logoAlt: input.logoAlt ?? name,
      description: input.description ?? null,
      isActive: input.isActive,
      sortOrder: input.sortOrder,
    },
  });

  await prismaAuditLogWriter.record({
    actorId: actor.id,
    actorRole: actor.role,
    action: "brand.created",
    entityType: "Brand",
    entityId: created.id,
    after: { name: created.name, slug: created.slug },
  });

  revalidateCatalogCategory();
  return created;
}

export async function createAttributeWithValues(
  input: z.infer<typeof attributeInputSchema>,
  actor: AuthenticatedActor,
) {
  const name = normalizePersianText(input.name);
  const slug = createPersianSlug(input.slug ?? name);

  const created = await prisma.attribute.create({
    data: {
      name,
      slug,
      inputType: input.inputType,
      isFilterable: input.isFilterable,
      isVariation: input.isVariation,
      sortOrder: input.sortOrder,
      values: {
        create: input.values.map((v, idx) => {
          const normalizedVal = normalizePersianText(v.value);
          return {
            value: normalizedVal,
            slug: createPersianSlug(normalizedVal) || `val-${idx + 1}`,
            colorHex: v.colorHex ?? null,
            sortOrder: idx,
          };
        }),
      },
    },
    include: { values: { orderBy: { sortOrder: "asc" } } },
  });

  await prismaAuditLogWriter.record({
    actorId: actor.id,
    actorRole: actor.role,
    action: "attribute.created",
    entityType: "Attribute",
    entityId: created.id,
    after: { name: created.name, valuesCount: created.values.length },
  });

  return created;
}
