import type { z } from "zod";
import type {
  ghasedakCredentialsSchema,
  SendOtpSmsInput,
  SendSmsInput,
  SendSmsResult,
  SmsProvider,
} from "../types";

type GhasedakCredentials = z.infer<typeof ghasedakCredentialsSchema>;

interface GhasedakResponse {
  isSuccess?: boolean;
  statusCode?: number;
  message?: string;
  data?: {
    messageId?: string;
    cost?: number;
    balance?: number;
  };
}

export class GhasedakSmsProvider implements SmsProvider {
  readonly driver = "GHASEDAK" as const;

  constructor(
    private readonly creds: GhasedakCredentials,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async sendSms(input: SendSmsInput): Promise<SendSmsResult> {
    return this.postJson(
      "https://gateway.ghasedak.me/rest/api/v1/WebService/SendSingleSMS",
      {
        lineNumber: input.senderLine ?? this.creds.senderLine,
        receptor: input.recipientPhone,
        message: input.message,
      },
    );
  }

  async sendOtp(input: SendOtpSmsInput): Promise<SendSmsResult> {
    const templateName = input.templateCode ?? this.creds.otpTemplateName;
    if (!templateName) {
      return this.sendSms({
        recipientPhone: input.recipientPhone,
        message: input.fallbackMessage,
      });
    }

    return this.postJson(
      "https://gateway.ghasedak.me/rest/api/v1/WebService/SendOtpSMS",
      {
        receptors: [{ mobile: input.recipientPhone }],
        templateName,
        inputs: [{ param: "Code", value: input.code }],
      },
    );
  }

  async getCreditBalance(): Promise<bigint | null> {
    try {
      const res = await this.fetchFn(
        "https://gateway.ghasedak.me/rest/api/v1/WebService/GetAccountInformation",
        {
          method: "GET",
          headers: {
            Accept: "application/json",
            ApiKey: this.creds.apiKey,
          },
          signal: AbortSignal.timeout(10_000),
        },
      );
      if (!res.ok) return null;
      const payload = (await res.json()) as GhasedakResponse;
      return typeof payload.data?.balance === "number"
        ? BigInt(Math.trunc(payload.data.balance))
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
          ApiKey: this.creds.apiKey,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      });

      const payload = (await res.json()) as GhasedakResponse;
      if (!res.ok || !payload.isSuccess) {
        return {
          success: false,
          deliveryStatus: "FAILED",
          errorMessage: payload.message ?? `خطای قاصدک (${res.status})`,
        };
      }

      return {
        success: true,
        providerMessageId: payload.data?.messageId,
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
        errorMessage: err instanceof Error ? err.message : "خطای شبکه قاصدک",
      };
    }
  }
}
