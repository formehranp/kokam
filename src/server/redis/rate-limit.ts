import { getRedisStore, type RedisAtomicStore } from "./client";

export interface RateLimitRule {
  namespace: string;
  identifier: string;
  limit: number;
  windowMs: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  currentCount: number;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * بررسی محدودیت نرخ درخواست به صورت اتمیک (مبتنی بر اسکریپت Lua در Redis).
 */
export async function checkRateLimit(
  rule: RateLimitRule,
  store: RedisAtomicStore = getRedisStore(),
): Promise<RateLimitDecision> {
  const key = `ratelimit:${rule.namespace}:${rule.identifier}`;
  const { count, ttlMs } = await store.incrWithTtlPx(key, rule.windowMs);
  const allowed = count <= rule.limit;

  return {
    allowed,
    currentCount: count,
    remaining: Math.max(0, rule.limit - count),
    retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil(ttlMs / 1000)),
  };
}

export interface OtpRequestRateLimitResult {
  allowed: boolean;
  reason?: "PHONE_COOLDOWN" | "PHONE_WINDOW_EXCEEDED" | "IP_WINDOW_EXCEEDED";
  retryAfterSeconds: number;
}

/**
 * اعمال هم‌زمان سه لایه محافظتی روی ارسال پیامک OTP:
 * ۱. فاصله حداقل ۶۰ ثانیه بین دو پیامک به یک شماره موبایل
 * ۲. حداکثر ۵ پیامک در ۱۵ دقیقه برای هر شماره موبایل
 * ۳. حداکثر ۱۵ درخواست پیامک در ۱۵ دقیقه برای هر آدرس IP
 */
export async function checkOtpRequestRateLimit(
  normalizedPhone: string,
  ipAddress: string,
  store: RedisAtomicStore = getRedisStore(),
): Promise<OtpRequestRateLimitResult> {
  const ipCheck = await checkRateLimit(
    {
      namespace: "otp:req:ip",
      identifier: ipAddress || "unknown",
      limit: 15,
      windowMs: 15 * 60 * 1000,
    },
    store,
  );
  if (!ipCheck.allowed) {
    return {
      allowed: false,
      reason: "IP_WINDOW_EXCEEDED",
      retryAfterSeconds: ipCheck.retryAfterSeconds,
    };
  }

  const cooldownCheck = await checkRateLimit(
    {
      namespace: "otp:req:cooldown",
      identifier: normalizedPhone,
      limit: 1,
      windowMs: 60 * 1000,
    },
    store,
  );
  if (!cooldownCheck.allowed) {
    return {
      allowed: false,
      reason: "PHONE_COOLDOWN",
      retryAfterSeconds: cooldownCheck.retryAfterSeconds,
    };
  }

  const phoneWindowCheck = await checkRateLimit(
    {
      namespace: "otp:req:phone15m",
      identifier: normalizedPhone,
      limit: 5,
      windowMs: 15 * 60 * 1000,
    },
    store,
  );
  if (!phoneWindowCheck.allowed) {
    return {
      allowed: false,
      reason: "PHONE_WINDOW_EXCEEDED",
      retryAfterSeconds: phoneWindowCheck.retryAfterSeconds,
    };
  }

  return {
    allowed: true,
    retryAfterSeconds: 0,
  };
}

const AUTH_LOCKOUT_MAX_FAILURES = 5;
const AUTH_LOCKOUT_WINDOW_MS = 15 * 60 * 1000;

export async function isAuthIdentifierLocked(
  identifier: string,
  store: RedisAtomicStore = getRedisStore(),
): Promise<{ locked: boolean; retryAfterSeconds: number }> {
  const lockVal = await store.get(`auth:lockout:${identifier}`);
  if (!lockVal) {
    return { locked: false, retryAfterSeconds: 0 };
  }
  const unlockAt = Number.parseInt(lockVal, 10);
  const remainingMs = Math.max(0, unlockAt - Date.now());
  if (remainingMs <= 0) {
    return { locked: false, retryAfterSeconds: 0 };
  }
  return {
    locked: true,
    retryAfterSeconds: Math.max(1, Math.ceil(remainingMs / 1000)),
  };
}

export async function recordFailedAuthAttempt(
  identifier: string,
  store: RedisAtomicStore = getRedisStore(),
): Promise<{ lockedNow: boolean; attempts: number }> {
  const failKey = `auth:fail:${identifier}`;
  const { count } = await store.incrWithTtlPx(failKey, AUTH_LOCKOUT_WINDOW_MS);

  if (count >= AUTH_LOCKOUT_MAX_FAILURES) {
    const unlockAt = Date.now() + AUTH_LOCKOUT_WINDOW_MS;
    await store.setPx(
      `auth:lockout:${identifier}`,
      String(unlockAt),
      AUTH_LOCKOUT_WINDOW_MS,
    );
    return { lockedNow: true, attempts: count };
  }

  return { lockedNow: false, attempts: count };
}

export async function clearFailedAuthAttempts(
  identifier: string,
  store: RedisAtomicStore = getRedisStore(),
): Promise<void> {
  await store.del(`auth:fail:${identifier}`);
  await store.del(`auth:lockout:${identifier}`);
}
