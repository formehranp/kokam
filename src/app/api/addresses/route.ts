import { NextResponse } from "next/server";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import {
  addressInputSchema,
  createUserAddress,
  listUserAddresses,
} from "@/server/modules/addresses/address.service";
import {
  AuthorizationError,
  requireAuthenticatedActor,
} from "@/server/modules/rbac/permissions";

export async function GET(): Promise<NextResponse> {
  try {
    const actor = await requireAuthenticatedActor();
    const addresses = await listUserAddresses(actor.id);
    return NextResponse.json({ ok: true, addresses }, { status: 200 });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json(
        { ok: false, message: err.message },
        { status: err.statusCode },
      );
    }
    return NextResponse.json(
      { ok: false, message: "خطا در دریافت نشانی‌ها." },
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
    const actor = await requireAuthenticatedActor();
    const raw: unknown = await request.json();
    const parsed = addressInputSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          message:
            parsed.error.issues[0]?.message ?? "اطلاعات نشانی معتبر نیست.",
        },
        { status: 400 },
      );
    }

    const address = await createUserAddress(actor.id, parsed.data);
    return NextResponse.json({ ok: true, address }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json(
        { ok: false, message: err.message },
        { status: err.statusCode },
      );
    }
    return NextResponse.json(
      { ok: false, message: "خطا در ثبت نشانی جدید." },
      { status: 500 },
    );
  }
}
