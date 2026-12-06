import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { verifyGatewayCallbackIdempotent } from "@/server/modules/orders/orders.service";

export async function GET(
  request: Request,
  context: { params: Promise<{ driver: string }> },
): Promise<NextResponse> {
  await context.params;
  const { searchParams } = new URL(request.url);
  const authority = searchParams.get("Authority") ?? searchParams.get("authority") ?? "";
  const status = searchParams.get("Status") ?? searchParams.get("status") ?? "NOK";

  const target = new URL("/payment/callback", env.NEXT_PUBLIC_APP_URL);

  if (!authority) {
    target.searchParams.set("ok", "0");
    target.searchParams.set("msg", "شناسه تراکنش از درگاه دریافت نشد.");
    return NextResponse.redirect(target);
  }

  const outcome = await verifyGatewayCallbackIdempotent({
    authority,
    gatewayStatus: status,
  });

  target.searchParams.set("ok", outcome.ok ? "1" : "0");
  if (outcome.orderNumber) target.searchParams.set("order", outcome.orderNumber);
  if (outcome.refId) target.searchParams.set("refId", outcome.refId);
  target.searchParams.set("msg", outcome.message);

  return NextResponse.redirect(target);
}
