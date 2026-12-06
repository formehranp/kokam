import type {
  PaymentGateway,
  PaymentRequestInput,
  PaymentRequestResult,
  PaymentVerifyInput,
  PaymentVerifyResult,
} from "./types";

interface ZarinpalRequestResponse {
  data?: {
    code?: number;
    message?: string;
    authority?: string;
    fee_type?: string;
    fee?: number;
  };
  errors?: {
    code?: number;
    message?: string;
  };
}

interface ZarinpalVerifyResponse {
  data?: {
    code?: number;
    message?: string;
    card_hash?: string;
    card_pan?: string;
    ref_id?: number;
    fee_type?: string;
    fee?: number;
  };
  errors?: {
    code?: number;
    message?: string;
  };
}

/**
 * پیاده‌سازی رسمی درگاه پرداخت زرین‌پال نسخه ۴ (پشتیبانی کامل از محیط عملیاتی و Sandbox).
 */
export class ZarinpalGateway implements PaymentGateway {
  readonly driver = "ZARINPAL" as const;
  private readonly apiBase: string;
  private readonly startPayBase: string;

  constructor(
    private readonly merchantId: string,
    isSandbox: boolean,
    private readonly fetchFn: typeof fetch = fetch,
  ) {
    this.apiBase = isSandbox
      ? "https://sandbox.zarinpal.com/pg/v4/payment"
      : "https://payment.zarinpal.com/pg/v4/payment";
    this.startPayBase = isSandbox
      ? "https://sandbox.zarinpal.com/pg/StartPay"
      : "https://www.zarinpal.com/pg/StartPay";
  }

  async requestPayment(
    input: PaymentRequestInput,
  ): Promise<PaymentRequestResult> {
    try {
      const res = await this.fetchFn(`${this.apiBase}/request.json`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          merchant_id: this.merchantId,
          amount: Number(input.amountRial),
          currency: "IRR",
          callback_url: input.callbackUrl,
          description: input.description,
          metadata: {
            mobile: input.mobile,
            email: input.email,
            order_id: input.orderNumber,
          },
        }),
        signal: AbortSignal.timeout(15_000),
      });

      const payload = (await res.json()) as ZarinpalRequestResponse;
      if (
        !res.ok ||
        payload.data?.code !== 100 ||
        !payload.data.authority
      ) {
        return {
          success: false,
          errorCode: String(
            payload.errors?.code ?? payload.data?.code ?? res.status,
          ),
          errorMessage:
            payload.errors?.message ??
            payload.data?.message ??
            "خطا در ارتباط با درگاه زرین‌پال",
          rawResponse: payload as Record<string, unknown>,
        };
      }

      return {
        success: true,
        authority: payload.data.authority,
        paymentUrl: `${this.startPayBase}/${encodeURIComponent(payload.data.authority)}`,
        rawResponse: payload as Record<string, unknown>,
      };
    } catch (err) {
      return {
        success: false,
        errorCode: "NETWORK_ERROR",
        errorMessage:
          err instanceof Error ? err.message : "خطای شبکه هنگام اتصال به زرین‌پال",
      };
    }
  }

  async verifyPayment(input: PaymentVerifyInput): Promise<PaymentVerifyResult> {
    try {
      const res = await this.fetchFn(`${this.apiBase}/verify.json`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          merchant_id: this.merchantId,
          amount: Number(input.expectedAmountRial),
          authority: input.authority,
        }),
        signal: AbortSignal.timeout(15_000),
      });

      const payload = (await res.json()) as ZarinpalVerifyResponse;
      const code = payload.data?.code;
      // کد 100: تایید موفق جدید | کد 101: قبلاً تایید شده (Idempotent)
      if (res.ok && (code === 100 || code === 101)) {
        return {
          verified: true,
          alreadyVerified: code === 101,
          refId: payload.data?.ref_id
            ? String(payload.data.ref_id)
            : undefined,
          maskedCardPan: payload.data?.card_pan,
          cardHash: payload.data?.card_hash,
          feeRial:
            typeof payload.data?.fee === "number"
              ? BigInt(Math.trunc(payload.data.fee))
              : undefined,
          rawResponse: payload as Record<string, unknown>,
        };
      }

      return {
        verified: false,
        errorCode: String(payload.errors?.code ?? code ?? res.status),
        errorMessage:
          payload.errors?.message ??
          payload.data?.message ??
          "تراکنش توسط درگاه تایید نشد",
        rawResponse: payload as Record<string, unknown>,
      };
    } catch (err) {
      return {
        verified: false,
        errorCode: "NETWORK_ERROR",
        errorMessage:
          err instanceof Error ? err.message : "خطای شبکه در تایید تراکنش",
      };
    }
  }
}
