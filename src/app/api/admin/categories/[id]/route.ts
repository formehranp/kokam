import { NextResponse } from "next/server";
import { extractClientIp, verifySameOriginRequest } from "@/lib/security/csrf";
import { prisma } from "@/server/db/prisma";
import {
  categoryInputSchema,
  updateCategory,
} from "@/server/modules/catalog/categories.service";
import { revalidateCatalogCategory } from "@/server/modules/catalog/revalidation";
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
    const actor = await requirePermission("categories:manage");
    const { id } = await context.params;
    const raw: unknown = await request.json();
    const parsed = categoryInputSchema.partial().safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "اطلاعات ویرایش دسته‌بندی نامعتبر است." },
        { status: 400 },
      );
    }

    const updated = await updateCategory(id, parsed.data, actor, {
      ipAddress: extractClientIp(request),
      userAgent: request.headers.get("user-agent") ?? undefined,
    });
    return NextResponse.json({ ok: true, category: updated }, { status: 200 });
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
    await requirePermission("categories:manage");
    const { id } = await context.params;

    const childCount = await prisma.category.count({ where: { parentId: id } });
    if (childCount > 0) {
      return NextResponse.json(
        { ok: false, message: "ابتدا زیردسته‌های این دسته‌بندی را منتقل یا حذف کنید." },
        { status: 409 },
      );
    }

    const deleted = await prisma.category.delete({ where: { id } });
    revalidateCatalogCategory(deleted.slug);
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json(
        { ok: false, message: err.message },
        { status: err.statusCode },
      );
    }
    return NextResponse.json(
      { ok: false, message: "حذف دسته‌بندی به دلیل اتصال به محصولات ممکن نیست." },
      { status: 409 },
    );
  }
}
