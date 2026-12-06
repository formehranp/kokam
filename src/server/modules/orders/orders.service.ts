import { randomInt } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import type { OrderStatus, PaymentMethodType } from "@/generated/prisma/enums";
import { env } from "@/lib/env";
import { calculateOrderTotals } from "@/lib/money";
import { resolvePaymentGateway } from "@/server/adapters/payment/registry";
import { prisma } from "@/server/db/prisma";
import { getOwnedAddressOrThrow } from "@/server/modules/addresses/address.service";
import { prismaAuditLogWriter } from "@/server/modules/audit/audit.service";
import { hydrateCart } from "@/server/modules/cart/cart.service";
import { validateCouponForUser } from "@/server/modules/promotions/coupon.service";
import type { AuthenticatedActor } from "@/server/modules/rbac/policy";
import {
  getAvailableShippingOptions,
  getStoreTaxRatePercent,
} from "@/server/modules/shipping/shipping.service";
import {
  enqueueEventSmsJob,
  scheduleOrderExpiryJob,
} from "@/server/queues/queues";
import { withDistributedLock } from "@/server/redis/locks";
import {
  commitReservedInventoryInTx,
  releaseReservedInventoryInTx,
  reserveInventoryInTx,
} from "./inventory.service";

function generateOrderNumber(): string {
  const ts = new Date().toISOString().slice(2, 10).replace(/-/g, "");
  return `KKM-${ts}-${randomInt(1000, 9999)}`;
}

export interface PlaceOrderResult {
  orderId: string;
  orderNumber: string;
  paymentMethod: PaymentMethodType;
  paymentUrl?: string;
}

/**
 * ثبت سفارش با محاسبه ۱۰۰٪ سروری مبالغ، رزرو اتمیک موجودی، زمان‌بندی آزادسازی در Worker
 * و شروع تراکنش درگاه زرین‌پال (یا ثبت پرداخت در محل).
 */
