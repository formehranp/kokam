import type { PaymentGatewayDriver } from "@/generated/prisma/enums";
import { env } from "@/lib/env";
import { decryptSecret } from "@/lib/security/crypto";
import { prisma } from "@/server/db/prisma";
import { type PaymentGateway, zarinpalCredentialsSchema } from "./types";
import { ZarinpalGateway } from "./zarinpal.provider";

export async function resolvePaymentGateway(
  driver: PaymentGatewayDriver = "ZARINPAL",
): Promise<PaymentGateway> {
  const config = await prisma.paymentGatewayConfig
    .findUnique({ where: { driver } })
    .catch(() => null);

  if (config && config.isActive) {
    const decrypted = decryptSecret(
      config.encryptedCredentials,
      env.APP_ENCRYPTION_KEY,
    );
    const parsedRaw: unknown = JSON.parse(decrypted);

    if (driver === "ZARINPAL") {
      const creds = zarinpalCredentialsSchema.parse(parsedRaw);
      return new ZarinpalGateway(creds.merchantId, config.isSandbox);
    }
  }

  // در محیط توسعه/Sandbox در صورت نبود رکورد دیتابیس، زرین‌پال Sandbox با شناسه تستی راه‌اندازی می‌شود
  if (driver === "ZARINPAL" && (env.ZARINPAL_SANDBOX || env.NODE_ENV !== "production")) {
    return new ZarinpalGateway("00000000-0000-0000-0000-000000000000", true);
  }

  throw new Error(`درگاه پرداخت ${driver} پیکربندی یا فعال نشده است.`);
}
