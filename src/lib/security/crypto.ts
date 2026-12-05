import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_BYTE_LENGTH = 12;
const AUTH_TAG_BYTE_LENGTH = 16;
const VERSION_PREFIX = "v1";

function decodeHexKey(hexKey: string): Buffer {
  if (!/^[0-9a-fA-F]{64}$/.test(hexKey)) {
    throw new Error(
      "کلید رمزنگاری APP_ENCRYPTION_KEY باید دقیقاً ۶۴ کاراکتر هگزادسیمال (۳۲ بایت) باشد",
    );
  }
  return Buffer.from(hexKey, "hex");
}

/**
 * رمزنگاری رشته حساس (مثل Merchant ID زرین‌پال یا API Key پنل پیامکی) با AES-256-GCM.
 * خروجی به فرمت `v1:<iv_base64>:<tag_base64>:<ciphertext_base64>` برگردانده می‌شود.
 */
export function encryptSecret(plaintext: string, hexKey: string): string {
  const key = decodeHexKey(hexKey);
  const iv = randomBytes(IV_BYTE_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_BYTE_LENGTH,
  });

  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    VERSION_PREFIX,
    iv.toString("base64"),
    authTag.toString("base64"),
    encrypted.toString("base64"),
  ].join(":");
}

/**
 * رمزگشایی و صحت‌سنجی اصالت داده رمزنگاری‌شده با AES-256-GCM.
 */
export function decryptSecret(payload: string, hexKey: string): string {
  const key = decodeHexKey(hexKey);
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== VERSION_PREFIX) {
    throw new Error("فرمت داده رمزنگاری‌شده نامعتبر است");
  }

  const [, ivB64, tagB64, cipherB64] = parts;
  if (!ivB64 || !tagB64 || cipherB64 === undefined) {
    throw new Error("اجزای داده رمزنگاری‌شده ناقص است");
  }

  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(tagB64, "base64");
  const ciphertext = Buffer.from(cipherB64, "base64");

  if (iv.length !== IV_BYTE_LENGTH || authTag.length !== AUTH_TAG_BYTE_LENGTH) {
    throw new Error("طول بردار اولیه یا تگ اصالت‌سنجی نامعتبر است");
  }

  const decipher = createDecipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_BYTE_LENGTH,
  });
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}
