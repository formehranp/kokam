import { NextResponse } from "next/server";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import { prisma } from "@/server/db/prisma";
import {
  quickEditProductSchema,
  quickUpdateProduct,
} from "@/server/modules/catalog/products.service";
import { revalidateCatalogProduct } from "@/server/modules/catalog/revalidation";
import {
  AuthorizationError,
  requirePermission,
} from "@/server/modules/rbac/permissions";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json(
      { ok: false, message: "درخواست نامعتبر است." },
      { status: 403 },
    );
  }

  try {
    const actor = await requirePermission("products:write");
    const { id } = await context.params;
    const raw: unknown = await request.json();
    const parsed = quickEditProductSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "مقادیر ویرایش سریع نامعتبر است." },
        { status: 400 },
      );
    }

    const updated = await quickUpdateProduct(id, parsed.data, actor);
    return NextResponse.json(
      {
        ok: true,
        product: {
          id: updated.id,
          basePriceRial: updated.basePriceRial.toString(),
          stockQuantity: updated.stockQuantity,
          status: updated.status,
        },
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
      { ok: false, message: err instanceof Error ? err.message : "خطای سرور" },
      { status: 400 },
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json(
      { ok: false, message: "درخواست نامعتبر است." },
      { status: 403 },
    );
  }

  try {
    await requirePermission("products:write");
    const { id } = await context.params;
    const deleted = await prisma.product.delete({ where: { id } });
    revalidateCatalogProduct(deleted.slug);
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json(
        { ok: false, message: err.message },
        { status: err.statusCode },
      );
    }
    return NextResponse.json(
      { ok: false, message: "حذف محصول ثبت‌شده در سفارش‌ها مجاز نیست (می‌توانید بایگانی کنید)." },
      { status: 409 },
    );
  }
}
