import { describe, expect, it } from "vitest";
import { InMemoryRedisStore, parseRedisConnectionOptions } from "./client";
import { acquireDistributedLock, withDistributedLock } from "./locks";
import {
  checkOtpRequestRateLimit,
  clearFailedAuthAttempts,
  isAuthIdentifierLocked,
  recordFailedAuthAttempt,
} from "./rate-limit";
import {
  syncUserAuthStateToRedis,
  verifyLiveSessionState,
} from "./user-state";

describe("Redis connection parser, rate limiting, locks, and live session state", () => {
  it("parses Redis URLs with credentials, custom port, DB index, and TLS", () => {
    const parsed = parseRedisConnectionOptions(
      "rediss://default:s3cr3t@redis.kokam.ir:6380/2",
    );
    expect(parsed).toEqual({
      host: "redis.kokam.ir",
      port: 6380,
      username: "default",
      password: "s3cr3t",
      db: 2,
      tls: {},
      maxRetriesPerRequest: null,
    });
  });

  it("enforces OTP phone cooldown, 15-minute phone limit, and IP limit", async () => {
    let now = 1_700_000_000_000;
    const store = new InMemoryRedisStore(() => now);

    // First OTP request succeeds
    const first = await checkOtpRequestRateLimit(
      "09121234567",
      "185.10.20.30",
      store,
    );
    expect(first.allowed).toBe(true);

    // Immediate second request within 60s hits cooldown
    const second = await checkOtpRequestRateLimit(
      "09121234567",
      "185.10.20.30",
      store,
    );
    expect(second.allowed).toBe(false);
    expect(second.reason).toBe("PHONE_COOLDOWN");
    expect(second.retryAfterSeconds).toBe(60);

    // Advance 61s four more times (total 5 allowed within 15m)
    for (let i = 0; i < 4; i += 1) {
      now += 61_000;
      const res = await checkOtpRequestRateLimit(
        "09121234567",
        "185.10.20.30",
        store,
      );
      expect(res.allowed).toBe(true);
    }

    // 6th request within 15 minutes hits PHONE_WINDOW_EXCEEDED
    now += 61_000;
    const sixth = await checkOtpRequestRateLimit(
      "09121234567",
      "185.10.20.30",
      store,
    );
    expect(sixth.allowed).toBe(false);
    expect(sixth.reason).toBe("PHONE_WINDOW_EXCEEDED");
  });

  it("locks out authentication identifier after 5 failed attempts and clears on reset", async () => {
    const store = new InMemoryRedisStore();
    const id = "09129998877";

    for (let i = 1; i <= 4; i += 1) {
      const attempt = await recordFailedAuthAttempt(id, store);
      expect(attempt.lockedNow).toBe(false);
    }

    const fifth = await recordFailedAuthAttempt(id, store);
    expect(fifth.lockedNow).toBe(true);

    const status = await isAuthIdentifierLocked(id, store);
    expect(status.locked).toBe(true);

    await clearFailedAuthAttempts(id, store);
    const cleared = await isAuthIdentifierLocked(id, store);
    expect(cleared.locked).toBe(false);
  });

  it("prevents concurrent execution with distributed locks and protects lock ownership", async () => {
    let now = 1_700_000_000_000;
    const store = new InMemoryRedisStore(() => now);

    const lockA = await acquireDistributedLock("payment:auth-1", 5_000, store);
    expect(lockA).not.toBeNull();

    const concurrent = await withDistributedLock(
      "payment:auth-1",
      5_000,
      async () => "should-not-run",
      store,
    );
    expect(concurrent.executed).toBe(false);

    // Simulate lockA expiring and lockB acquiring the same key
    now += 6_000;
    const lockB = await acquireDistributedLock("payment:auth-1", 5_000, store);
    expect(lockB).not.toBeNull();

    // Expired lockA must NOT be able to release lockB!
    const releasedByExpiredOwner = await lockA?.release();
    expect(releasedByExpiredOwner).toBe(false);
    expect(await lockB?.release()).toBe(true);
  });

  it("immediately invalidates session when user is banned or sessionVersion increments in Redis", async () => {
    const store = new InMemoryRedisStore();
    await syncUserAuthStateToRedis(
      {
        userId: "user-1",
        role: "CUSTOMER",
        isBanned: false,
        sessionVersion: 1,
      },
      store,
    );

    const ok = await verifyLiveSessionState(
      { userId: "user-1", sessionVersion: 1 },
      { store },
    );
    expect(ok).toEqual({ valid: true, liveRole: "CUSTOMER" });

    // Admin bans user immediately
    await syncUserAuthStateToRedis(
      {
        userId: "user-1",
        role: "CUSTOMER",
        isBanned: true,
        sessionVersion: 2,
      },
      store,
    );

    const banned = await verifyLiveSessionState(
      { userId: "user-1", sessionVersion: 1 },
      { store },
    );
    expect(banned).toEqual({ valid: false, reason: "BANNED" });
  });
});
