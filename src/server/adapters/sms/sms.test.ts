import { describe, expect, it, vi } from "vitest";
import { encryptSecret } from "@/lib/security/crypto";
import { processSmsJob } from "@/worker/processors/sms.processor";
import {
  instantiateSmsProviderFromConfig,
  type SmsLogWriter,
} from "./sms.service";
import { maskOtpInMessage, renderSmsTemplate } from "./template";

const TEST_KEY =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

describe("SMS provider abstraction, template rendering, and BullMQ worker processor", () => {
  it("interpolates SMS variables safely and masks OTP codes in logs", () => {
    const rendered = renderSmsTemplate(
      "{name} عزیز، سفارش {order_id} ارسال شد. کد رهگیری: {tracking_code}",
      {
        name: "مریم رضایی\n",
        order_id: "KKM-1001",
        tracking_code: "294810023",
      },
    );
    expect(rendered).toBe(
      "مریم رضایی عزیز، سفارش KKM-1001 ارسال شد. کد رهگیری: 294810023",
    );
    expect(maskOtpInMessage("کد ورود شما: 482910 است.", "482910")).toBe(
      "کد ورود شما: ****** است.",
    );
  });

  it("decrypts Kavenegar and SMS.ir configs and sends properly formatted HTTP requests", async () => {
    const kavenegarFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          return: { status: 200, message: "تایید شد" },
          entries: [{ messageid: 99123, statustext: "ارسال به مخابرات", cost: 1500 }],
        }),
        { status: 200 },
      ),
    );

    const kavenegarProvider = instantiateSmsProviderFromConfig(
      {
        driver: "KAVENEGAR",
        encryptedCredentials: encryptSecret(
          JSON.stringify({ apiKey: "kv-secret-api-key", otpTemplate: "kokam-otp" }),
          TEST_KEY,
        ),
      },
      TEST_KEY,
      kavenegarFetch,
    );

    const kvRes = await kavenegarProvider.sendOtp({
      recipientPhone: "09121234567",
      code: "654321",
      fallbackMessage: "کد: 654321",
    });

    expect(kvRes.success).toBe(true);
    expect(kvRes.providerMessageId).toBe("99123");
    expect(kvRes.costRial).toBe(1500n);
    expect(kavenegarFetch).toHaveBeenCalledTimes(1);

    const smsIrFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 1,
          data: { messageId: 774411, cost: 1200 },
        }),
        { status: 200 },
      ),
    );

    const smsIrProvider = instantiateSmsProviderFromConfig(
      {
        driver: "SMS_IR",
        encryptedCredentials: encryptSecret(
          JSON.stringify({
            apiKey: "smsir-secret-key",
            senderLine: "300077",
            otpTemplateId: 100200,
          }),
          TEST_KEY,
        ),
      },
      TEST_KEY,
      smsIrFetch,
    );

    const irRes = await smsIrProvider.sendOtp({
      recipientPhone: "09121234567",
      code: "112233",
      fallbackMessage: "کد: 112233",
    });
    expect(irRes.success).toBe(true);
    expect(irRes.providerMessageId).toBe("774411");

    const melipayamakProvider = instantiateSmsProviderFromConfig(
      {
        driver: "MELIPAYAMAK",
        encryptedCredentials: encryptSecret(
          JSON.stringify({
            username: "mp-user",
            password: "mp-password",
            senderLine: "5000400",
            otpBodyId: 5522,
          }),
          TEST_KEY,
        ),
      },
      TEST_KEY,
      vi.fn<typeof fetch>().mockResolvedValue(
        new Response(
          JSON.stringify({ RetStatus: 1, Value: "mp-msg-881" }),
          { status: 200 },
        ),
      ),
    );
    const mpOtp = await melipayamakProvider.sendOtp({
      recipientPhone: "09121234567",
      code: "778899",
      fallbackMessage: "کد: 778899",
    });
    expect(mpOtp.success).toBe(true);
    expect(mpOtp.providerMessageId).toBe("mp-msg-881");

    const ghasedakProvider = instantiateSmsProviderFromConfig(
      {
        driver: "GHASEDAK",
        encryptedCredentials: encryptSecret(
          JSON.stringify({
            apiKey: "ghasedak-secret-key",
            senderLine: "30005088",
            otpTemplateName: "kokamLogin",
          }),
          TEST_KEY,
        ),
      },
      TEST_KEY,
      vi.fn<typeof fetch>().mockImplementation(
        async () =>
          new Response(
            JSON.stringify({
              isSuccess: true,
              data: { messageId: "gh-102", cost: 950, balance: 500000 },
            }),
            { status: 200 },
          ),
      ),
    );
    const ghOtp = await ghasedakProvider.sendOtp({
      recipientPhone: "09121234567",
      code: "445566",
      fallbackMessage: "کد: 445566",
    });
    expect(ghOtp.success).toBe(true);
    expect(await ghasedakProvider.getCreditBalance()).toBe(500000n);
  });

  it("decrypts OTP inside BullMQ worker processor and masks OTP before persisting SmsLog", async () => {
    const logs: Array<{ messageBody: string; deliveryStatus: string }> = [];
    const logWriter: SmsLogWriter = {
      async writeLog(entry) {
        logs.push({
          messageBody: entry.messageBody,
          deliveryStatus: entry.deliveryStatus,
        });
      },
    };

    const mockProvider = instantiateSmsProviderFromConfig(
      { driver: "MOCK", encryptedCredentials: "" },
      TEST_KEY,
    );

    const encryptedOtp = encryptSecret("839201", TEST_KEY);
    const result = await processSmsJob(
      {
        id: "job-1",
        name: "send-otp",
        attemptsMade: 0,
        data: {
          recipientPhone: "09121112233",
          eventKey: "OTP_LOGIN",
          messageBody: "کد ورود کوکام: {code}",
          encryptedOtpCode: encryptedOtp,
        },
      },
      {
        provider: mockProvider,
        logWriter,
        encryptionKeyHex: TEST_KEY,
      },
    );

    expect(result.success).toBe(true);
    expect(logs).toHaveLength(1);
    expect(logs[0]?.messageBody).toBe("کد ورود کوکام: ******");
    expect(logs[0]?.messageBody).not.toContain("839201");
  });
});
