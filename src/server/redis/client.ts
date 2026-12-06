import Redis from "ioredis";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

export interface ParsedRedisConnection {
  host: string;
  port: number;
  username?: string;
  password?: string;
  db: number;
  tls?: Record<string, unknown>;
  maxRetriesPerRequest: null;
}

/**
 * استخراج تنظیمات اتصال استاندارد از REDIS_URL برای استفاده یکسان در ioredis و BullMQ.
 */
export function parseRedisConnectionOptions(
  redisUrl: string = env.REDIS_URL,
): ParsedRedisConnection {
  const parsed = new URL(redisUrl);
  const dbSegment = parsed.pathname.replace(/^\//, "");
  const db = dbSegment ? Number.parseInt(dbSegment, 10) : 0;

  const options: ParsedRedisConnection = {
    host: parsed.hostname || "localhost",
    port: parsed.port ? Number.parseInt(parsed.port, 10) : 6379,
    db: Number.isNaN(db) ? 0 : db,
    maxRetriesPerRequest: null,
  };

  if (parsed.username) {
    options.username = decodeURIComponent(parsed.username);
  }
  if (parsed.password) {
    options.password = decodeURIComponent(parsed.password);
  }
  if (parsed.protocol === "rediss:") {
    options.tls = {};
  }

  return options;
}

/**
 * رابط انتزاعی عملیات اتمیک کلید-مقدار تا منطق قفل، Rate Limit و کش نشست
 * هم روی Redis واقعی (با اسکریپت‌های اتمیک Lua) و هم در تست‌های واحد ایزوله اجرا شود.
 */
export interface RedisAtomicStore {
  get(key: string): Promise<string | null>;
  setPx(key: string, value: string, ttlMs: number): Promise<void>;
  setNxPx(key: string, value: string, ttlMs: number): Promise<boolean>;
  del(key: string): Promise<number>;
  incrWithTtlPx(
    key: string,
    windowMs: number,
  ): Promise<{ count: number; ttlMs: number }>;
  compareAndDelete(key: string, expectedValue: string): Promise<boolean>;
}

const LUA_INCR_WITH_TTL = `
local current = redis.call("INCR", KEYS[1])
if current == 1 then
  redis.call("PEXPIRE", KEYS[1], ARGV[1])
end
local ttl = redis.call("PTTL", KEYS[1])
if ttl < 0 then
  redis.call("PEXPIRE", KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return {current, ttl}
`;

const LUA_COMPARE_AND_DELETE = `
if redis.call("GET", KEYS[1]) == ARGV[1] then
  return redis.call("DEL", KEYS[1])
else
  return 0
end
`;

export class IoRedisAtomicStore implements RedisAtomicStore {
  constructor(private readonly client: Redis) {}

  async get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  async setPx(key: string, value: string, ttlMs: number): Promise<void> {
    await this.client.set(key, value, "PX", ttlMs);
  }

  async setNxPx(key: string, value: string, ttlMs: number): Promise<boolean> {
    const res = await this.client.set(key, value, "PX", ttlMs, "NX");
    return res === "OK";
  }

  async del(key: string): Promise<number> {
    return this.client.del(key);
  }

  async incrWithTtlPx(
    key: string,
    windowMs: number,
  ): Promise<{ count: number; ttlMs: number }> {
    const raw = (await this.client.eval(
      LUA_INCR_WITH_TTL,
      1,
      key,
      String(windowMs),
    )) as [number, number];
    return {
      count: Number(raw[0]),
      ttlMs: Math.max(1, Number(raw[1])),
    };
  }

  async compareAndDelete(key: string, expectedValue: string): Promise<boolean> {
    const deleted = await this.client.eval(
      LUA_COMPARE_AND_DELETE,
      1,
      key,
      expectedValue,
    );
    return Number(deleted) === 1;
  }
}

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

/**
 * پیاده‌سازی درون‌حافظه‌ای دقیق برای تست‌های واحد سریع و بدون وابستگی به پروسس خارجی.
 */
export class InMemoryRedisStore implements RedisAtomicStore {
  private readonly map = new Map<string, MemoryEntry>();
  private nowFn: () => number;

  constructor(nowFn: () => number = () => Date.now()) {
    this.nowFn = nowFn;
  }

  private readEntry(key: string): MemoryEntry | null {
    const entry = this.map.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= this.nowFn()) {
      this.map.delete(key);
      return null;
    }
    return entry;
  }

  async get(key: string): Promise<string | null> {
    return this.readEntry(key)?.value ?? null;
  }

  async setPx(key: string, value: string, ttlMs: number): Promise<void> {
    this.map.set(key, { value, expiresAt: this.nowFn() + ttlMs });
  }

  async setNxPx(key: string, value: string, ttlMs: number): Promise<boolean> {
    if (this.readEntry(key) !== null) {
      return false;
    }
    this.map.set(key, { value, expiresAt: this.nowFn() + ttlMs });
    return true;
  }

  async del(key: string): Promise<number> {
    const existed = this.readEntry(key) !== null;
    this.map.delete(key);
    return existed ? 1 : 0;
  }

  async incrWithTtlPx(
    key: string,
    windowMs: number,
  ): Promise<{ count: number; ttlMs: number }> {
    const now = this.nowFn();
    const existing = this.readEntry(key);
    if (!existing) {
      const expiresAt = now + windowMs;
      this.map.set(key, { value: "1", expiresAt });
      return { count: 1, ttlMs: windowMs };
    }
    const nextCount = Number.parseInt(existing.value, 10) + 1;
    existing.value = String(nextCount);
    return {
      count: nextCount,
      ttlMs: Math.max(1, existing.expiresAt - now),
    };
  }

  async compareAndDelete(key: string, expectedValue: string): Promise<boolean> {
    const existing = this.readEntry(key);
    if (!existing || existing.value !== expectedValue) {
      return false;
    }
    this.map.delete(key);
    return true;
  }
}

const globalForRedis = globalThis as unknown as {
  redisClient: Redis | undefined;
  redisStore: RedisAtomicStore | undefined;
};

export function getRedisClient(): Redis {
  if (!globalForRedis.redisClient) {
    const client = new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      lazyConnect: true,
    });
    client.on("error", (err: Error) => {
      logger.warn({ err: err.message }, "خطای اتصال کلاینت Redis");
    });
    globalForRedis.redisClient = client;
  }
  return globalForRedis.redisClient;
}

export function getRedisStore(): RedisAtomicStore {
  if (!globalForRedis.redisStore) {
    globalForRedis.redisStore = new IoRedisAtomicStore(getRedisClient());
  }
  return globalForRedis.redisStore;
}
