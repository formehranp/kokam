import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { env } from "@/lib/env";
import { isAdminPanelRole } from "@/server/modules/rbac/policy";
import { verifyLiveSessionState } from "@/server/redis/user-state";

const SESSION_COOKIE_NAME =
  env.NODE_ENV === "production"
    ? "__Secure-kokam.session-token"
    : "kokam.session-token";

/**
 * قرارداد Proxy در Next.js 16:
 * ۱. اعمال هدر X-Robots-Tag روی مسیرهای خصوصی/تراکنشی
 * ۲. حفاظت از مسیرهای /admin، /api/admin و /account با بررسی امضای JWT و وضعیت زنده مسدودسازی/نقش در Redis
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  const isPrivateSeoPath =
    pathname.startsWith("/admin") ||
    pathname.startsWith("/account") ||
    pathname.startsWith("/cart") ||
    pathname.startsWith("/checkout") ||
    pathname.startsWith("/payment");

  const requiresAdmin =
    pathname.startsWith("/admin") || pathname.startsWith("/api/admin");
  const requiresCustomerAuth = pathname.startsWith("/account");

  if (requiresAdmin || requiresCustomerAuth) {
    const token = await getToken({
      req: request,
      secret: env.AUTH_SECRET,
      cookieName: SESSION_COOKIE_NAME,
    });

    if (!token?.userId) {
      if (pathname.startsWith("/api/admin")) {
        return NextResponse.json(
          { ok: false, message: "احراز هویت الزامی است." },
          { status: 401 },
        );
      }
      const loginUrl = new URL(
        requiresAdmin ? "/admin-login" : "/login",
        request.url,
      );
      if (requiresCustomerAuth) {
        loginUrl.searchParams.set("callbackUrl", pathname);
      }
      return NextResponse.redirect(loginUrl);
    }

    // سیاست Fail-Closed: در صورت عدم دسترسی هم‌زمان به Redis و PostgreSQL، دسترسی مدیریتی/حساب بسته می‌ماند
    const liveState = await verifyLiveSessionState({
      userId: token.userId,
      sessionVersion: token.sessionVersion,
    }).catch(() => ({
      valid: false as const,
      liveRole: undefined,
    }));

    if (!liveState.valid || !liveState.liveRole) {
      if (pathname.startsWith("/api/admin")) {
        return NextResponse.json(
          { ok: false, message: "نشست شما منقضی یا مسدود شده است." },
          { status: 403 },
        );
      }
      return NextResponse.redirect(
        new URL(requiresAdmin ? "/admin-login" : "/login", request.url),
      );
    }

    if (requiresAdmin && !isAdminPanelRole(liveState.liveRole)) {
      if (pathname.startsWith("/api/admin")) {
        return NextResponse.json(
          { ok: false, message: "مجوز دسترسی مدیریتی ندارید." },
          { status: 403 },
        );
      }
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  const response = NextResponse.next();
  if (isPrivateSeoPath) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|fonts/|icons/|uploads/).*)",
  ],
};
