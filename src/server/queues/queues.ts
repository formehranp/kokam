import { Queue } from "bullmq";
import type { SmsEventKey } from "@/generated/prisma/enums";
import { env } from "@/lib/env";
import { encryptSecret } from "@/lib/security/crypto";
import {
  DEFAULT_SMS_TEMPLATES,
  renderSmsTemplate,
} from "@/server/adapters/sms/template";
import type { SmsQueueJobData } from "@/server/adapters/sms/types";
import { prisma } from "@/server/db/prisma";
import { parseRedisConnectionOptions } from "@/server/redis/client";

export const SMS_QUEUE_NAME = "sms-queue";
export const ORDER_EXPIRY_QUEUE_NAME = "order-expiry-queue";
export const NOTIFICATION_QUEUE_NAME = "notification-queue";

export interface OrderExpiryJobData {
  orderId: string;
}

const globalForQueues = globalThis as unknown as {
  smsQueue: Queue<SmsQueueJobData> | undefined;
  orderExpiryQueue: Queue<OrderExpiryJobData> | undefined;
};

export function getOrderExpiryQueue(): Queue<OrderExpiryJobData> {
  if (!globalForQueues.orderExpiryQueue) {
    globalForQueues.orderExpiryQueue = new Queue<OrderExpiryJobData>(
      ORDER_EXPIRY_QUEUE_NAME,
      {
        connection: parseRedisConnectionOptions(env.REDIS_URL),
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: "exponential", delay: 5_000 },
          removeOnComplete: 1_000,
          removeOnFail: 2_000,
        },
      },
    );
  }
  return globalForQueues.orderExpiryQueue;
}

export async function scheduleOrderExpiryJob(
  orderId: string,
  delayMs: number,
): Promise<void> {
  await getOrderExpiryQueue().add(
    `expire-${orderId}`,
    { orderId },
    {
      delay: Math.max(60_000, delayMs),
      jobId: `order-expiry-${orderId}`,
    },
  );
}

export function getSmsQueue(): Queue<SmsQueueJobData> {
  if (!globalForQueues.smsQueue) {
    globalForQueues.smsQueue = new Queue<SmsQueueJobData>(SMS_QUEUE_NAME, {
      connection: parseRedisConnectionOptions(env.REDIS_URL),
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: "exponential",
          delay: 2_000,
        },
        removeOnComplete: 1_000,
        removeOnFail: 5_000,
      },
    });
  }
  return globalForQueues.smsQueue;
}

export async function resolveSmsEventTemplate(
  eventKey: SmsEventKey,
): Promise<{ bodyTemplate: string; providerTemplateCode?: string; isActive: boolean }> {
  try {
    const dbTemplate = await prisma.smsTemplate.findUnique({
      where: { eventKey },
    });
    if (dbTemplate) {
      return {
        bodyTemplate: dbTemplate.bodyTemplate,
        providerTemplateCode: dbTemplate.providerTemplateCode ?? undefined,
        isActive: dbTemplate.isActive,
      };
    }
  } catch {
    // در صورت عدم دسترسی موقت یا محیط بدون مایگریشن، از قالب پیش‌فرض استفاده می‌شود
  }

  return {
    bodyTemplate: DEFAULT_SMS_TEMPLATES[eventKey],
    isActive: true,
  };
}

/**
 * افزودن کد OTP به صف پیامک BullMQ با رمزنگاری AES-256-GCM روی کد تا در Redis به صورت آشکار ذخیره نشود.
 */
export async function enqueueOtpSmsJob(params: {
  recipientPhone: string;
  otpCode: string;
  enqueueFn?: (data: SmsQueueJobData) => Promise<void>;
}): Promise<void> {
  const templateInfo = await resolveSmsEventTemplate("OTP_LOGIN");
  const renderedBody = renderSmsTemplate(templateInfo.bodyTemplate, {
    code: params.otpCode,
  });
  const maskedBody = renderSmsTemplate(templateInfo.bodyTemplate, {
    code: "******",
  });

  const payload: SmsQueueJobData = {
    recipientPhone: params.recipientPhone,
    eventKey: "OTP_LOGIN",
    // در صورت نیاز به متن fallback، هنگام پردازش در worker جایگذاری می‌شود؛ در صف فقط متن ماسک‌شده می‌نشیند
    messageBody: maskedBody,
    encryptedOtpCode: encryptSecret(params.otpCode, env.APP_ENCRYPTION_KEY),
    providerTemplateCode: templateInfo.providerTemplateCode,
  };

  if (params.enqueueFn) {
    await params.enqueueFn({
      ...payload,
      messageBody: renderedBody.split(params.otpCode).join("{code}"),
    });
    return;
  }

  await getSmsQueue().add("send-otp", {
    ...payload,
    messageBody: renderedBody.split(params.otpCode).join("{code}"),
  });
}

export async function enqueueEventSmsJob(params: {
  recipientPhone: string;
  eventKey: Exclude<SmsEventKey, "OTP_LOGIN">;
  variables: Record<string, string | number>;
  delayMs?: number;
}): Promise<void> {
  const templateInfo = await resolveSmsEventTemplate(params.eventKey);
  if (!templateInfo.isActive) {
    return;
  }

  const renderedBody = renderSmsTemplate(
    templateInfo.bodyTemplate,
    params.variables,
  );

  await getSmsQueue().add(
    `event-${params.eventKey.toLowerCase()}`,
    {
      recipientPhone: params.recipientPhone,
      eventKey: params.eventKey,
      messageBody: renderedBody,
      providerTemplateCode: templateInfo.providerTemplateCode,
    },
    params.delayMs ? { delay: params.delayMs } : undefined,
  );
}
