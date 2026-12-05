import { NextResponse, type NextRequest } from "next/server";

/**
 * قرارداد Proxy در Next.js 16 (جایگزین middleware.ts):
 * هدرهای امنیتی پایه و مسیربندی اولیه درخواست‌ها را مدیریت می‌کند.
 * در فاز ۱ بررسی وضعیت مسدودسازی کاربر از Redis و در فاز ۶ جدول ریدایرکت‌های ۳۰۱ به این لایه متصل می‌شوند.
 */
export function proxy(request: NextRequest): NextResponse {
  const response = NextResponse.next();

  // جلوگیری از ایندکس شدن مسیرهای مدیریتی، حساب کاربری، سبد و تسویه‌حساب در سطح هدر HTTP
  const { pathname } = request.nextUrl;
  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/account") ||
    pathname.startsWith("/cart") ||
    pathname.startsWith("/checkout") ||
    pathname.startsWith("/payment")
  ) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|fonts/|icons/|uploads/).*)",
  ],
};
