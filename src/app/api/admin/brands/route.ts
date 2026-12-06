import { NextResponse } from "next/server";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import { prisma } from "@/server/db/prisma";
import {
  brandInputSchema,
  createBrand,
} from "@/server/modules/catalog/brands-attributes.service";
import {
  AuthorizationError,
  requirePermission,
} from "@/server/modules/rbac/permissions";

export async function GET(): Promise<NextResponse> {
  try {
    await requirePermission("categories:manage");
    const brands = await prisma.brand.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
    return NextResponse.json({ ok: true, brands }, { status: 200 });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json(
        { ok: false, message: err.message },
        { status: err.statusCode },
      );
    }
    return NextResponse.json(
      { ok: false, message: "خطا در دریافت برندها." },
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
    const parsed = brandInputSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "اطلاعات برند نامعتبر است." },
        { status: 400 },
      );
    }

    const brand = await createBrand(parsed.data, actor);
    return NextResponse.json({ ok: true, brand }, { status: 201 });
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
