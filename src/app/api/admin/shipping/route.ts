import { NextResponse } from "next/server";
import { z } from "zod";
import { toEnglishDigits } from "@/lib/persian";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import { prisma } from "@/server/db/prisma";
import { prismaAuditLogWriter } from "@/server/modules/audit/audit.service";
import {
  AuthorizationError,
  requirePermission,
} from "@/server/modules/rbac/permissions";

const shippingZoneMethodSchema = z.object({
  zoneName: z.string().min(2).max(120),
  provinces: z.array(z.string()).default([]),
  carrier: z.enum(["POST", "COURIER", "TIPAX", "PICKUP"]),
  methodName: z.string().min(2).max(120),
  baseCostRial: z
    .string()
    .transform((v) => BigInt(toEnglishDigits(v).replace(/[,٬\s]/g, "") || "0")),
  costPerKgRial: z
    .string()
    .default("0")
    .transform((v) => BigInt(toEnglishDigits(v).replace(/[,٬\s]/g, "") || "0")),
  freeShippingMinRial: z
    .string()
    .optional()
    .transform((v) => (v ? BigInt(toEnglishDigits(v).replace(/[,٬\s]/g, "")) : null)),
  supportsCod: z.boolean().default(false),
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
    const parsed = shippingZoneMethodSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "اطلاعات روش ارسال نامعتبر است." },
        { status: 400 },
      );
    }

    const zone = await prisma.shippingZone.create({
      data: {
        name: parsed.data.zoneName,
        provinces: parsed.data.provinces,
        cities: [],
        methods: {
          create: {
            carrier: parsed.data.carrier,
            name: parsed.data.methodName,
            baseCostRial: parsed.data.baseCostRial,
            costPerKgRial: parsed.data.costPerKgRial,
            freeShippingMinRial: parsed.data.freeShippingMinRial,
            supportsCod: parsed.data.supportsCod,
          },
        },
      },
      include: { methods: true },
    });

    await prismaAuditLogWriter.record({
      actorId: actor.id,
      actorRole: actor.role,
      action: "shipping.zone_created",
      entityType: "ShippingZone",
      entityId: zone.id,
      after: { name: zone.name },
    });

    return NextResponse.json({ ok: true, zoneId: zone.id }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json(
        { ok: false, message: err.message },
        { status: err.statusCode },
      );
    }
    return NextResponse.json(
      { ok: false, message: "خطا در ثبت منطقه و روش ارسال." },
      { status: 500 },
    );
  }
}
