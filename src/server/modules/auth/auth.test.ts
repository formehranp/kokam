import { describe, expect, it } from "vitest";
import type { OtpPurpose } from "@/generated/prisma/enums";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import { InMemoryRedisStore } from "@/server/redis/client";
import {
  OTP_MAX_ATTEMPTS,
  type OtpRecord,
  type OtpRepository,
  requestOtpCode,
  verifyAndConsumeOtp,
} from "./otp.service";
import { hashPassword, verifyPassword } from "./password.service";

class InMemoryOtpRepo implements OtpRepository {
  private records: OtpRecord[] = [];
  private seq = 1;

  async invalidateActiveCodes(
    phone: string,
    purpose: OtpPurpose,
    now: Date,
  ): Promise<void> {
    for (const r of this.records) {
      if (
        r.phone === phone &&
        r.purpose === purpose &&
        r.consumedAt === null &&
        r.expiresAt > now
      ) {
        r.consumedAt = now;
      }
    }
  }

  async createOtp(data: {
    phone: string;
    codeHash: string;
    purpose: OtpPurpose;
    maxAttempts: number;
    ipAddress?: string;
    expiresAt: Date;
  }): Promise<OtpRecord> {
    const rec: OtpRecord = {
      id: `otp-${this.seq++}`,
      phone: data.phone,
      codeHash: data.codeHash,
      purpose: data.purpose,
      attempts: 0,
      maxAttempts: data.maxAttempts,
      expiresAt: data.expiresAt,
      consumedAt: null,
    };
    this.records.push(rec);
    return rec;
  }

  async findLatestActiveOtp(
    phone: string,
    purpose: OtpPurpose,
    now: Date,
  ): Promise<OtpRecord | null> {
    const matching = this.records.filter(
      (r) =>
        r.phone === phone &&
        r.purpose === purpose &&
        r.consumedAt === null &&
        r.expiresAt > now,
    );
    return matching[matching.length - 1] ?? null;
  }

  async incrementAttempts(id: string): Promise<void> {
    const found = this.records.find((r) => r.id === id);
    if (found) {
      found.attempts += 1;
    }
  }

  async consumeAtomically(id: string, now: Date): Promise<boolean> {
    const found = this.records.find(
      (r) =>
        r.id === id &&
        r.consumedAt === null &&
        r.expiresAt > now &&
        r.attempts < OTP_MAX_ATTEMPTS,
    );
    if (!found) {
      return false;
    }
    found.consumedAt = now;
    return true;
  }
}

describe("Phase 1 authentication: Argon2id, OTP lifecycle, atomic consumption, and CSRF", () => {
  it("hashes and verifies admin passwords with Argon2id and handles missing hash safely", async () => {
    const hash = await hashPassword("StrongPass!1405");
    expect(hash).toContain("$argon2id$");
    expect(await verifyPassword("StrongPass!1405", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword123", hash)).toBe(false);
    expect(await verifyPassword("AnyPassword123", null)).toBe(false);
  });

  it("issues 6-digit OTP, verifies Persian-digit submission within 2m, and blocks replay/double-submit", async () => {
    const nowMs = 1_700_000_000_000;
    const repo = new InMemoryOtpRepo();
    const redisStore = new InMemoryRedisStore(() => nowMs);
    let capturedCode = "";

    const reqRes = await requestOtpCode(
      {
        rawPhone: "۰۹۱۲ ۳۴۵ ۶۷۸۹",
        ipAddress: "5.160.10.20",
      },
      {
        repo,
        redisStore,
        now: () => new Date(nowMs),
        secret: "test-hmac-secret-32-chars-minimum!!",
        async enqueueSms({ otpCode }) {
          capturedCode = otpCode;
        },
      },
    );

    expect(reqRes.ok).toBe(true);
    expect(capturedCode).toMatch(/^\d{6}$/);

    // Verify once -> succeeds
    const verify1 = await verifyAndConsumeOtp(
      {
        rawPhone: "09123456789",
        rawCode: capturedCode,
      },
      {
        repo,
        redisStore,
        now: () => new Date(nowMs + 15_000),
        secret: "test-hmac-secret-32-chars-minimum!!",
      },
    );
    expect(verify1).toEqual({ ok: true, normalizedPhone: "09123456789" });

    // Immediate replay of exact same OTP -> rejected!
    const replay = await verifyAndConsumeOtp(
      {
        rawPhone: "09123456789",
        rawCode: capturedCode,
      },
      {
        repo,
        redisStore,
        now: () => new Date(nowMs + 15_001),
        secret: "test-hmac-secret-32-chars-minimum!!",
      },
    );
    expect(replay.ok).toBe(false);
  });

  it("expires OTP strictly after 2 minutes and locks out after 5 wrong attempts", async () => {
    let nowMs = 1_700_000_000_000;
    const repo = new InMemoryOtpRepo();
    const redisStore = new InMemoryRedisStore(() => nowMs);
    let code = "";

    await requestOtpCode(
      { rawPhone: "09351112233", ipAddress: "5.160.10.21" },
      {
        repo,
        redisStore,
        now: () => new Date(nowMs),
        secret: "test-hmac-secret-32-chars-minimum!!",
        async enqueueSms({ otpCode }) {
          code = otpCode;
        },
      },
    );

    // Advance 2 minutes + 1 second -> expired
    const expired = await verifyAndConsumeOtp(
      { rawPhone: "09351112233", rawCode: code },
      {
        repo,
        redisStore,
        now: () => new Date(nowMs + 121_000),
        secret: "test-hmac-secret-32-chars-minimum!!",
      },
    );
    expect(expired.ok).toBe(false);
    if (!expired.ok) {
      expect(expired.errorCode).toBe("OTP_EXPIRED_OR_NOT_FOUND");
    }

    // Issue fresh OTP after cooldown and submit 5 wrong codes -> locked out
    nowMs += 130_000;
    await requestOtpCode(
      { rawPhone: "09359998877", ipAddress: "5.160.10.22" },
      {
        repo,
        redisStore,
        now: () => new Date(nowMs),
        secret: "test-hmac-secret-32-chars-minimum!!",
        async enqueueSms() {},
      },
    );

    for (let i = 0; i < 5; i += 1) {
      await verifyAndConsumeOtp(
        { rawPhone: "09359998877", rawCode: "000000" },
        {
          repo,
          redisStore,
          now: () => new Date(nowMs + 1_000),
          secret: "test-hmac-secret-32-chars-minimum!!",
        },
      );
    }

    const lockedCheck = await verifyAndConsumeOtp(
      { rawPhone: "09359998877", rawCode: "000000" },
      {
        repo,
        redisStore,
        now: () => new Date(nowMs + 2_000),
        secret: "test-hmac-secret-32-chars-minimum!!",
      },
    );
    expect(lockedCheck.ok).toBe(false);
    if (!lockedCheck.ok) {
      expect(lockedCheck.errorCode).toBe("LOCKED_OUT");
    }
  });

  it("enforces same-origin CSRF protection on mutating requests", () => {
    const legitimateReq = new Request("http://localhost:3000/api/auth/otp/request", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "http://localhost:3000",
      },
    });
    expect(verifySameOriginRequest(legitimateReq)).toBe(true);

    const forgedReq = new Request("http://localhost:3000/api/auth/otp/request", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "https://evil.example.com",
      },
    });
    expect(verifySameOriginRequest(forgedReq)).toBe(false);
  });
});