export async function placeOrderFromUserCart(params: {
  userId: string;
  userPhone: string;
  userName?: string | null;
  addressId: string;
  shippingMethodId: string;
  paymentMethod: "ONLINE_GATEWAY" | "CASH_ON_DELIVERY";
  customerNote?: string;
}): Promise<PlaceOrderResult> {
  const address = await getOwnedAddressOrThrow(params.userId, params.addressId);
  const cart = await hydrateCart({ userId: params.userId });
  if (cart.items.length === 0) {
    throw new Error("سبد خرید شما خالی است.");
  }

  let discountRial = 0n;
  let freeShippingByCoupon = false;
  let couponId: string | null = null;
  let couponCodeSnapshot: string | null = null;

  if (cart.couponCode) {
    const couponEval = await validateCouponForUser({
      rawCode: cart.couponCode,
      userId: params.userId,
      subtotalRial: cart.subtotalRial,
      cartCategoryIds: cart.items.map((i) => i.categoryId),
    });
    if (!couponEval.valid) {
      throw new Error(couponEval.reason);
    }
    discountRial = couponEval.discountRial;
    freeShippingByCoupon = couponEval.freeShipping;
    couponId = couponEval.couponId;
    couponCodeSnapshot = couponEval.code;
  }

  const shippingOptions = await getAvailableShippingOptions({
    province: address.province,
    city: address.city,
    subtotalAfterDiscountRial: cart.subtotalRial - discountRial,
    totalWeightGrams: cart.totalWeightGrams,
    freeShippingByCoupon,
  });

  const selectedShipping = shippingOptions.find(
    (o) => o.methodId === params.shippingMethodId,
  );
  if (!selectedShipping) {
    throw new Error("روش ارسال انتخاب‌شده برای این نشانی معتبر نیست.");
  }
  if (
    params.paymentMethod === "CASH_ON_DELIVERY" &&
    !selectedShipping.supportsCod
  ) {
    throw new Error("روش ارسال انتخابی از پرداخت در محل پشتیبانی نمی‌کند.");
  }

  const taxRatePercent = await getStoreTaxRatePercent();
  const pricing = calculateOrderTotals({
    subtotalRial: cart.subtotalRial,
    discountRial,
    taxRatePercent,
    shippingCostRial: selectedShipping.costRial,
  });

  const reservationTtlMs = env.ORDER_RESERVATION_TTL_MINUTES * 60 * 1000;
  const reservationExpiresAt =
    params.paymentMethod === "ONLINE_GATEWAY"
      ? new Date(Date.now() + reservationTtlMs)
      : null;

  const orderNumber = generateOrderNumber();
  const reservationLines = cart.items.map((i) => ({
    productId: i.productId,
    variantId: i.variantId,
    quantity: i.quantity,
  }));

  const createdOrder = await prisma.$transaction(async (tx) => {
    await reserveInventoryInTx(tx, reservationLines);

    const order = await tx.order.create({
      data: {
        orderNumber,
        userId: params.userId,
        status:
          params.paymentMethod === "CASH_ON_DELIVERY"
            ? "PROCESSING"
            : "PENDING_PAYMENT",
        paymentMethod: params.paymentMethod,
        paymentStatus: "UNPAID",
        subtotalRial: pricing.subtotalRial,
        discountRial: pricing.discountRial,
        taxRatePercent,
        taxAmountRial: pricing.taxAmountRial,
        shippingCostRial: pricing.shippingCostRial,
        payableAmountRial: pricing.payableAmountRial,
        couponId,
        couponCodeSnapshot,
        shippingCarrier: selectedShipping.carrier,
        shippingMethodName: selectedShipping.name,
        addressSnapshot: {
          title: address.title,
          recipientName: address.recipientName,
          recipientPhone: address.recipientPhone,
          province: address.province,
          city: address.city,
          postalCode: address.postalCode,
          fullAddress: address.fullAddress,
          plaque: address.plaque,
          unit: address.unit,
        } satisfies Prisma.InputJsonValue,
        customerNote: params.customerNote?.trim() || null,
        reservationExpiresAt,
        items: {
          create: cart.items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            productNameSnapshot: i.productName,
            variantTitleSnapshot: i.variantTitle,
            imageUrlSnapshot: i.imageUrl,
            quantity: i.quantity,
            unitPriceRial: i.unitPriceRial,
            unitDiscountRial: i.basePriceRial - i.unitPriceRial,
            totalPriceRial: i.lineTotalRial,
            weightGramsSnapshot: i.weightGrams,
          })),
        },
      },
    });

    if (couponId) {
      await tx.coupon.update({
        where: { id: couponId },
        data: { usedCount: { increment: 1 } },
      });
    }

    if (params.paymentMethod === "CASH_ON_DELIVERY") {
      await commitReservedInventoryInTx(tx, reservationLines);
      await tx.cartItem.deleteMany({
        where: { cart: { userId: params.userId } },
      });
    }

    return order;
  });

  // ارسال پیامک ثبت سفارش در صف Worker
  await enqueueEventSmsJob({
    recipientPhone: params.userPhone,
    eventKey: "ORDER_CREATED",
    variables: {
      name: params.userName || "مشتری گرامی",
      order_id: createdOrder.orderNumber,
    },
  }).catch(() => undefined);

  if (params.paymentMethod === "CASH_ON_DELIVERY") {
    return {
      orderId: createdOrder.id,
      orderNumber: createdOrder.orderNumber,
      paymentMethod: "CASH_ON_DELIVERY",
    };
  }

  // زمان‌بندی آزادسازی خودکار موجودی در سرویس Worker پس از اتمام مهلت پرداخت
  await scheduleOrderExpiryJob(createdOrder.id, reservationTtlMs).catch(
    () => undefined,
  );

  const gateway = await resolvePaymentGateway("ZARINPAL");
  const callbackUrl = `${env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "")}/api/payment/zarinpal/callback`;
  const reqRes = await gateway.requestPayment({
    orderId: createdOrder.id,
    orderNumber: createdOrder.orderNumber,
    amountRial: createdOrder.payableAmountRial,
    callbackUrl,
    description: `پرداخت سفارش شماره ${createdOrder.orderNumber} در فروشگاه کوکام`,
    mobile: params.userPhone,
  });

  if (!reqRes.success || !reqRes.authority || !reqRes.paymentUrl) {
    // در صورت خطای درگاه هنگام ایجاد توکن، موجودی فوراً آزاد و سفارش لغو می‌شود
    await releaseExpiredOrCancelledOrder(
      createdOrder.id,
      reqRes.errorMessage ?? "خطا در دریافت توکن پرداخت از درگاه",
    );
    throw new Error(reqRes.errorMessage ?? "اتصال به درگاه پرداخت برقرار نشد.");
  }

  await prisma.paymentTransaction.create({
    data: {
      orderId: createdOrder.id,
      gatewayDriver: "ZARINPAL",
      amountRial: createdOrder.payableAmountRial,
      authority: reqRes.authority,
      status: "INITIATED",
      rawRequest: (reqRes.rawResponse ?? {}) as Prisma.InputJsonValue,
    },
  });

  return {
    orderId: createdOrder.id,
    orderNumber: createdOrder.orderNumber,
    paymentMethod: "ONLINE_GATEWAY",
    paymentUrl: reqRes.paymentUrl,
  };
}

