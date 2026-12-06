import type { z } from "zod";
import type {
  kavenegarCredentialsSchema,
  SendOtpSmsInput,
  SendSmsInput,
  SendSmsResult,
  SmsProvider,
} from "../types";

type KavenegarCredentials = z.infer<typeof kavenegarCredentialsSchema>;

interface KavenegarApiResponse {
  return?: { status?: number; message?: string };
  entries?: Array<{
    messageid?: number;
    statustext?: string;
    cost?: number;
  }>;
  remaincredit?: number;
}

export class KavenegarSmsProvider implements SmsProvider {
  readonly driver = "KAVENEGAR" as const;

  constructor(
    private readonly creds: KavenegarCredentials,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async sendSms(input: SendSmsInput): Promise<SendSmsResult> {
    const url = `https://api.kavenegar.com/v1/${encodeURIComponent(this.creds.apiKey)}/sms/send.json`;
    const body = new URLSearchParams({
      receptor: input.recipientPhone,
      message: input.message,
    });
    const sender = input.senderLine ?? this.creds.senderLine;
    if (sender) {
      body.set("sender", sender);
    }

    return this.postForm(url, body);
  }

  async sendOtp(input: SendOtpSmsInput): Promise<SendSmsResult> {
    const template = input.templateCode ?? this.creds.otpTemplate;
    if (!template) {
      return this.sendSms({
        recipientPhone: input.recipientPhone,
        message: input.fallbackMessage,
      });
    }

    const url = `https://api.kavenegar.com/v1/${encodeURIComponent(this.creds.apiKey)}/verify/lookup.json`;
    const body = new URLSearchParams({
      receptor: input.recipientPhone,
      token: input.code,
      template,
    });

    return this.postForm(url, body);
  }

  async getCreditBalance(): Promise<bigint | null> {
    try {
      const url = `https://api.kavenegar.com/v1/${encodeURIComponent(this.creds.apiKey)}/account/info.json`;
      const res = await this.fetchFn(url, {
        method: "GET",
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as {
        entries?: { remaincredit?: number };
      };
      const credit = json.entries?.remaincredit;
      return typeof credit === "number" ? BigInt(Math.trunc(credit)) : null;
    } catch {
      return null;
    }
  }

  private async postForm(
    url: string,
    body: URLSearchParams,
  ): Promise<SendSmsResult> {
    try {
      const res = await this.fetchFn(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        },
        body: body.toString(),
        signal: AbortSignal.timeout(10_000),
      });

      const payload = (await res.json()) as KavenegarApiResponse;
      const status = payload.return?.status ?? res.status;
      if (!res.ok || status !== 200) {
        return {
          success: false,
          deliveryStatus: "FAILED",
          errorMessage:
            payload.return?.message ?? `خطای کاوه‌نگار با کد ${status}`,
        };
      }

      const firstEntry = payload.entries?.[0];
      return {
        success: true,
        providerMessageId: firstEntry?.messageid
          ? String(firstEntry.messageid)
          : undefined,
        deliveryStatus: firstEntry?.statustext ?? "SENT",
        costRial:
          typeof firstEntry?.cost === "number"
            ? BigInt(Math.trunc(firstEntry.cost))
            : undefined,
      };
    } catch (err) {
      return {
        success: false,
        deliveryStatus: "NETWORK_ERROR",
        errorMessage: err instanceof Error ? err.message : "خطای شبکه کاوه‌نگار",
      };
    }
  }
}
