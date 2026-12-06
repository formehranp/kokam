import { NextResponse } from "next/server";
import { z } from "zod";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import { updateOrderStatusByAdmin } from "@/server/modules/orders/orders.service";
import {
  AuthorizationError,
  requirePermission,
} from "@/server/modules/rbac/permissions";

const updateStatusSchema = z.object({
  status: z.enum([
    "PENDING_PAYMENT",
    "PROCESSING",
    "SHIPPED",
    "DELIVERED",
    "CANCELLED",
    "REFUNDED",
  ]),
  trackingCode: z.string().max(100).optional(),
  note: z.string().max(500).optional(),
  isCustomerVisible: z.boolean().optional(),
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
    const actor = await requirePermission("orders:manage");
    const { id } = await context.params;
    const raw: unknown = await request.json();
    const parsed = updateStatusSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "وضعیت سفارش نامعتبر است." },
        { status: 400 },
      );
    }

    const updated = await updateOrderStatusByAdmin({
      orderId: id,
      status: parsed.data.status,
      trackingCode: parsed.data.trackingCode,
      note: parsed.data.note,
      isCustomerVisible: parsed.data.isCustomerVisible,
      actor,
    });

    return NextResponse.json(
      { ok: true, status: updated.status, trackingCode: updated.trackingCode },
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
      { ok: false, message: err instanceof Error ? err.message : "خطای سرور" },
      { status: 400 },
    );
  }
}
