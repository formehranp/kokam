import { NextResponse } from "next/server";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import { prisma } from "@/server/db/prisma";
import {
  attributeInputSchema,
  createAttributeWithValues,
} from "@/server/modules/catalog/brands-attributes.service";
import {
  AuthorizationError,
  requirePermission,
} from "@/server/modules/rbac/permissions";

export async function GET(): Promise<NextResponse> {
  try {
    await requirePermission("categories:manage");
    const attributes = await prisma.attribute.findMany({
      include: { values: { orderBy: { sortOrder: "asc" } } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
    return NextResponse.json({ ok: true, attributes }, { status: 200 });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json(
        { ok: false, message: err.message },
        { status: err.statusCode },
      );
    }
    return NextResponse.json(
      { ok: false, message: "خطا در دریافت ویژگی‌ها." },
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
    const parsed = attributeInputSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "اطلاعات ویژگی نامعتبر است." },
        { status: 400 },
      );
    }

    const attribute = await createAttributeWithValues(parsed.data, actor);
    return NextResponse.json({ ok: true, attribute }, { status: 201 });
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
