import type { MetadataRoute } from "next";
import { env } from "@/lib/env";
import { prisma } from "@/server/db/prisma";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");

  const entries: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${baseUrl}/products`,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/blog`,
      changeFrequency: "weekly",
      priority: 0.7,
    },
  ];

  try {
    const [categories, products, posts] = await Promise.all([
      prisma.category.findMany({
        where: { isActive: true, isNoIndex: false },
        select: { slug: true, updatedAt: true },
        take: 2000,
      }),
      prisma.product.findMany({
        where: { status: "PUBLISHED", isNoIndex: false },
        select: { slug: true, updatedAt: true },
        take: 10000,
      }),
      prisma.blogPost.findMany({
        where: { status: "PUBLISHED", isNoIndex: false },
        select: { slug: true, updatedAt: true },
        take: 2000,
      }),
    ]);

    for (const c of categories) {
      entries.push({
        url: `${baseUrl}/category/${encodeURIComponent(c.slug)}`,
        lastModified: c.updatedAt,
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }
    for (const p of products) {
      entries.push({
        url: `${baseUrl}/product/${encodeURIComponent(p.slug)}`,
        lastModified: p.updatedAt,
        changeFrequency: "daily",
        priority: 0.85,
      });
    }
    for (const post of posts) {
      entries.push({
        url: `${baseUrl}/blog/${encodeURIComponent(post.slug)}`,
        lastModified: post.updatedAt,
        changeFrequency: "monthly",
        priority: 0.65,
      });
    }
  } catch {
    // در زمان بیلد بدون دیتابیس، صفحات پایه در نقشه سایت برگردانده می‌شوند
  }

  return entries;
}
