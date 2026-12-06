import { NextResponse } from "next/server";
import { normalizePersianText, toEnglishDigits } from "@/lib/persian";
import { extractClientIp, verifySameOriginRequest } from "@/lib/security/csrf";
import { prisma } from "@/server/db/prisma";
import {
  createProduct,
  productInputSchema,
} from "@/server/modules/catalog/products.service";
import {
  AuthorizationError,
  requirePermission,
} from "@/server/modules/rbac/permissions";

export async function GET(request: Request): Promise<NextResponse> {
  try {
    await requirePermission("products:read");
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);
    const pageSize = Math.min(
      50,
      Math.max(5, Number.parseInt(searchParams.get("pageSize") ?? "20", 10) || 20),
    );
    const rawQ = searchParams.get("q") ?? "";
    const q = rawQ ? normalizePersianText(toEnglishDigits(rawQ)) : "";

    const where = q
      ? {
          OR: [
            { normalizedName: { contains: q, mode: "insensitive" as const } },
            { sku: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : undefined;

    const [total, items] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: "desc" },
        include: {
          primaryCategory: { select: { id: true, name: true, slug: true } },
          _count: { select: { variants: true } },
        },
      }),
    ]);

    return NextResponse.json(
      {
        ok: true,
        total,
        page,
        pageSize,
        items: items.map((p) => ({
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
        })),
      },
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
      { ok: false, message: "خطا در دریافت فهرست محصولات." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json(
      { ok: false, message: "درخواست نامعتبر است." },
      { status: 403 },
    );
  }

  try {
    const actor = await requirePermission("products:write");
    const raw: unknown = await request.json();
    const parsed = productInputSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          message: "اطلاعات محصول نامعتبر است.",
          issues: parsed.error.issues,
        },
        { status: 400 },
      );
    }

    const created = await createProduct(parsed.data, actor, {
      ipAddress: extractClientIp(request),
      userAgent: request.headers.get("user-agent") ?? undefined,
    });

    return NextResponse.json(
      {
        ok: true,
        product: {
          id: created.id,
          name: created.name,
          slug: created.slug,
          basePriceRial: created.basePriceRial.toString(),
        },
      },
      { status: 201 },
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
      { status: 400 },
    );
  }
}
