import { NextResponse } from "next/server";
import { z } from "zod";
import { normalizeIranianPhone } from "@/lib/persian";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import { resolveActiveSmsProvider } from "@/server/adapters/sms/sms.service";
import {
  AuthorizationError,
  requirePermission,
} from "@/server/modules/rbac/permissions";

const testSmsSchema = z.object({
  phone: z.string().min(10).max(20),
  message: z.string().min(3).max(300),
});

export async function POST(request: Request): Promise<NextResponse> {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json(
      { ok: false, message: "درخواست نامعتبر است." },
      { status: 403 },
    );
  }

  try {
    await requirePermission("sms:manage");
    const raw: unknown = await request.json();
    const parsed = testSmsSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "شماره یا متن پیامک معتبر نیست." },
        { status: 400 },
      );
    }

    const phone = normalizeIranianPhone(parsed.data.phone);
    if (!phone) {
      return NextResponse.json(
        { ok: false, message: "شماره موبایل معتبر نیست." },
        { status: 400 },
      );
    }

    const provider = await resolveActiveSmsProvider();
    const res = await provider.sendSms({
      recipientPhone: phone,
      message: parsed.data.message,
    });

    return NextResponse.json({ ok: res.success, result: res }, { status: 200 });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json(
        { ok: false, message: err.message },
        { status: err.statusCode },
      );
    }
    return NextResponse.json(
      { ok: false, message: "خطا در ارسال پیامک آزمایشی." },
      { status: 500 },
    );
  }
}
