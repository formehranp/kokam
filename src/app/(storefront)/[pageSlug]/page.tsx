import * as React from "react";
import { notFound } from "next/navigation";
import { safeDecodeSlug } from "@/lib/persian";
import { prisma } from "@/server/db/prisma";

export const revalidate = 300;

const DEFAULT_STATIC_TITLES: Readonly<Record<string, { title: string; body: string }>> = {
  "about-us": {
    title: "درباره فروشگاه اینترنتی کوکام",
    body: "کوکام یک فروشگاه اینترنتی موبایل‌محور ایرانی است که کالاهای سوپرمارکتی، خانه و آشپزخانه، آرایشی و بهداشتی و کودک را با ضمانت اصالت و کنترل تاریخ انقضا عرضه می‌کند.",
  },
  "contact-us": {
    title: "تماس با ما",
    body: "پشتیبانی کوکام همه‌روزه از ساعت ۸ الی ۲۲ از طریق شماره ۰۲۱-۹۱۰۰۱۲۳۴ و بخش تیکت حساب کاربری در خدمت شماست.",
  },
  terms: {
    title: "قوانین و مقررات استفاده از کوکام",
    body: "ثبت سفارش در کوکام به منزله پذیرش شرایط ارسال، ضمانت اصالت کالا و ضوابط بازگشت ۷ روزه طبق قوانین تجارت الکترونیک است.",
  },
  privacy: {
    title: "حریم خصوصی کاربران",
    body: "اطلاعات تماس، نشانی‌ها و تراکنش‌های کاربران با استانداردهای رمزنگاری محافظت شده و در اختیار اشخاص ثالث قرار نمی‌گیرد.",
  },
  faq: {
    title: "سوالات متداول",
    body: "در این بخش پاسخ پرسش‌های پرتکرار درباره نحوه ثبت سفارش، روش‌های ارسال و پرداخت امن زرین‌پال ارائه شده است.",
  },
};

export default async function StaticContentPage(props: {
  params: Promise<{ pageSlug: string }>;
}): Promise<React.JSX.Element> {
  const { pageSlug } = await props.params;
  const decoded = safeDecodeSlug(pageSlug);

  const dbPage = await prisma.staticPage
    .findUnique({ where: { slug: decoded } })
    .catch(() => null);

  if (dbPage && dbPage.status === "PUBLISHED") {
    return (
      <article className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-8 lg:px-6">
        <h1 className="text-2xl font-extrabold text-foreground">
          {dbPage.title}
        </h1>
        <div
          className="prose prose-sm max-w-none leading-8 text-foreground"
          dangerouslySetInnerHTML={{ __html: dbPage.contentHtml }}
        />
      </article>
    );
  }

  const fallback = DEFAULT_STATIC_TITLES[decoded];
  if (!fallback) {
    notFound();
  }

  return (
    <article className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-8 lg:px-6">
      <h1 className="text-2xl font-extrabold text-foreground">
        {fallback.title}
      </h1>
      <p className="text-sm leading-8 text-muted-foreground">{fallback.body}</p>
    </article>
  );
}
