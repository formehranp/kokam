import { NextResponse } from "next/server";
import { z } from "zod";
import { extractClientIp, verifySameOriginRequest } from "@/lib/security/csrf";
import {
  AuthorizationError,
  requirePermission,
} from "@/server/modules/rbac/permissions";
import { changeUserRole } from "@/server/modules/users/users.service";

const changeRoleSchema = z.object({
  role: z.enum([
    "CUSTOMER",
    "SUPER_ADMIN",
    "STORE_MANAGER",
    "WAREHOUSE_MANAGER",
    "SUPPORT_AGENT",
    "CONTENT_EDITOR",
  ]),
});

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
    const actor = await requirePermission("roles:manage");
    const { id: targetUserId } = await context.params;

    const rawBody: unknown = await request.json();
    const parsed = changeRoleSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "نقش انتخاب‌شده معتبر نیست." },
        { status: 400 },
      );
    }

    const updated = await changeUserRole({
      actor,
      targetUserId,
      newRole: parsed.data.role,
      ipAddress: extractClientIp(request),
      userAgent: request.headers.get("user-agent") ?? undefined,
    });

    return NextResponse.json({ ok: true, user: updated }, { status: 200 });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json(
        { ok: false, message: err.message },
        { status: err.statusCode },
      );
    }
    return NextResponse.json(
      {
        ok: false,
        message: err instanceof Error ? err.message : "خطای سرور",
      },
      { status: 400 },
    );
  }
}
