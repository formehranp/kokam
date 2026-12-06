import "dotenv/config";
import { Worker } from "bullmq";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import type { SmsQueueJobData } from "@/server/adapters/sms/types";
import { prisma } from "@/server/db/prisma";
import {
  ORDER_EXPIRY_QUEUE_NAME,
  type OrderExpiryJobData,
  SMS_QUEUE_NAME,
} from "@/server/queues/queues";
import { parseRedisConnectionOptions } from "@/server/redis/client";
import { processOrderExpiryJob } from "./processors/order-expiry.processor";
import { processSmsJob } from "./processors/sms.processor";

async function startWorkers(): Promise<void> {
  const connection = parseRedisConnectionOptions(env.REDIS_URL);

  const smsWorker = new Worker<SmsQueueJobData>(
    SMS_QUEUE_NAME,
    async (job) => processSmsJob(job),
    {
      connection,
      concurrency: 5,
    },
  );

  const orderExpiryWorker = new Worker<OrderExpiryJobData>(
    ORDER_EXPIRY_QUEUE_NAME,
    async (job) => processOrderExpiryJob(job),
    {
      connection,
      concurrency: 3,
    },
  );

  smsWorker.on("completed", (job) => {
    logger.info(
      { jobId: job.id, eventKey: job.data.eventKey },
      "پیامک در صف BullMQ با موفقیت ارسال شد",
    );
  });

  smsWorker.on("failed", (job, err) => {
    logger.error(
      {
        jobId: job?.id,
        eventKey: job?.data.eventKey,
        attemptsMade: job?.attemptsMade,
        err: err.message,
      },
      "خطا در پردازش پیامک در صف BullMQ",
    );
  });

  orderExpiryWorker.on("completed", (job, result) => {
    logger.info(
      { jobId: job.id, orderId: job.data.orderId, released: result.released },
      "بررسی انقضای سفارش تکمیل شد",
    );
  });

  logger.info(
    { queues: [SMS_QUEUE_NAME, ORDER_EXPIRY_QUEUE_NAME] },
    "سرویس مستقل Worker کوکام راه‌اندازی شد و آماده پردازش صف‌هاست",
  );

  let shuttingDown = false;
  const gracefulShutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "سیگنال توقف دریافت شد؛ در حال بستن ایمن Worker...");
    try {
      await Promise.all([smsWorker.close(), orderExpiryWorker.close()]);
      await prisma.$disconnect();
      logger.info("سرویس Worker به صورت ایمن متوقف شد");
      process.exit(0);
    } catch (err) {
      logger.error(
        { err: err instanceof Error ? err.message : String(err) },
        "خطا هنگام خاموشی سرویس Worker",
      );
      process.exit(1);
    }
  };

  process.on("SIGINT", () => {
    void gracefulShutdown("SIGINT");
  });
  process.on("SIGTERM", () => {
    void gracefulShutdown("SIGTERM");
  });
}

void startWorkers();
