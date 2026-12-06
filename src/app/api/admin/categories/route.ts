import { NextResponse } from "next/server";
import { extractClientIp, verifySameOriginRequest } from "@/lib/security/csrf";
import { prisma } from "@/server/db/prisma";
import {
  buildCategoryTree,
  categoryInputSchema,
  createCategory,
} from "@/server/modules/catalog/categories.service";
import {
  AuthorizationError,
  requirePermission,
} from "@/server/modules/rbac/permissions";

export async function GET(): Promise<NextResponse> {
  try {
    await requirePermission("categories:manage");
    const flat = await prisma.category.findMany({
      orderBy: [{ level: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
    });
    return NextResponse.json(
      { ok: true, categories: flat, tree: buildCategoryTree(flat) },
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
      { ok: false, message: "خطا در دریافت دسته‌بندی‌ها." },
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
    const actor = await requirePermission("categories:manage");
    const raw: unknown = await request.json();
    const parsed = categoryInputSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "اطلاعات دسته‌بندی نامعتبر است.", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const created = await createCategory(parsed.data, actor, {
      ipAddress: extractClientIp(request),
      userAgent: request.headers.get("user-agent") ?? undefined,
    });
    return NextResponse.json({ ok: true, category: created }, { status: 201 });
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
