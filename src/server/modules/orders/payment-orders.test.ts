import { describe, expect, it, vi } from "vitest";
import { ZarinpalGateway } from "@/server/adapters/payment/zarinpal.provider";
import { InMemoryRedisStore } from "@/server/redis/client";
import { withDistributedLock } from "@/server/redis/locks";

describe("Phase 4: Zarinpal v4 gateway (Sandbox/Prod), Verify 100/101, and callback Idempotency lock", () => {
  it("requests payment and verifies transaction 100 and idempotent 101 via Zarinpal v4 API", async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              code: 100,
              message: "Success",
              authority: "A00000000000000000000000000000001234",
            },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              code: 100,
              ref_id: 987654321,
              card_pan: "6037-99**-****-1234",
              card_hash: "sha256-card-hash",
              fee: 50000,
            },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              code: 101,
              ref_id: 987654321,
              card_pan: "6037-99**-****-1234",
            },
          }),
          { status: 200 },
        ),
      );

    const gateway = new ZarinpalGateway(
      "00000000-0000-0000-0000-000000000000",
      true,
      mockFetch,
    );

    const req = await gateway.requestPayment({
      orderId: "ord-1",
      orderNumber: "KKM-14050914-1001",
      amountRial: 9250000n,
      callbackUrl: "http://localhost:3000/api/payment/zarinpal/callback",
      description: "پرداخت سفارش آزمایشی",
    });

    expect(req.success).toBe(true);
    expect(req.paymentUrl).toContain("sandbox.zarinpal.com/pg/StartPay/A0000");

    const verifyFirst = await gateway.verifyPayment({
      authority: req.authority ?? "",
      expectedAmountRial: 9250000n,
    });
    expect(verifyFirst.verified).toBe(true);
    expect(verifyFirst.alreadyVerified).toBe(false);
    expect(verifyFirst.refId).toBe("987654321");
    expect(verifyFirst.feeRial).toBe(50000n);

    const verifySecond = await gateway.verifyPayment({
      authority: req.authority ?? "",
      expectedAmountRial: 9250000n,
    });
    expect(verifySecond.verified).toBe(true);
    expect(verifySecond.alreadyVerified).toBe(true);
  });

  it("prevents concurrent duplicate callback verify execution using Redis distributed lock", async () => {
    const store = new InMemoryRedisStore();
    let verifyCalls = 0;
    let verifiedState = false;

    const runVerify = () =>
      withDistributedLock(
        "payment:verify:AUTH-CONCURRENT-1",
        30_000,
        async () => {
          if (verifiedState) {
            return { alreadyProcessed: true };
          }
          await new Promise((r) => setTimeout(r, 20));
          verifyCalls += 1;
          verifiedState = true;
          return { alreadyProcessed: false };
        },
        store,
      );

    const [r1, r2] = await Promise.all([runVerify(), runVerify()]);
    expect(verifyCalls).toBe(1);
    expect([r1.executed, r2.executed].filter(Boolean)).toHaveLength(1);
  });
});
