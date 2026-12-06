import { z } from "zod";

const serverEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_SITE_NAME: z.string().min(1).default("فروشگاه کوکام"),
  DATABASE_URL: z
    .string()
    .min(1)
    .default("postgresql://kokam:kokam_secret@localhost:5432/kokam_db"),
  REDIS_URL: z.string().min(1).default("redis://localhost:6379"),
  AUTH_SECRET: z
    .string()
    .min(32)
    .default("dev-only-auth-secret-minimum-32-chars-required"),
  APP_ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, "کلید رمزنگاری باید ۶۴ کاراکتر هگز (۳۲ بایت) باشد")
    .default(
      "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
    ),
  STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
  STORAGE_LOCAL_DIR: z.string().min(1).default("./public/uploads"),
  STORAGE_PUBLIC_BASE_URL: z.string().min(1).default("/uploads"),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default("ir-thr-at1"),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  ORDER_RESERVATION_TTL_MINUTES: z.coerce.number().int().positive().default(15),
  ZARINPAL_SANDBOX: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  LOG_LEVEL: z
    .enum(["trace", "debug", "info", "warn", "error", "fatal"])
    .default("info"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

function parseEnv(): ServerEnv {
  const isProdRuntime =
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PHASE !== "phase-production-build";

  if (isProdRuntime) {
    const missingProdSecrets: string[] = [];
    if (!process.env.DATABASE_URL) missingProdSecrets.push("DATABASE_URL");
    if (!process.env.REDIS_URL) missingProdSecrets.push("REDIS_URL");
    if (
      !process.env.AUTH_SECRET ||
      process.env.AUTH_SECRET.startsWith("dev-only-") ||
      process.env.AUTH_SECRET.startsWith("replace-with-")
    ) {
      missingProdSecrets.push("AUTH_SECRET (مقدار پیش‌فرض/نمونه در پروداکشن غیرمجاز است)");
    }
    if (
      !process.env.APP_ENCRYPTION_KEY ||
      process.env.APP_ENCRYPTION_KEY.toLowerCase() ===
        "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
    ) {
      missingProdSecrets.push(
        "APP_ENCRYPTION_KEY (کلید نمونه در پروداکشن غیرمجاز است)",
      );
    }
    if (missingProdSecrets.length > 0) {
      throw new Error(
        `متغیرهای محیطی اجباری در محیط عملیاتی تنظیم نشده‌اند یا ناامن هستند: ${missingProdSecrets.join(", ")}`,
      );
    }
  }

  return serverEnvSchema.parse(process.env);
}

export const env: ServerEnv = parseEnv();
