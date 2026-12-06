import { env } from "@/lib/env";

/**
 * محافظت CSRF مبتنی بر تطبیق هدر Origin / Referer با میزبان مجاز درخواست در متدهای تغییر وضعیت.
 */
export function verifySameOriginRequest(request: Request): boolean {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true;
  }

  const hostHeader =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const originHeader = request.headers.get("origin");
  const refererHeader = request.headers.get("referer");

  const allowedHosts = new Set<string>();
  if (hostHeader) {
    allowedHosts.add(hostHeader.toLowerCase());
  }
  try {
    allowedHosts.add(new URL(env.NEXT_PUBLIC_APP_URL).host.toLowerCase());
  } catch {
    // نادیده گرفتن در صورت فرمت غیرمعمول در تست
  }

  if (originHeader) {
    try {
      const originHost = new URL(originHeader).host.toLowerCase();
      return allowedHosts.has(originHost);
    } catch {
      return false;
    }
  }

  if (refererHeader) {
    try {
      const refererHost = new URL(refererHeader).host.toLowerCase();
      return allowedHosts.has(refererHost);
    } catch {
      return false;
    }
  }

  return false;
}

export function extractClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() ?? "127.0.0.1";
}
