import * as React from "react";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatJalaliDateTime } from "@/lib/jalali";
import { toPersianDigits } from "@/lib/persian";
import { prisma } from "@/server/db/prisma";
import {
  getVerifiedActor,
  hasPermission,
} from "@/server/modules/rbac/permissions";

export const dynamic = "force-dynamic";

export default async function AdminCmsPage(): Promise<React.JSX.Element> {
  const actor = await getVerifiedActor();
  if (
    !actor ||
    (!hasPermission(actor.role, "cms:manage") &&
      !hasPermission(actor.role, "support:manage"))
  ) {
    redirect("/admin");
  }

  const [posts, staticPages, pendingReviews, openTickets] = await Promise.all([
    prisma.blogPost
      .findMany({ orderBy: { createdAt: "desc" }, take: 20 })
      .catch(() => []),
    prisma.staticPage.findMany().catch(() => []),
    prisma.review
      .findMany({
        where: { status: "PENDING" },
        include: { product: { select: { name: true } } },
        take: 20,
      })
      .catch(() => []),
    prisma.ticket
      .findMany({
        where: { status: { not: "CLOSED" } },
        orderBy: { updatedAt: "desc" },
        take: 20,
      })
      .catch(() => []),
  ]);

  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-lg font-extrabold text-foreground">
        مدیریت بلاگ، صفحات ثابت، دیدگاه‌ها و تیکت‌های پشتیبانی
      </h2>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="text-base">
              {`مقالات بلاگ (${toPersianDigits(posts.length)})`}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-xs">
            {posts.length === 0 ? (
              <p className="text-muted-foreground">مقاله‌ای ثبت نشده است.</p>
            ) : (
              posts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between border-b border-border py-2"
                >
                  <span className="font-semibold">{p.title}</span>
                  <Badge variant="soft">{p.status}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="text-base">
              {`صفحات ثابت (${toPersianDigits(staticPages.length)})`}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-xs">
            {staticPages.map((pg) => (
              <div
                key={pg.id}
                className="flex items-center justify-between border-b border-border py-2"
              >
                <span className="font-semibold">{pg.title}</span>
                <span className="text-muted-foreground">/{pg.slug}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="text-base">
              {`دیدگاه‌های در انتظار تایید (${toPersianDigits(pendingReviews.length)})`}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-xs">
            {pendingReviews.length === 0 ? (
              <p className="text-muted-foreground">دیدگاه معلقی وجود ندارد.</p>
            ) : (
              pendingReviews.map((r) => (
                <div key={r.id} className="border-b border-border py-2">
                  <p className="font-bold">{r.product.name}</p>
                  <p className="text-muted-foreground">{r.comment}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="text-base">
              {`تیکت‌های باز پشتیبانی (${toPersianDigits(openTickets.length)})`}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-xs">
            {openTickets.length === 0 ? (
              <p className="text-muted-foreground">تیکت بازی وجود ندارد.</p>
            ) : (
              openTickets.map((tk) => (
                <div
                  key={tk.id}
                  className="flex items-center justify-between border-b border-border py-2"
                >
                  <span className="font-semibold">{tk.subject}</span>
                  <span className="tabular-fa text-muted-foreground">
                    {formatJalaliDateTime(tk.updatedAt)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
