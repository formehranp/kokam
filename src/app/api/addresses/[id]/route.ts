import { NextResponse } from "next/server";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import { deleteOwnedAddress } from "@/server/modules/addresses/address.service";
import {
  AuthorizationError,
  requireAuthenticatedActor,
} from "@/server/modules/rbac/permissions";

export async function DELETE(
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
    const actor = await requireAuthenticatedActor();
    const { id } = await context.params;
    await deleteOwnedAddress(actor.id, id);
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json(
        { ok: false, message: err.message },
        { status: err.statusCode },
      );
    }
    return NextResponse.json(
      { ok: false, message: "خطا در حذف نشانی." },
      { status: 400 },
    );
  }
}
