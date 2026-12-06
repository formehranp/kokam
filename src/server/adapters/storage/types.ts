import { randomUUID } from "node:crypto";
import type { StorageDriverType } from "@/generated/prisma/enums";

export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024; // ۵ مگابایت

export type AllowedImageMime = "image/jpeg" | "image/png" | "image/webp" | "image/avif";

const MIME_TO_EXT: Readonly<Record<AllowedImageMime, string>> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

/**
 * تشخیص نوع واقعی تصویر صرفاً بر اساس Magic Bytes باینری (نه پسوند نام فایل یا Content-Type ارسالی کاربر)
 * برای جلوگیری از آپلود فایل‌های مخرب، SVG دارای اسکریپت یا اسکریپت‌های تغییرنام‌یافته.
 */
export function detectImageMimeFromMagicBytes(
  buffer: Buffer,
): AllowedImageMime | null {
  if (buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }

  // AVIF: ....ftypavif or ....ftypavis
  if (
    buffer.subarray(4, 8).toString("ascii") === "ftyp" &&
    (buffer.subarray(8, 12).toString("ascii") === "avif" ||
      buffer.subarray(8, 12).toString("ascii") === "avis")
  ) {
    return "image/avif";
  }

  return null;
}

export function validateImageUploadBuffer(
  buffer: Buffer,
  maxBytes: number = MAX_IMAGE_UPLOAD_BYTES,
): { ok: true; mimeType: AllowedImageMime; extension: string } | { ok: false; error: string } {
  if (buffer.length === 0) {
    return { ok: false, error: "فایل ارسالی خالی است." };
  }
  if (buffer.length > maxBytes) {
    return {
      ok: false,
      error: `حجم فایل بیش از حد مجاز (${Math.floor(maxBytes / (1024 * 1024))} مگابایت) است.`,
    };
  }
  const detected = detectImageMimeFromMagicBytes(buffer);
  if (!detected) {
    return {
      ok: false,
      error: "فرمت فایل مجاز نیست. فقط تصاویر واقعی JPEG، PNG، WebP و AVIF پذیرفته می‌شوند.",
    };
  }
  return {
    ok: true,
    mimeType: detected,
    extension: MIME_TO_EXT[detected],
  };
}

export function buildSafeStorageKey(folder: string, extension: string): string {
  const safeFolder = folder
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 40) || "media";
  const now = new Date();
  const ym = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  return `${safeFolder}/${ym}/${randomUUID()}.${extension}`;
}

export interface StoragePutInput {
  key: string;
  body: Buffer;
  contentType: string;
}

export interface StoragePutResult {
  driver: StorageDriverType;
  key: string;
  url: string;
}

export interface StorageProvider {
  readonly driver: StorageDriverType;
  putObject(input: StoragePutInput): Promise<StoragePutResult>;
  deleteObject(key: string): Promise<void>;
}
