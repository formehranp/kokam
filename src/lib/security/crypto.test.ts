import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret } from "./crypto";

const SAMPLE_KEY =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

describe("AES-256-GCM secret encryption", () => {
  it("encrypts with unique IV per call and decrypts back to exact JSON/UTF-8 plaintext", () => {
    const raw = JSON.stringify({
      merchantId: "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
      label: "درگاه زرین‌پال اصلی",
    });

    const c1 = encryptSecret(raw, SAMPLE_KEY);
    const c2 = encryptSecret(raw, SAMPLE_KEY);

    expect(c1).not.toBe(c2);
    expect(decryptSecret(c1, SAMPLE_KEY)).toBe(raw);
    expect(decryptSecret(c2, SAMPLE_KEY)).toBe(raw);
  });

  it("rejects tampered ciphertext or authentication tag", () => {
    const encrypted = encryptSecret("kavenegar-api-key-123", SAMPLE_KEY);
    const parts = encrypted.split(":");
    const tampered = `${parts[0]}:${parts[1]}:${parts[2]}:AAAA${parts[3]?.slice(4) ?? ""}`;

    expect(() => decryptSecret(tampered, SAMPLE_KEY)).toThrow();
  });

  it("rejects invalid key lengths", () => {
    expect(() => encryptSecret("secret", "short-key")).toThrow();
  });
});
