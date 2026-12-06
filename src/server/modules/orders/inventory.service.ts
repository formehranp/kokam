import type { Prisma } from "@/generated/prisma/client";

export interface StockReservationLine {
  productId: string;
  variantId: string | null;
  quantity: number;
}

/**
 * رزرو اتمیک موجودی در تراکنش دیتابیس (با چک شرطی موجودی آزاد تا Race Condition رخ ندهد).
 */
export async function reserveInventoryInTx(
  tx: Prisma.TransactionClient,
  lines: readonly StockReservationLine[],
): Promise<void> {
  for (const line of lines) {
    if (line.quantity <= 0) {
      throw new Error("تعداد کالا برای رزرو باید مثبت باشد.");
    }

    if (line.variantId) {
      const affected = await tx.$executeRaw`
        UPDATE "ProductVariant"
        SET "reservedQuantity" = "reservedQuantity" + ${line.quantity}
        WHERE "id" = ${line.variantId}
          AND "isActive" = true
          AND ("stockQuantity" - "reservedQuantity") >= ${line.quantity}
      `;
      if (affected !== 1) {
        throw new Error("موجودی متغیر انتخاب‌شده کافی نیست.");
      }
    } else {
      const product = await tx.product.findUnique({
        where: { id: line.productId },
        select: { trackInventory: true },
      });
      if (!product) {
        throw new Error("محصول یافت نشد.");
      }
      if (!product.trackInventory) {
        continue;
      }
      const affected = await tx.$executeRaw`
        UPDATE "Product"
        SET "reservedQuantity" = "reservedQuantity" + ${line.quantity}
        WHERE "id" = ${line.productId}
          AND "status" = 'PUBLISHED'
          AND ("stockQuantity" - "reservedQuantity") >= ${line.quantity}
      `;
      if (affected !== 1) {
        throw new Error("موجودی کالا در انبار کافی نیست.");
      }
    }
  }
}

/**
 * نهایی‌سازی کسر موجودی پس از تایید موفق پرداخت (کاهش هم‌زمان موجودی فیزیکی و رزروشده + افزایش آمار فروش).
 */
export async function commitReservedInventoryInTx(
  tx: Prisma.TransactionClient,
  lines: readonly StockReservationLine[],
): Promise<void> {
  for (const line of lines) {
    if (line.variantId) {
      await tx.$executeRaw`
        UPDATE "ProductVariant"
        SET "stockQuantity" = GREATEST(0, "stockQuantity" - ${line.quantity}),
            "reservedQuantity" = GREATEST(0, "reservedQuantity" - ${line.quantity})
        WHERE "id" = ${line.variantId}
      `;
    } else {
      await tx.$executeRaw`
        UPDATE "Product"
        SET "stockQuantity" = CASE WHEN "trackInventory" THEN GREATEST(0, "stockQuantity" - ${line.quantity}) ELSE "stockQuantity" END,
            "reservedQuantity" = CASE WHEN "trackInventory" THEN GREATEST(0, "reservedQuantity" - ${line.quantity}) ELSE "reservedQuantity" END,
            "salesCount" = "salesCount" + ${line.quantity}
        WHERE "id" = ${line.productId}
      `;
    }
  }
}

/**
 * آزادسازی موجودی رزروشده هنگام لغو سفارش یا انقضای مهلت پرداخت در Worker.
 */
export async function releaseReservedInventoryInTx(
  tx: Prisma.TransactionClient,
  lines: readonly StockReservationLine[],
): Promise<void> {
  for (const line of lines) {
    if (line.variantId) {
      await tx.$executeRaw`
        UPDATE "ProductVariant"
        SET "reservedQuantity" = GREATEST(0, "reservedQuantity" - ${line.quantity})
        WHERE "id" = ${line.variantId}
      `;
    } else {
      await tx.$executeRaw`
        UPDATE "Product"
        SET "reservedQuantity" = GREATEST(0, "reservedQuantity" - ${line.quantity})
        WHERE "id" = ${line.productId}
      `;
    }
  }
}
