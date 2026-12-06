import type { z } from "zod";
import type {
  SendOtpSmsInput,
  SendSmsInput,
  SendSmsResult,
  SmsProvider,
  smsIrCredentialsSchema,
} from "../types";

type SmsIrCredentials = z.infer<typeof smsIrCredentialsSchema>;

interface SmsIrResponse {
  status?: number;
  message?: string;
  data?: {
    messageId?: number;
    messageIds?: number[];
    cost?: number;
    credit?: number;
  };
}

export class SmsIrProvider implements SmsProvider {
  readonly driver = "SMS_IR" as const;

  constructor(
    private readonly creds: SmsIrCredentials,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async sendSms(input: SendSmsInput): Promise<SendSmsResult> {
    return this.postJson("https://api.sms.ir/v1/send/bulk", {
      lineNumber: input.senderLine ?? this.creds.senderLine,
      messageText: input.message,
      mobiles: [input.recipientPhone],
    });
  }

  async sendOtp(input: SendOtpSmsInput): Promise<SendSmsResult> {
    const templateId = input.templateCode
      ? Number.parseInt(input.templateCode, 10)
      : this.creds.otpTemplateId;

    if (!templateId || Number.isNaN(templateId)) {
      return this.sendSms({
        recipientPhone: input.recipientPhone,
        message: input.fallbackMessage,
      });
    }

    return this.postJson("https://api.sms.ir/v1/send/verify", {
      mobile: input.recipientPhone,
      templateId,
      parameters: [{ name: "CODE", value: input.code }],
    });
  }

  async getCreditBalance(): Promise<bigint | null> {
    try {
      const res = await this.fetchFn("https://api.sms.ir/v1/credit", {
        method: "GET",
        headers: {
          Accept: "application/json",
          "x-api-key": this.creds.apiKey,
        },
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) return null;
      const payload = (await res.json()) as { data?: number };
      return typeof payload.data === "number"
        ? BigInt(Math.trunc(payload.data))
        : null;
    } catch {
      return null;
    }
  }

  private async postJson(
    url: string,
    body: Record<string, unknown>,
  ): Promise<SendSmsResult> {
    try {
      const res = await this.fetchFn(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "x-api-key": this.creds.apiKey,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      });

      const payload = (await res.json()) as SmsIrResponse;
      if (!res.ok || payload.status !== 1) {
        return {
          success: false,
          deliveryStatus: "FAILED",
          errorMessage: payload.message ?? `خطای sms.ir (${res.status})`,
        };
      }

      const msgId = payload.data?.messageId ?? payload.data?.messageIds?.[0];
      return {
        success: true,
        providerMessageId: msgId ? String(msgId) : undefined,
        deliveryStatus: "SENT",
        costRial:
          typeof payload.data?.cost === "number"
            ? BigInt(Math.trunc(payload.data.cost))
            : undefined,
      };
    } catch (err) {
      return {
        success: false,
        deliveryStatus: "NETWORK_ERROR",
        errorMessage: err instanceof Error ? err.message : "خطای شبکه sms.ir",
      };
    }
  }
}
