import { z } from "zod";
import type { SmsEventKey, SmsProviderDriver } from "@/generated/prisma/enums";

export interface SendSmsInput {
  recipientPhone: string;
  message: string;
  senderLine?: string;
}

export interface SendOtpSmsInput {
  recipientPhone: string;
  code: string;
  fallbackMessage: string;
  templateCode?: string;
}

export interface SendSmsResult {
  success: boolean;
  providerMessageId?: string;
  deliveryStatus: string;
  costRial?: bigint;
  errorMessage?: string;
}

export interface SmsProvider {
  readonly driver: SmsProviderDriver;
  sendSms(input: SendSmsInput): Promise<SendSmsResult>;
  sendOtp(input: SendOtpSmsInput): Promise<SendSmsResult>;
  getCreditBalance(): Promise<bigint | null>;
}

export const kavenegarCredentialsSchema = z.object({
  apiKey: z.string().min(8),
  senderLine: z.string().optional(),
  otpTemplate: z.string().optional(),
});

export const melipayamakCredentialsSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
  senderLine: z.string().min(1),
  otpBodyId: z.number().int().positive().optional(),
});

export const smsIrCredentialsSchema = z.object({
  apiKey: z.string().min(8),
  senderLine: z.string().min(1),
  otpTemplateId: z.number().int().positive().optional(),
});

export const ghasedakCredentialsSchema = z.object({
  apiKey: z.string().min(8),
  senderLine: z.string().min(1),
  otpTemplateName: z.string().optional(),
});

export interface SmsQueueJobData {
  recipientPhone: string;
  eventKey?: SmsEventKey;
  campaignId?: string;
  messageBody: string;
  /** کد OTP رمزنگاری‌شده با AES-256-GCM تا در صف Redis به صورت متن آشکار ذخیره نشود */
  encryptedOtpCode?: string;
  providerTemplateCode?: string;
}
