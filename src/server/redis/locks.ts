import { randomUUID } from "node:crypto";
import { getRedisStore, type RedisAtomicStore } from "./client";

export interface DistributedLockHandle {
  key: string;
  token: string;
  release: () => Promise<boolean>;
}

/**
 * اخذ قفل توزیع‌شده اتمیک با توکن مالکیت یکتا (برای جلوگیری از آزاد کردن قفل پردازش دیگر).
 * کاربرد در فاز ۱ (عملیات حساس احراز هویت) و فاز ۴ (قفل Idempotency روی authority زرین‌پال).
 */
export async function acquireDistributedLock(
  lockName: string,
  ttlMs: number,
  store: RedisAtomicStore = getRedisStore(),
): Promise<DistributedLockHandle | null> {
  const key = `lock:${lockName}`;
  const token = randomUUID();
  const acquired = await store.setNxPx(key, token, ttlMs);
  if (!acquired) {
    return null;
  }

  return {
    key,
    token,
    release: () => store.compareAndDelete(key, token),
  };
}

export async function withDistributedLock<T>(
  lockName: string,
  ttlMs: number,
  fn: () => Promise<T>,
  store: RedisAtomicStore = getRedisStore(),
): Promise<{ executed: true; result: T } | { executed: false }> {
  const handle = await acquireDistributedLock(lockName, ttlMs, store);
  if (!handle) {
    return { executed: false };
  }

  try {
    const result = await fn();
    return { executed: true, result };
  } finally {
    await handle.release();
  }
}
