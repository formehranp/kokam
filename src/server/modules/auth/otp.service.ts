import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import type { OtpPurpose } from "@/generated/prisma/enums";
import { env } from "@/lib/env";
import { normalizeIranianPhone, toEnglishDigits } from "@/lib/persian";
import { prisma } from "@/server/db/prisma";
import { enqueueOtpSmsJob } from "@/server/queues/queues";
import { getRedisStore, type RedisAtomicStore } from "@/server/redis/client";
import {
  checkOtpRequestRateLimit,
  clearFailedAuthAttempts,
  isAuthIdentifierLocked,
  recordFailedAuthAttempt,
} from "@/server/redis/rate-limit";

export const OTP_TTL_MS = 2 * 60 * 1000; // دقیقاً ۲ دقیقه طبق مشخصات پروژه
export const OTP_MAX_ATTEMPTS = 5;

export interface OtpRecord {
  id: string;
  phone: string;
  codeHash: string;
  purpose: OtpPurpose;
  attempts: number;
  maxAttempts: number;
  expiresAt: Date;
  consumedAt: Date | null;
}

export interface OtpRepository {
  invalidateActiveCodes(phone: string, purpose: OtpPurpose, now: Date): Promise<void>;
  createOtp(data: {
    phone: string;
    codeHash: string;
    purpose: OtpPurpose;
    maxAttempts: number;
    ipAddress?: string;
    expiresAt: Date;
  }): Promise<OtpRecord>;
  findLatestActiveOtp(
    phone: string,
    purpose: OtpPurpose,
    now: Date,
  ): Promise<OtpRecord | null>;
  incrementAttempts(id: string): Promise<void>;
  consumeAtomically(id: string, now: Date): Promise<boolean>;
}

export const prismaOtpRepository: OtpRepository = {
  async invalidateActiveCodes(phone, purpose, now) {
    await prisma.otpCode.updateMany({
      where: {
        phone,
        purpose,
        consumedAt: null,
        expiresAt: { gt: now },
      },
      data: {
        consumedAt: now,
      },
    });
  },

  async createOtp(data) {
    return prisma.otpCode.create({
      data: {
        phone: data.phone,
        codeHash: data.codeHash,
        purpose: data.purpose,
        maxAttempts: data.maxAttempts,
        ipAddress: data.ipAddress,
        expiresAt: data.expiresAt,
      },
    });
  },

  async findLatestActiveOtp(phone, purpose, now) {
    return prisma.otpCode.findFirst({
      where: {
        phone,
        purpose,
        consumedAt: null,
        expiresAt: { gt: now },
      },
      orderBy: { createdAt: "desc" },
    });
  },

  async incrementAttempts(id) {
    await prisma.otpCode.update({
      where: { id },
      data: { attempts: { increment: 1 } },
    });
  },

  async consumeAtomically(id, now) {
    const res = await prisma.otpCode.updateMany({
      where: {
        id,
        consumedAt: null,
        expiresAt: { gt: now },
        attempts: { lt: OTP_MAX_ATTEMPTS },
      },
      data: {
        consumedAt: now,
      },
    });
    return res.count === 1;
  },
};

export function generateNumericOtp(digits: 5 | 6 = 6): string {
  const min = digits === 5 ? 10_000 : 100_000;
  const max = digits === 5 ? 100_000 : 1_000_000;
  return String(randomInt(min, max));
}

export function hashOtpCode(
  normalizedPhone: string,
  purpose: OtpPurpose,
  plainCode: string,
  secret: string = env.AUTH_SECRET,
): string {
  return createHmac("sha256", secret)
    .update(`${normalizedPhone}:${purpose}:${plainCode}`)
    .digest("hex");
}

export function verifyOtpCodeHash(
  expectedHexHash: string,
  normalizedPhone: string,
  purpose: OtpPurpose,
  candidateCode: string,
  secret: string = env.AUTH_SECRET,
): boolean {
  const candidateHex = hashOtpCode(
    normalizedPhone,
    purpose,
    candidateCode,
    secret,
  );
  const expectedBuf = Buffer.from(expectedHexHash, "hex");
  const candidateBuf = Buffer.from(candidateHex, "hex");
  if (expectedBuf.length !== candidateBuf.length) {
    return false;
  }
  return timingSafeEqual(expectedBuf, candidateBuf);
}

export type RequestOtpOutcome =
  | {
      ok: true;
      normalizedPhone: string;
      expiresInSeconds: number;
    }
  | {
      ok: false;
      errorCode: "INVALID_PHONE" | "LOCKED_OUT" | "RATE_LIMITED";
      retryAfterSeconds?: number;
    };