/**
 * تایید تراکنش صرفاً سمت سرور با قفل توزیع‌شده Redis و Idempotency کامل روی کلید یکتای authority.
 */
export async function verifyGatewayCallbackIdempotent(params: {
  authority: string;
  gatewayStatus: string;
}): Promise<{
  ok: boolean;
  alreadyProcessed: boolean;
  orderNumber?: string;
  refId?: string;
  message: string;
}> {
  const lockOutcome = await withDistributedLock(
    `payment:verify:${params.authority}`,
    30_000,
    async () => {
      const txRecord = await prisma.paymentTransaction.findUnique({
        where: { authority: params.authority },
        include: {
          order: {
            include: {
              items: true,
              user: { select: { phone: true, fullName: true } },
            },
          },
        },
      });

      if (!txRecord) {
        return {
          ok: false,
          alreadyProcessed: false,
          message: "تراکنش با این شناسه یافت نشد.",
        };
      }

      if (txRecord.status === "VERIFIED") {
        return {
          ok: true,
          alreadyProcessed: true,
          orderNumber: txRecord.order.orderNumber,
          refId: txRecord.refId ?? undefined,
          message: "این تراکنش قبلاً با موفقیت تایید شده است.",
        };
      }

      if (params.gatewayStatus !== "OK") {
        await prisma.paymentTransaction.update({
          where: { id: txRecord.id },
          data: {
            status: "FAILED",
            errorMessage: "انصراف کاربر یا لغو در درگاه پرداخت",
            rawCallback: { status: params.gatewayStatus },
          },
        });
        await releaseExpiredOrCancelledOrder(
          txRecord.orderId,
          "پرداخت توسط کاربر لغو شد",
        );
        return {
          ok: false,
          alreadyProcessed: false,
          orderNumber: txRecord.order.orderNumber,
          message: "پرداخت توسط شما لغو شد یا ناموفق بود.",
        };
      }

      const gateway = await resolvePaymentGateway(
        txRecord.gatewayDriver ?? "ZARINPAL",
      );
      const verifyRes = await gateway.verifyPayment({
        authority: txRecord.authority,
        expectedAmountRial: txRecord.amountRial,
      });

      if (!verifyRes.verified) {
        await prisma.paymentTransaction.update({
          where: { id: txRecord.id },
          data: {
            status: "FAILED",
            errorCode: verifyRes.errorCode,
            errorMessage: verifyRes.errorMessage,
            rawVerifyResponse: (verifyRes.rawResponse ?? {}) as Prisma.InputJsonValue,
          },
        });
        return {
          ok: false,
          alreadyProcessed: false,
          orderNumber: txRecord.order.orderNumber,
          message: verifyRes.errorMessage ?? "تایید پرداخت ناموفق بود.",
        };
      }

      await prisma.$transaction(async (tx) => {
        await tx.paymentTransaction.update({
          where: { id: txRecord.id },
          data: {
            status: "VERIFIED",
            refId: verifyRes.refId ?? null,
            maskedCardPan: verifyRes.maskedCardPan ?? null,
            cardHash: verifyRes.cardHash ?? null,
            feeRial: verifyRes.feeRial ?? null,
            verifiedAt: new Date(),
            rawVerifyResponse: (verifyRes.rawResponse ?? {}) as Prisma.InputJsonValue,
          },
        });

        await tx.order.update({
          where: { id: txRecord.orderId },
          data: {
            status: "PROCESSING",
            paymentStatus: "PAID",
            paidAt: new Date(),
            reservationExpiresAt: null,
          },
        });

        await commitReservedInventoryInTx(
          tx,
          txRecord.order.items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            quantity: i.quantity,
          })),
        );

        await tx.cartItem.deleteMany({
          where: { cart: { userId: txRecord.order.userId } },
        });
      });

      await enqueueEventSmsJob({
        recipientPhone: txRecord.order.user.phone,
        eventKey: "PAYMENT_SUCCESS",
        variables: {
          name: txRecord.order.user.fullName || "مشتری گرامی",
          order_id: txRecord.order.orderNumber,
        },
      }).catch(() => undefined);

      return {
        ok: true,
        alreadyProcessed: Boolean(verifyRes.alreadyVerified),
        orderNumber: txRecord.order.orderNumber,
        refId: verifyRes.refId,
        message: "پرداخت با موفقیت انجام و تایید شد.",
      };
    },
  );

  if (!lockOutcome.executed) {
    return {
      ok: false,
      alreadyProcessed: true,
      message: "تراکنش در حال بررسی است؛ لطفاً چند ثانیه صبر کنید.",
    };
  }

  return lockOutcome.result;
}

