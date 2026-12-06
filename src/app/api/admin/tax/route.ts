import { NextResponse } from "next/server";
import { z } from "zod";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import { prisma } from "@/server/db/prisma";
import { prismaAuditLogWriter } from "@/server/modules/audit/audit.service";
import {
  AuthorizationError,
  requirePermission,
} from "@/server/modules/rbac/permissions";

const taxSchema = z.object({
  vatPercent: z.number().min(0).max(30),
});

export async function POST(request: Request): Promise<NextResponse> {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json(
      { ok: false, message: "درخواست نامعتبر است." },
      { status: 403 },
    );
  }

  try {
    const actor = await requirePermission("shipping_tax:manage");
    const raw: unknown = await request.json();
    const parsed = taxSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "درصد مالیات باید بین ۰ تا ۳۰ باشد." },
        { status: 400 },
      );
    }

    await prisma.siteSetting.upsert({
      where: { key: "tax_config" },
      update: {
        group: "tax",
        valueJson: { vatPercent: parsed.data.vatPercent },
      },
      create: {
        key: "tax_config",
        group: "tax",
        valueJson: { vatPercent: parsed.data.vatPercent },
      },
    });

    await prismaAuditLogWriter.record({
      actorId: actor.id,
      actorRole: actor.role,
      action: "tax.updated",
      entityType: "SiteSetting",
      entityId: "tax_config",
      after: { vatPercent: parsed.data.vatPercent },
    });

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json(
        { ok: false, message: err.message },
        { status: err.statusCode },
      );
    }
    return NextResponse.json(
      { ok: false, message: "خطا در ذخیره تنظیمات مالیات." },
      { status: 500 },
    );
  }
}
