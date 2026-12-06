import { NextResponse } from "next/server";
import { z } from "zod";
import { getDictionary } from "@/i18n";
import { logger } from "@/lib/logger";
import { normalizeIranianPhone } from "@/lib/persian";
import { extractClientIp, verifySameOriginRequest } from "@/lib/security/csrf";
import { prisma } from "@/server/db/prisma";
import { OTP_TTL_MS, requestOtpCode } from "@/server/modules/auth/otp.service";
import { checkOtpRequestRateLimit } from "@/server/redis/rate-limit";

const t = getDictionary();

const otpRequestBodySchema = z.object({
  phone: z.string().min(10).max(20),
  purpose: z.enum(["LOGIN", "ADMIN_LOGIN"]).optional().default("LOGIN"),
});

export async function POST(request: Request): Promise<NextResponse> {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json(
      { ok: false, message: t.auth.errors.csrfRejected },
      { status: 403 },
    );
  }

  let bodyRaw: unknown;
  try {
    bodyRaw = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, message: t.auth.errors.invalidPhone },
      { status: 400 },
    );
  }

  const parsed = otpRequestBodySchema.safeParse(bodyRaw);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, message: t.auth.errors.invalidPhone },
      { status: 400 },
    );
  }

  const normalizedPhone = normalizeIranianPhone(parsed.data.phone);
  if (!normalizedPhone) {
    return NextResponse.json(
      { ok: false, message: t.auth.errors.invalidPhone },
      { status: 400 },
    );
  }

  const ipAddress = extractClientIp(request);

  try {
    // جلوگیری از شناسایی شماره‌های مدیران (User Enumeration) در ورود پنل ادمین
    if (parsed.data.purpose === "ADMIN_LOGIN") {
      const existingAdmin = await prisma.user.findUnique({
        where: { phone: normalizedPhone },
        select: { id: true, role: true, isBanned: true },
      });

      if (
        !existingAdmin ||
        existingAdmin.role === "CUSTOMER" ||
        existingAdmin.isBanned
      ) {
        const rl = await checkOtpRequestRateLimit(normalizedPhone, ipAddress);
        if (!rl.allowed) {
          return NextResponse.json(
            {
              ok: false,
              message: t.auth.errors.rateLimited,
              retryAfterSeconds: rl.retryAfterSeconds,
            },
            { status: 429 },
          );
        }
        return NextResponse.json(
          {
            ok: true,
            expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
          },
          { status: 200 },
        );
      }
    }

    const outcome = await requestOtpCode({
      rawPhone: normalizedPhone,
      purpose: parsed.data.purpose,
      ipAddress,
    });

    if (!outcome.ok) {
      if (outcome.errorCode === "LOCKED_OUT") {
        return NextResponse.json(
          {
            ok: false,
            message: t.auth.errors.lockedOut,
            retryAfterSeconds: outcome.retryAfterSeconds,
          },
          { status: 429 },
        );
      }
      if (outcome.errorCode === "RATE_LIMITED") {
        return NextResponse.json(
          {
            ok: false,
            message: t.auth.errors.rateLimited,
            retryAfterSeconds: outcome.retryAfterSeconds,
          },
          { status: 429 },
        );
      }
      return NextResponse.json(
        { ok: false, message: t.auth.errors.invalidPhone },
        { status: 400 },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        expiresInSeconds: outcome.expiresInSeconds,
      },
      { status: 200 },
    );
  } catch (err) {
    logger.error(
      { err: err instanceof Error ? err.message : String(err) },
      "خطا در ثبت درخواست OTP",
    );
    return NextResponse.json(
      { ok: false, message: t.auth.errors.networkError },
      { status: 500 },
    );
  }
}
