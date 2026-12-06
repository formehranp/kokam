import { z } from "zod";
import type { PaymentGatewayDriver } from "@/generated/prisma/enums";

export interface PaymentRequestInput {
  orderId: string;
  orderNumber: string;
  amountRial: bigint;
  callbackUrl: string;
  description: string;
  mobile?: string;
  email?: string;
}

export interface PaymentRequestResult {
  success: boolean;
  authority?: string;
  paymentUrl?: string;
  rawResponse?: Record<string, unknown>;
  errorCode?: string;
  errorMessage?: string;
}

export interface PaymentVerifyInput {
  authority: string;
  expectedAmountRial: bigint;
}

export interface PaymentVerifyResult {
  verified: boolean;
  alreadyVerified?: boolean;
  refId?: string;
  maskedCardPan?: string;
  cardHash?: string;
  feeRial?: bigint;
  rawResponse?: Record<string, unknown>;
  errorCode?: string;
  errorMessage?: string;
}

export interface PaymentGateway {
  readonly driver: PaymentGatewayDriver;
  requestPayment(input: PaymentRequestInput): Promise<PaymentRequestResult>;
  verifyPayment(input: PaymentVerifyInput): Promise<PaymentVerifyResult>;
}

export const zarinpalCredentialsSchema = z.object({
  merchantId: z.string().min(10).max(64),
});
