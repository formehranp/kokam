import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { env } from "@/lib/env";
import type {
  StorageProvider,
  StoragePutInput,
  StoragePutResult,
} from "./types";

/**
 * درایور ذخیره‌سازی دیسک محلی با محافظت کامل در برابر Path Traversal.
 */
export class LocalDiskStorageProvider implements StorageProvider {
  readonly driver = "LOCAL" as const;
  private readonly baseDirAbsolute: string;

  constructor(
    baseDir: string = env.STORAGE_LOCAL_DIR,
    private readonly publicBaseUrl: string = env.STORAGE_PUBLIC_BASE_URL,
  ) {
    this.baseDirAbsolute = path.resolve(baseDir);
  }

  private resolveSafePath(storageKey: string): string {
    const cleanKey = storageKey.replace(/^\/+/, "");
    const target = path.resolve(this.baseDirAbsolute, cleanKey);
    const relative = path.relative(this.baseDirAbsolute, target);
    if (relative.startsWith("..") || path.isAbsolute(relative)) {
      throw new Error("مسیر ذخیره‌سازی نامعتبر است (Path Traversal مسدود شد)");
    }
    return target;
  }

  async putObject(input: StoragePutInput): Promise<StoragePutResult> {
    const targetPath = this.resolveSafePath(input.key);
    await mkdir(path.dirname(targetPath), { recursive: true });
    await writeFile(targetPath, input.body);

    const normalizedBase = this.publicBaseUrl.replace(/\/+$/, "");
    const normalizedKey = input.key.replace(/^\/+/, "");
    return {
      driver: this.driver,
      key: normalizedKey,
      url: `${normalizedBase}/${normalizedKey}`,
    };
  }

  async deleteObject(key: string): Promise<void> {
    const targetPath = this.resolveSafePath(key);
    await unlink(targetPath).catch(() => undefined);
  }
}

/**
 * درایور S3 سازگار برای MinIO لوکال، آروان‌کلاد یا لیارا (کاملاً بدون وابستگی به AWS خارجی).
 */
export class S3CompatibleStorageProvider implements StorageProvider {
  readonly driver = "S3" as const;
  private readonly client: S3Client;

  constructor(
    private readonly config: {
      endpoint: string;
      region: string;
      bucket: string;
      accessKeyId: string;
      secretAccessKey: string;
      publicBaseUrl?: string;
    },
  ) {
    this.client = new S3Client({
      endpoint: config.endpoint,
      region: config.region,
      forcePathStyle: true,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
  }

  async putObject(input: StoragePutInput): Promise<StoragePutResult> {
    const key = input.key.replace(/^\/+/, "");
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.config.bucket,
        Key: key,
        Body: input.body,
        ContentType: input.contentType,
        CacheControl: "public, max-age=31536000, immutable",
      }),
    );

    const base = (
      this.config.publicBaseUrl ||
      `${this.config.endpoint.replace(/\/+$/, "")}/${this.config.bucket}`
    ).replace(/\/+$/, "");

    return {
      driver: this.driver,
      key,
      url: `${base}/${key}`,
    };
  }

  async deleteObject(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.config.bucket,
        Key: key.replace(/^\/+/, ""),
      }),
    );
  }
}

export function getActiveStorageProvider(): StorageProvider {
  if (env.STORAGE_DRIVER === "s3") {
    if (
      !env.S3_ENDPOINT ||
      !env.S3_BUCKET ||
      !env.S3_ACCESS_KEY_ID ||
      !env.S3_SECRET_ACCESS_KEY
    ) {
      throw new Error(
        "تنظیمات درایور S3 ناقص است (S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY).",
      );
    }
    return new S3CompatibleStorageProvider({
      endpoint: env.S3_ENDPOINT,
      region: env.S3_REGION,
      bucket: env.S3_BUCKET,
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      publicBaseUrl: env.STORAGE_PUBLIC_BASE_URL.startsWith("http")
        ? env.STORAGE_PUBLIC_BASE_URL
        : undefined,
    });
  }

  return new LocalDiskStorageProvider();
}
