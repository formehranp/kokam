import { NextResponse } from "next/server";
import { verifySameOriginRequest } from "@/lib/security/csrf";
import { getActiveStorageProvider } from "@/server/adapters/storage/providers";
import {
  buildSafeStorageKey,
  validateImageUploadBuffer,
} from "@/server/adapters/storage/types";
import { prisma } from "@/server/db/prisma";
import {
  AuthorizationError,
  requirePermission,
} from "@/server/modules/rbac/permissions";

export async function POST(request: Request): Promise<NextResponse> {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json(
      { ok: false, message: "درخواست نامعتبر است." },
      { status: 403 },
    );
  }

  try {
    const actor = await requirePermission("products:write");
    const formData = await request.formData();
    const file = formData.get("file");
    const altTextRaw = formData.get("altText");
    const folderRaw = formData.get("folder");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, message: "فایل تصویر انتخاب نشده است." },
        { status: 400 },
      );
    }

    const altText =
      typeof altTextRaw === "string" && altTextRaw.trim().length >= 2
        ? altTextRaw.trim().slice(0, 250)
        : file.name.replace(/\.[^.]+$/, "").slice(0, 250) || "تصویر فروشگاه کوکام";

    const folder = typeof folderRaw === "string" ? folderRaw : "products";
    const buffer = Buffer.from(await file.arrayBuffer());
    const validation = validateImageUploadBuffer(buffer);

    if (!validation.ok) {
      return NextResponse.json(
        { ok: false, message: validation.error },
        { status: 400 },
      );
    }

    const storage = getActiveStorageProvider();
    const key = buildSafeStorageKey(folder, validation.extension);
    const stored = await storage.putObject({
      key,
      body: buffer,
      contentType: validation.mimeType,
    });

    const asset = await prisma.mediaAsset.create({
      data: {
        storageDriver: stored.driver,
        storageKey: stored.key,
        url: stored.url,
        originalName: file.name.slice(0, 255),
        mimeType: validation.mimeType,
        sizeBytes: buffer.length,
        altText,
        uploadedById: actor.id,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        asset: {
          id: asset.id,
          url: asset.url,
          altText: asset.altText,
          mimeType: asset.mimeType,
          sizeBytes: asset.sizeBytes,
        },
      },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json(
        { ok: false, message: err.message },
        { status: err.statusCode },
      );
    }
    return NextResponse.json(
      {
        ok: false,
        message: err instanceof Error ? err.message : "خطا در آپلود تصویر.",
      },
      { status: 500 },
    );
  }
}
