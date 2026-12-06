import type { SmsProviderDriver } from "@/generated/prisma/enums";
import { env } from "@/lib/env";
import { decryptSecret } from "@/lib/security/crypto";
import { prisma } from "@/server/db/prisma";
import { GhasedakSmsProvider } from "./providers/ghasedak.provider";
import { KavenegarSmsProvider } from "./providers/kavenegar.provider";
import { MelipayamakSmsProvider } from "./providers/melipayamak.provider";
import { MockSmsProvider } from "./providers/mock.provider";
import { SmsIrProvider } from "./providers/sms-ir.provider";
import { maskOtpInMessage } from "./template";
import {
  ghasedakCredentialsSchema,
  kavenegarCredentialsSchema,
  melipayamakCredentialsSchema,
  type SendSmsResult,
  smsIrCredentialsSchema,
  type SmsProvider,
  type SmsQueueJobData,
} from "./types";

export interface StoredSmsConfigRecord {
  driver: SmsProviderDriver;
  encryptedCredentials: string;
  senderLine?: string | null;
}

/**
 * ساخت نمونه SmsProvider از رکورد رمزنگاری‌شده دیتابیس (AES-256-GCM).
 */
export function instantiateSmsProviderFromConfig(
  record: StoredSmsConfigRecord,
  encryptionKeyHex: string = env.APP_ENCRYPTION_KEY,
  fetchFn?: typeof fetch,
): SmsProvider {
  if (record.driver === "MOCK") {
    return new MockSmsProvider();
  }

  const decryptedJson = decryptSecret(
    record.encryptedCredentials,
    encryptionKeyHex,
  );
  const parsedRaw: unknown = JSON.parse(decryptedJson);

  switch (record.driver) {
    case "KAVENEGAR": {
      const creds = kavenegarCredentialsSchema.parse(parsedRaw);
      return new KavenegarSmsProvider(
        {
          ...creds,
          senderLine: record.senderLine ?? creds.senderLine,
        },
        fetchFn,
      );
    }
    case "MELIPAYAMAK": {
      const creds = melipayamakCredentialsSchema.parse(parsedRaw);
      return new MelipayamakSmsProvider(
        {
          ...creds,
          senderLine: record.senderLine ?? creds.senderLine,
        },
        fetchFn,
      );
    }
    case "SMS_IR": {
      const creds = smsIrCredentialsSchema.parse(parsedRaw);
      return new SmsIrProvider(
        {
          ...creds,
          senderLine: record.senderLine ?? creds.senderLine,
        },
        fetchFn,
      );
    }
    case "GHASEDAK": {
      const creds = ghasedakCredentialsSchema.parse(parsedRaw);
      return new GhasedakSmsProvider(
        {
          ...creds,
          senderLine: record.senderLine ?? creds.senderLine,
        },
        fetchFn,
      );
    }
  }
}

export async function resolveActiveSmsProvider(): Promise<SmsProvider> {
  const activeConfig = await prisma.smsProviderConfig.findFirst({
    where: { isActive: true },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
  });

  if (!activeConfig) {
    if (env.NODE_ENV === "production") {
      throw new Error(
        "هیچ پنل پیامکی فعالی در تنظیمات فروشگاه ثبت نشده است",
      );
    }
    return new MockSmsProvider();
  }

  return instantiateSmsProviderFromConfig(activeConfig);
}

export interface SmsLogWriter {
  writeLog(entry: {
    providerDriver: SmsProviderDriver;
    recipientPhone: string;
    eventKey?: SmsQueueJobData["eventKey"];
    campaignId?: string;
    messageBody: string;
    providerMessageId?: string;
    deliveryStatus: string;
    costRial?: bigint;
    errorMessage?: string;
  }): Promise<void>;
}

const defaultSmsLogWriter: SmsLogWriter = {
  async writeLog(entry) {
    await prisma.smsLog.create({
      data: {
        providerDriver: entry.providerDriver,
        recipientPhone: entry.recipientPhone,
        eventKey: entry.eventKey,
        campaignId: entry.campaignId,
        messageBody: entry.messageBody,
        providerMessageId: entry.providerMessageId,
        deliveryStatus: entry.deliveryStatus,
        costRial: entry.costRial,
        errorMessage: entry.errorMessage,
      },
    });
  },
};

/**
 * ارسال واقعی پیامک از طریق درایور فعال و ثبت لاگ تحویل در دیتابیس (با ماسک کردن کد OTP در متن لاگ).
 */
export async function executeSmsDelivery(
  jobData: SmsQueueJobData,
  options?: {
    provider?: SmsProvider;
    logWriter?: SmsLogWriter;
    encryptionKeyHex?: string;
  },
): Promise<SendSmsResult> {
  const provider = options?.provider ?? (await resolveActiveSmsProvider());
  const logWriter = options?.logWriter ?? defaultSmsLogWriter;
  const keyHex = options?.encryptionKeyHex ?? env.APP_ENCRYPTION_KEY;

  const plainOtpCode = jobData.encryptedOtpCode
    ? decryptSecret(jobData.encryptedOtpCode, keyHex)
    : undefined;

  const sendResult = plainOtpCode
    ? await provider.sendOtp({
        recipientPhone: jobData.recipientPhone,
        code: plainOtpCode,
        fallbackMessage: jobData.messageBody,
        templateCode: jobData.providerTemplateCode,
      })
    : await provider.sendSms({
        recipientPhone: jobData.recipientPhone,
        message: jobData.messageBody,
      });

  const safeBodyForLog = maskOtpInMessage(jobData.messageBody, plainOtpCode);

  await logWriter.writeLog({
    providerDriver: provider.driver,
    recipientPhone: jobData.recipientPhone,
    eventKey: jobData.eventKey,
    campaignId: jobData.campaignId,
    messageBody: safeBodyForLog,
    providerMessageId: sendResult.providerMessageId,
    deliveryStatus: sendResult.deliveryStatus,
    costRial: sendResult.costRial,
    errorMessage: sendResult.errorMessage,
  });

  if (!sendResult.success) {
    throw new Error(
      sendResult.errorMessage ?? `ارسال پیامک از طریق ${provider.driver} ناموفق بود`,
    );
  }

  return sendResult;
}
