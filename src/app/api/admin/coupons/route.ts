import { NextResponse } from "next/server";
import { z } from "zod";
import { toEnglishDigits } from "@/lib/persian";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import { prisma } from "@/server/db/prisma";
import { prismaAuditLogWriter } from "@/server/modules/audit/audit.service";
import { normalizeCouponCode } from "@/server/modules/promotions/coupon.service";
import {
  AuthorizationError,
  requirePermission,
} from "@/server/modules/rbac/permissions";

const createCouponSchema = z.object({
  code: z.string().min(2).max(60),
  description: z.string().max(255).optional(),
  type: z.enum(["PERCENTAGE", "FIXED_AMOUNT", "FREE_SHIPPING"]),
  value: z.string().transform((v) => BigInt(toEnglishDigits(v).replace(/[,٬\s]/g, "") || "0")),
  maxDiscountRial: z
    .string()
    .optional()
    .transform((v) => (v ? BigInt(toEnglishDigits(v).replace(/[,٬\s]/g, "")) : null)),
  minOrderAmountRial: z
    .string()
    .optional()
    .transform((v) => (v ? BigInt(toEnglishDigits(v).replace(/[,٬\s]/g, "")) : null)),
  usageLimitTotal: z.number().int().positive().nullable().optional(),
  usageLimitPerUser: z.number().int().positive().default(1),
  endsAt: z.string().nullable().optional(),
});

export async function GET(): Promise<NextResponse> {
  try {
    await requirePermission("marketing:manage");
    const coupons = await prisma.coupon.findMany({
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(
      {
        ok: true,
        coupons: coupons.map((c) => ({
          ...c,
          value: c.value.toString(),
          maxDiscountRial: c.maxDiscountRial?.toString() ?? null,
          minOrderAmountRial: c.minOrderAmountRial?.toString() ?? null,
        })),
      },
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
      { ok: false, message: "خطا در دریافت کدهای تخفیف." },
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
    const actor = await requirePermission("marketing:manage");
    const raw: unknown = await request.json();
    const parsed = createCouponSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "اطلاعات کد تخفیف معتبر نیست." },
        { status: 400 },
      );
    }

    const code = normalizeCouponCode(parsed.data.code);
    const created = await prisma.coupon.create({
      data: {
        code,
        description: parsed.data.description ?? null,
        type: parsed.data.type,
        value: parsed.data.value,
        maxDiscountRial: parsed.data.maxDiscountRial,
        minOrderAmountRial: parsed.data.minOrderAmountRial,
        usageLimitTotal: parsed.data.usageLimitTotal ?? null,
        usageLimitPerUser: parsed.data.usageLimitPerUser,
        endsAt: parsed.data.endsAt ? new Date(parsed.data.endsAt) : null,
        isActive: true,
      },
    });

    await prismaAuditLogWriter.record({
      actorId: actor.id,
      actorRole: actor.role,
      action: "coupon.created",
      entityType: "Coupon",
      entityId: created.id,
      after: { code: created.code, type: created.type },
    });

    return NextResponse.json(
      { ok: true, coupon: { id: created.id, code: created.code } },
      { status: 201 },
    );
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