/**
 * آزادسازی ایمن و تک‌بار موجودی سفارش‌های پرداخت‌نشده یا لغوشده.
 */
export async function releaseExpiredOrCancelledOrder(
  orderId: string,
  reason: string,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });

    if (
      !order ||
      order.paymentStatus === "PAID" ||
      order.inventoryReleasedAt !== null ||
      order.status !== "PENDING_PAYMENT"
    ) {
      return false;
    }

    await releaseReservedInventoryInTx(
      tx,
      order.items.map((i) => ({
        productId: i.productId,
        variantId: i.variantId,
        quantity: i.quantity,
      })),
    );

    await tx.order.update({
      where: { id: order.id },
      data: {
        status: "CANCELLED",
        cancelledAt: new Date(),
        inventoryReleasedAt: new Date(),
        cancelReason: reason,
      },
    });

    return true;
  });
}

export async function updateOrderStatusByAdmin(params: {
  orderId: string;
  status: OrderStatus;
  trackingCode?: string;
  note?: string;
  isCustomerVisible?: boolean;
  actor: AuthenticatedActor;
}) {
  const existing = await prisma.order.findUnique({
    where: { id: params.orderId },
    include: { user: { select: { phone: true, fullName: true } } },
  });
  if (!existing) {
    throw new Error("سفارش موردنظر یافت نشد.");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.order.update({
      where: { id: params.orderId },
      data: {
        status: params.status,
        trackingCode: params.trackingCode ?? existing.trackingCode,
        ...(params.status === "SHIPPED" ? { shippedAt: new Date() } : {}),
        ...(params.status === "DELIVERED" ? { deliveredAt: new Date() } : {}),
        ...(params.status === "CANCELLED" ? { cancelledAt: new Date() } : {}),
      },
    });

    if (params.note?.trim()) {
      await tx.orderNote.create({
        data: {
          orderId: row.id,
          authorId: params.actor.id,
          content: params.note.trim(),
          isCustomerVisible: Boolean(params.isCustomerVisible),
        },
      });
    }

    return row;
  });

  await prismaAuditLogWriter.record({
    actorId: params.actor.id,
    actorRole: params.actor.role,
    action: "order.status_updated",
    entityType: "Order",
    entityId: updated.id,
    before: { status: existing.status, trackingCode: existing.trackingCode },
    after: { status: updated.status, trackingCode: updated.trackingCode },
  });

  if (params.status === "SHIPPED" && updated.trackingCode) {
    await enqueueEventSmsJob({
      recipientPhone: existing.user.phone,
      eventKey: "ORDER_SHIPPED",
      variables: {
        name: existing.user.fullName || "مشتری گرامی",
        order_id: updated.orderNumber,
        tracking_code: updated.trackingCode,
      },
    }).catch(() => undefined);
  }

  return updated;
}
