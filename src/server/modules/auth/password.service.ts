import { hash, verify, type Options } from "@node-rs/argon2";

// الگوریتم پیش‌فرض @node-rs/argon2 برابر با Argon2id است (تاییدشده با $argon2id$ در تست واحد)
const ARGON2_OPTIONS: Options = {
  memoryCost: 19_456, // 19 MiB (توصیه OWASP برای Argon2id)
  timeCost: 2,
  parallelism: 1,
};

// هش ثابت ساختگی برای جلوگیری از حمله زمان‌سنجی (Timing Enumeration) هنگام نبود کاربر در دیتابیس
let cachedDummyHashPromise: Promise<string> | null = null;

function getDummyPasswordHash(): Promise<string> {
  if (!cachedDummyHashPromise) {
    cachedDummyHashPromise = hash(
      "kokam-dummy-password-anti-enumeration",
      ARGON2_OPTIONS,
    );
  }
  return cachedDummyHashPromise;
}

export async function hashPassword(plainPassword: string): Promise<string> {
  if (plainPassword.length < 8 || plainPassword.length > 128) {
    throw new RangeError("طول رمز عبور باید بین ۸ تا ۱۲۸ کاراکتر باشد");
  }
  return hash(plainPassword, ARGON2_OPTIONS);
}

export async function verifyPassword(
  plainPassword: string,
  passwordHash: string | null | undefined,
): Promise<boolean> {
  if (!passwordHash) {
    const dummy = await getDummyPasswordHash();
    await verify(dummy, plainPassword).catch(() => false);
    return false;
  }
  try {
    return await verify(passwordHash, plainPassword);
  } catch {
    return false;
  }
}
