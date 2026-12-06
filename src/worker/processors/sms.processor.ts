import type { Job } from "bullmq";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { decryptSecret } from "@/lib/security/crypto";
import {
  executeSmsDelivery,
  type SmsLogWriter,
} from "@/server/adapters/sms/sms.service";
import { renderSmsTemplate } from "@/server/adapters/sms/template";
import type {
  SendSmsResult,
  SmsProvider,
  SmsQueueJobData,
} from "@/server/adapters/sms/types";

export async function processSmsJob(
  job: Pick<Job<SmsQueueJobData>, "id" | "name" | "data" | "attemptsMade">,
  deps?: {
    provider?: SmsProvider;
    logWriter?: SmsLogWriter;
    encryptionKeyHex?: string;
  },
): Promise<SendSmsResult> {
  const keyHex = deps?.encryptionKeyHex ?? env.APP_ENCRYPTION_KEY;
  let hydratedMessage = job.data.messageBody;

  if (job.data.encryptedOtpCode && hydratedMessage.includes("{code}")) {
    const plainCode = decryptSecret(job.data.encryptedOtpCode, keyHex);
    hydratedMessage = renderSmsTemplate(hydratedMessage, { code: plainCode });
  }

  logger.info(
    {
      jobId: job.id,
      jobName: job.name,
      eventKey: job.data.eventKey,
      attempt: job.attemptsMade + 1,
    },
    "شروع پردازش پیامک در سرویس Worker",
  );

  return executeSmsDelivery(
    {
      ...job.data,
      messageBody: hydratedMessage,
    },
    deps,
  );
}
