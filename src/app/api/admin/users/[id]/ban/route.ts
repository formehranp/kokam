import { NextResponse } from "next/server";
import { z } from "zod";
import { extractClientIp, verifySameOriginRequest } from "@/lib/security/csrf";
import {
  AuthorizationError,
  requirePermission,
} from "@/server/modules/rbac/permissions";
import { setUserBanStatus } from "@/server/modules/users/users.service";

const banBodySchema = z.object({
  isBanned: z.boolean(),
  reason: z.string().max(250).optional(),
});

export async function POST(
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
    const actor = await requirePermission("customers:ban");
    const { id: targetUserId } = await context.params;

    const rawBody: unknown = await request.json();
    const parsed = banBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "اطلاعات ورودی نامعتبر است." },
        { status: 400 },
      );
    }

    const updated = await setUserBanStatus({
      actor,
      targetUserId,
      isBanned: parsed.data.isBanned,
      reason: parsed.data.reason,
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