export async function requestOtpCode(
  input: {
    rawPhone: string;
    purpose?: OtpPurpose;
    ipAddress: string;
    digits?: 5 | 6;
  },
  deps?: {
    repo?: OtpRepository;
    redisStore?: RedisAtomicStore;
    enqueueSms?: (params: { recipientPhone: string; otpCode: string }) => Promise<void>;
    now?: () => Date;
    secret?: string;
  },
): Promise<RequestOtpOutcome> {
  const normalizedPhone = normalizeIranianPhone(input.rawPhone);
  if (!normalizedPhone) {
    return { ok: false, errorCode: "INVALID_PHONE" };
  }

  const store = deps?.redisStore ?? getRedisStore();
  const lockState = await isAuthIdentifierLocked(`otp:${normalizedPhone}`, store);
  if (lockState.locked) {
    return {
      ok: false,
      errorCode: "LOCKED_OUT",
      retryAfterSeconds: lockState.retryAfterSeconds,
    };
  }

  const rateLimit = await checkOtpRequestRateLimit(
    normalizedPhone,
    input.ipAddress,
    store,
  );
  if (!rateLimit.allowed) {
    return {
      ok: false,
      errorCode: "RATE_LIMITED",
      retryAfterSeconds: rateLimit.retryAfterSeconds,
    };
  }

  const purpose = input.purpose ?? "LOGIN";
  const nowFn = deps?.now ?? (() => new Date());
  const now = nowFn();
  const repo = deps?.repo ?? prismaOtpRepository;

  const plainCode = generateNumericOtp(input.digits ?? 6);
  const codeHash = hashOtpCode(
    normalizedPhone,
    purpose,
    plainCode,
    deps?.secret ?? env.AUTH_SECRET,
  );
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

  await repo.invalidateActiveCodes(normalizedPhone, purpose, now);
  await repo.createOtp({
    phone: normalizedPhone,
    codeHash,
    purpose,
    maxAttempts: OTP_MAX_ATTEMPTS,
    ipAddress: input.ipAddress,
    expiresAt,
  });

  const enqueue =
    deps?.enqueueSms ??
    (async ({ recipientPhone, otpCode }) =>
      enqueueOtpSmsJob({ recipientPhone, otpCode }));
  await enqueue({ recipientPhone: normalizedPhone, otpCode: plainCode });

  return {
    ok: true,
    normalizedPhone,
    expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
  };
}

export type VerifyOtpOutcome =
  | {
      ok: true;
      normalizedPhone: string;
    }
  | {
      ok: false;
      errorCode:
        | "INVALID_INPUT"
        | "LOCKED_OUT"
        | "OTP_EXPIRED_OR_NOT_FOUND"
        | "OTP_INVALID"
        | "MAX_ATTEMPTS_EXCEEDED";
      retryAfterSeconds?: number;
    };

export async function verifyAndConsumeOtp(
  input: {
    rawPhone: string;
    rawCode: string;
    purpose?: OtpPurpose;
  },
  deps?: {
    repo?: OtpRepository;
    redisStore?: RedisAtomicStore;
    now?: () => Date;
    secret?: string;
  },
): Promise<VerifyOtpOutcome> {
  const normalizedPhone = normalizeIranianPhone(input.rawPhone);
  const normalizedCode = toEnglishDigits(input.rawCode).trim();

  if (!normalizedPhone || !/^\d{5,6}$/.test(normalizedCode)) {
    return { ok: false, errorCode: "INVALID_INPUT" };
  }

  const store = deps?.redisStore ?? getRedisStore();
  const lockIdentifier = `otp:${normalizedPhone}`;
  const lockStatus = await isAuthIdentifierLocked(lockIdentifier, store);
  if (lockStatus.locked) {
    return {
      ok: false,
      errorCode: "LOCKED_OUT",
      retryAfterSeconds: lockStatus.retryAfterSeconds,
    };
  }

  const purpose = input.purpose ?? "LOGIN";
  const now = (deps?.now ?? (() => new Date()))();
  const repo = deps?.repo ?? prismaOtpRepository;

  const activeRecord = await repo.findLatestActiveOtp(
    normalizedPhone,
    purpose,
    now,
  );
  if (!activeRecord) {
    await recordFailedAuthAttempt(lockIdentifier, store);
    return { ok: false, errorCode: "OTP_EXPIRED_OR_NOT_FOUND" };
  }

  if (activeRecord.attempts >= activeRecord.maxAttempts) {
    await recordFailedAuthAttempt(lockIdentifier, store);
    return { ok: false, errorCode: "MAX_ATTEMPTS_EXCEEDED" };
  }

  const matches = verifyOtpCodeHash(
    activeRecord.codeHash,
    normalizedPhone,
    purpose,
    normalizedCode,
    deps?.secret ?? env.AUTH_SECRET,
  );

  if (!matches) {
    await repo.incrementAttempts(activeRecord.id);
    const failure = await recordFailedAuthAttempt(lockIdentifier, store);
    if (
      failure.lockedNow ||
      activeRecord.attempts + 1 >= activeRecord.maxAttempts
    ) {
      return { ok: false, errorCode: "MAX_ATTEMPTS_EXCEEDED" };
    }
    return { ok: false, errorCode: "OTP_INVALID" };
  }

  // مصرف اتمیک برای جلوگیری کامل از Race Condition در دو درخواست هم‌زمان
  const consumed = await repo.consumeAtomically(activeRecord.id, now);
  if (!consumed) {
    return { ok: false, errorCode: "OTP_EXPIRED_OR_NOT_FOUND" };
  }

  await clearFailedAuthAttempts(lockIdentifier, store);
  return {
    ok: true,
    normalizedPhone,
  };
}
