import { NextResponse } from "next/server";
import { prisma } from "@/server/db/prisma";
import { getRedisClient } from "@/server/redis/client";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  const checks = {
    database: false,
    redis: false,
  };

  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.database = true;
  } catch {
    checks.database = false;
  }

  try {
    const redis = getRedisClient();
    const pong = await redis.ping();
    checks.redis = pong === "PONG";
  } catch {
    checks.redis = false;
  }

  const healthy = checks.database && checks.redis;

  return NextResponse.json(
    {
      status: healthy ? "ok" : "degraded",
      service: "kokam-app",
      checks,
      timestamp: new Date().toISOString(),
    },
    { status: healthy ? 200 : 503 },
  );
}
