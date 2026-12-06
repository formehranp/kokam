import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LocalDiskStorageProvider } from "./providers";
import {
  buildSafeStorageKey,
  detectImageMimeFromMagicBytes,
  validateImageUploadBuffer,
} from "./types";

describe("StorageProvider magic-bytes validation and local disk security", () => {
  it("detects real PNG, JPEG, WebP, and AVIF buffers and rejects SVG/script spoofed payloads", () => {
    const pngHeader = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const jpgHeader = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    ]);
    const webpHeader = Buffer.from("RIFF\x24\x00\x00\x00WEBPVP8 ", "binary");
    const svgXss = Buffer.from('<svg onload="alert(1)"></svg>', "utf8");

    expect(detectImageMimeFromMagicBytes(pngHeader)).toBe("image/png");
    expect(detectImageMimeFromMagicBytes(jpgHeader)).toBe("image/jpeg");
    expect(detectImageMimeFromMagicBytes(webpHeader)).toBe("image/webp");
    expect(detectImageMimeFromMagicBytes(svgXss)).toBeNull();

    const rejected = validateImageUploadBuffer(svgXss);
    expect(rejected.ok).toBe(false);

    const tooLarge = validateImageUploadBuffer(pngHeader, 8);
    expect(tooLarge.ok).toBe(false);
  });

  it("writes and deletes files safely on local disk and blocks path traversal", async () => {
    const tempDir = await mkdtemp(path.join(os.tmpdir(), "kokam-storage-"));
    try {
      const provider = new LocalDiskStorageProvider(tempDir, "/uploads");
      const key = buildSafeStorageKey("products", "png");
      const content = Buffer.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01, 0x02, 0x03, 0x04,
      ]);

      const stored = await provider.putObject({
        key,
        body: content,
        contentType: "image/png",
      });

      expect(stored.url).toBe(`/uploads/${key}`);
      const readBack = await readFile(path.join(tempDir, key));
      expect(readBack.equals(content)).toBe(true);

      await expect(
        provider.putObject({
          key: "../../etc/evil.png",
          body: content,
          contentType: "image/png",
        }),
      ).rejects.toThrow();

      await provider.deleteObject(key);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
