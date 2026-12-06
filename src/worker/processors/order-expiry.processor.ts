import type { Job } from "bullmq";
import { logger } from "@/lib/logger";
import { releaseExpiredOrCancelledOrder } from "@/server/modules/orders/orders.service";
import type { OrderExpiryJobData } from "@/server/queues/queues";

export async function processOrderExpiryJob(
  job: Pick<Job<OrderExpiryJobData>, "id" | "data">,
): Promise<{ released: boolean }> {
  logger.info(
    { jobId: job.id, orderId: job.data.orderId },
    "بررسی انقضای مهلت پرداخت سفارش در سرویس Worker",
  );

  const released = await releaseExpiredOrCancelledOrder(
    job.data.orderId,
    "اتمام مهلت پرداخت آنلاین (آزادسازی خودکار موجودی)",
  );

  return { released };
}
