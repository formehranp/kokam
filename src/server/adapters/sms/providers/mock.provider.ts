import { randomUUID } from "node:crypto";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import type {
  SendOtpSmsInput,
  SendSmsInput,
  SendSmsResult,
  SmsProvider,
} from "../types";

export class MockSmsProvider implements SmsProvider {
  readonly driver = "MOCK" as const;

  async sendSms(input: SendSmsInput): Promise<SendSmsResult> {
    const id = `mock-${randomUUID()}`;
    logger.info(
      {
        provider: this.driver,
        recipientPhone: input.recipientPhone,
        messageLength: input.message.length,
        providerMessageId: id,
      },
      "ارسال پیامک شبیه‌سازی‌شده (Mock)",
    );
    return {
      success: true,
      providerMessageId: id,
      deliveryStatus: "DELIVERED_MOCK",
      costRial: 0n,
    };
  }

  async sendOtp(input: SendOtpSmsInput): Promise<SendSmsResult> {
    const id = `mock-otp-${randomUUID()}`;
    logger.info(
      {
        provider: this.driver,
        recipientPhone: input.recipientPhone,
        providerMessageId: id,
        ...(env.NODE_ENV === "development" ? { devOtpPreview: input.code } : {}),
      },
      "ارسال کد OTP شبیه‌سازی‌شده (Mock)",
    );
    return {
      success: true,
      providerMessageId: id,
      deliveryStatus: "DELIVERED_MOCK",
      costRial: 0n,
    };
  }

  async getCreditBalance(): Promise<bigint | null> {
    return 100_000_000n;
  }
}
