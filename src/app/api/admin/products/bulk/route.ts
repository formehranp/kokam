import { NextResponse } from "next/server";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import {
  bulkProductsActionSchema,
  bulkUpdateProductsStatus,
} from "@/server/modules/catalog/products.service";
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
    const actor = await requirePermission("products:write");
    const raw: unknown = await request.json();
    const parsed = bulkProductsActionSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "درخواست عملیات گروهی نامعتبر است." },
        { status: 400 },
      );
    }

    const updatedCount = await bulkUpdateProductsStatus(parsed.data, actor);
    return NextResponse.json({ ok: true, updatedCount }, { status: 200 });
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
