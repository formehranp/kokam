import * as React from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatJalaliDate } from "@/lib/jalali";
import { toPersianDigits } from "@/lib/persian";
import { prisma } from "@/server/db/prisma";

export const revalidate = 120;

export default async function BlogIndexPage(): Promise<React.JSX.Element> {
  const posts = await prisma.blogPost
    .findMany({
      where: { status: "PUBLISHED" },
      orderBy: { publishedAt: "desc" },
      take: 24,
      include: { category: { select: { name: true } } },
    })
    .catch(() => []);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 lg:px-6">
      <h1 className="text-2xl font-extrabold text-foreground">مجله کوکام</h1>
      {posts.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          به‌زودی مطالب آموزشی و راهنمای خرید در این بخش منتشر می‌شوند.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {posts.map((post) => (
            <Card key={post.id}>
              <CardHeader>
                <span className="text-xs font-bold text-primary">
                  {post.category.name}
                </span>
                <CardTitle className="text-base">
                  <Link
                    href={`/blog/${encodeURIComponent(post.slug)}`}
                    className="hover:text-primary"
                  >
                    {post.title}
                  </Link>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-2 text-xs text-muted-foreground">
                {post.excerpt ? <p>{post.excerpt}</p> : null}
                <span className="tabular-fa">
                  {`${formatJalaliDate(post.publishedAt ?? post.createdAt)} • ${toPersianDigits(post.readingTimeMins)} دقیقه مطالعه`}
                </span>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
