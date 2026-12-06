import type { UserRole } from "@/generated/prisma/enums";
import { prisma } from "@/server/db/prisma";
import { getRedisStore, type RedisAtomicStore } from "./client";

export interface CachedUserAuthState {
  userId: string;
  role: UserRole;
  isBanned: boolean;
  sessionVersion: number;
  updatedAt: number;
}

const USER_STATE_TTL_MS = 60 * 60 * 1000; // ۱ ساعت کش با به‌روزرسانی آنی هنگام تغییر نقش یا مسدودسازی

function buildUserStateKey(userId: string): string {
  return `auth:user-state:${userId}`;
}

/**
 * همگام‌سازی فوری وضعیت مسدودسازی و نقش کاربر در Redis برای ابطال بلادرنگ نشست‌های فعال.
 */
export async function syncUserAuthStateToRedis(
  state: Omit<CachedUserAuthState, "updatedAt">,
  store: RedisAtomicStore = getRedisStore(),
): Promise<void> {
  const payload: CachedUserAuthState = {
    ...state,
    updatedAt: Date.now(),
  };
  await store.setPx(
    buildUserStateKey(state.userId),
    JSON.stringify(payload),
    USER_STATE_TTL_MS,
  );
}

export async function invalidateUserAuthStateInRedis(
  userId: string,
  store: RedisAtomicStore = getRedisStore(),
): Promise<void> {
  await store.del(buildUserStateKey(userId));
}

export type DbUserStateLoader = (
  userId: string,
) => Promise<Omit<CachedUserAuthState, "updatedAt"> | null>;

const defaultDbLoader: DbUserStateLoader = async (userId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      role: true,
      isBanned: true,
      sessionVersion: true,
    },
  });
  if (!user) return null;
  return {
    userId: user.id,
    role: user.role,
    isBanned: user.isBanned,
    sessionVersion: user.sessionVersion,
  };
};

/**
 * خواندن وضعیت لحظه‌ای کاربر از Redis (و در صورت عدم وجود، بارگذاری از دیتابیس و ذخیره در کش).
 */
export async function getActiveUserAuthState(
  userId: string,
  options?: {
    store?: RedisAtomicStore;
    dbLoader?: DbUserStateLoader;
  },
): Promise<CachedUserAuthState | null> {
  const store = options?.store ?? getRedisStore();
  const dbLoader = options?.dbLoader ?? defaultDbLoader;

  try {
    const cachedRaw = await store.get(buildUserStateKey(userId));
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw) as CachedUserAuthState;
      if (parsed && parsed.userId === userId) {
        return parsed;
      }
    }
  } catch {
    // در صورت اختلال موقت شبکه با Redis، به دیتابیس رجوع می‌کنیم تا دسترس‌پذیری حفظ شود
  }

  const fromDb = await dbLoader(userId);
  if (!fromDb) {
    return null;
  }

  const hydrated: CachedUserAuthState = {
    ...fromDb,
    updatedAt: Date.now(),
  };

  try {
    await store.setPx(
      buildUserStateKey(userId),
      JSON.stringify(hydrated),
      USER_STATE_TTL_MS,
    );
  } catch {
    // خطای کش مانع پاسخ‌دهی نمی‌شود
  }

  return hydrated;
}

export interface SessionVerificationResult {
  valid: boolean;
  reason?: "NOT_FOUND" | "BANNED" | "SESSION_REVOKED";
  liveRole?: UserRole;
}

/**
 * بررسی اعتبار نشست کاربر در برابر وضعیت زنده Redis/DB (مسدودسازی و نسخه نشست).
 */
export async function verifyLiveSessionState(
  tokenData: { userId: string; sessionVersion: number },
  options?: {
    store?: RedisAtomicStore;
    dbLoader?: DbUserStateLoader;
  },
): Promise<SessionVerificationResult> {
  const state = await getActiveUserAuthState(tokenData.userId, options);
  if (!state) {
    return { valid: false, reason: "NOT_FOUND" };
  }
  if (state.isBanned) {
    return { valid: false, reason: "BANNED" };
  }
  if (state.sessionVersion !== tokenData.sessionVersion) {
    return { valid: false, reason: "SESSION_REVOKED" };
  }

  return {
    valid: true,
    liveRole: state.role,
  };
}
