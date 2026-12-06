import { NextResponse } from "next/server";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import {
  reorderCategories,
  reorderCategoriesSchema,
} from "@/server/modules/catalog/categories.service";
import {
  AuthorizationError,
  requirePermission,
} from "@/server/modules/rbac/permissions";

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
    const parsed = reorderCategoriesSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "ساختار ترتیب دسته‌بندی‌ها نامعتبر است." },
        { status: 400 },
      );
    }

    await reorderCategories(parsed.data.items, actor);
    return NextResponse.json({ ok: true }, { status: 200 });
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
