import type { z } from "zod";
import type {
  melipayamakCredentialsSchema,
  SendOtpSmsInput,
  SendSmsInput,
  SendSmsResult,
  SmsProvider,
} from "../types";

type MelipayamakCredentials = z.infer<typeof melipayamakCredentialsSchema>;

interface MelipayamakResponse {
  Value?: string;
  RetStatus?: number;
  StrRetStatus?: string;
}

export class MelipayamakSmsProvider implements SmsProvider {
  readonly driver = "MELIPAYAMAK" as const;

  constructor(
    private readonly creds: MelipayamakCredentials,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async sendSms(input: SendSmsInput): Promise<SendSmsResult> {
    return this.postJson(
      "https://rest.payamak-panel.com/api/SendSMS/SendSMS",
      {
        username: this.creds.username,
        password: this.creds.password,
        to: input.recipientPhone,
        from: input.senderLine ?? this.creds.senderLine,
        text: input.message,
        isFlash: false,
      },
    );
  }

  async sendOtp(input: SendOtpSmsInput): Promise<SendSmsResult> {
    const bodyId = input.templateCode
      ? Number.parseInt(input.templateCode, 10)
      : this.creds.otpBodyId;

    if (!bodyId || Number.isNaN(bodyId)) {
      return this.sendSms({
        recipientPhone: input.recipientPhone,
        message: input.fallbackMessage,
      });
    }

    return this.postJson(
      "https://rest.payamak-panel.com/api/SendSMS/BaseServiceNumber",
      {
        username: this.creds.username,
        password: this.creds.password,
        text: input.code,
        to: input.recipientPhone,
        bodyId,
      },
    );
  }

  async getCreditBalance(): Promise<bigint | null> {
    try {
      const res = await this.fetchFn(
        "https://rest.payamak-panel.com/api/SendSMS/GetCredit",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: this.creds.username,
            password: this.creds.password,
          }),
          signal: AbortSignal.timeout(10_000),
        },
      );
      if (!res.ok) return null;
      const payload = (await res.json()) as MelipayamakResponse;
      if (payload.RetStatus !== 1 || !payload.Value) return null;
      const numeric = Number.parseFloat(payload.Value);
      return Number.isFinite(numeric) ? BigInt(Math.trunc(numeric)) : null;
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
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      });
      const payload = (await res.json()) as MelipayamakResponse;
      if (!res.ok || payload.RetStatus !== 1) {
        return {
          success: false,
          deliveryStatus: "FAILED",
          errorMessage:
            payload.StrRetStatus ?? `خطای ملی‌پیامک (${res.status})`,
        };
      }
      return {
        success: true,
        providerMessageId: payload.Value,
        deliveryStatus: "SENT",
      };
    } catch (err) {
      return {
        success: false,
        deliveryStatus: "NETWORK_ERROR",
        errorMessage:
          err instanceof Error ? err.message : "خطای شبکه ملی‌پیامک",
      };
    }
  }
}
