import { env } from "@/lib/env";

export function buildOrganizationJsonLd(siteUrl: string = env.NEXT_PUBLIC_APP_URL) {
  const base = siteUrl.replace(/\/+$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: env.NEXT_PUBLIC_SITE_NAME,
    url: base,
    logo: `${base}/icons/icon-512.svg`,
  };
}

export function buildWebsiteSearchActionJsonLd(
  siteUrl: string = env.NEXT_PUBLIC_APP_URL,
) {
  const base = siteUrl.replace(/\/+$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: env.NEXT_PUBLIC_SITE_NAME,
    url: base,
    potentialAction: {
      "@type": "SearchAction",
      target: `${base}/products?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}

export function buildBreadcrumbJsonLd(
  items: ReadonlyArray<{ name: string; url: string }>,
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function buildProductJsonLd(input: {
  name: string;
  description?: string | null;
  url: string;
  sku?: string | null;
  gtin?: string | null;
  brandName?: string | null;
  priceRial: bigint;
  inStock: boolean;
  ratingAvg?: number;
  ratingCount?: number;
  images?: string[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: input.name,
    description: input.description ?? input.name,
    sku: input.sku ?? undefined,
    gtin13: input.gtin ?? undefined,
    image: input.images && input.images.length > 0 ? input.images : undefined,
    brand: input.brandName
      ? { "@type": "Brand", name: input.brandName }
      : undefined,
    offers: {
      "@type": "Offer",
      url: input.url,
      priceCurrency: "IRR",
      price: input.priceRial.toString(),
      availability: input.inStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
    },
    aggregateRating:
      input.ratingCount && input.ratingCount > 0
        ? {
            "@type": "AggregateRating",
            ratingValue: Number((input.ratingAvg ?? 5).toFixed(1)),
            reviewCount: input.ratingCount,
          }
        : undefined,
  };
}

export function buildFaqJsonLd(
  items: ReadonlyArray<{ question: string; answer: string }>,
) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

export function buildArticleJsonLd(input: {
  title: string;
  description?: string | null;
  url: string;
  publishedAtIso: string;
  modifiedAtIso: string;
  authorName: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: input.title,
    description: input.description ?? input.title,
    mainEntityOfPage: input.url,
    datePublished: input.publishedAtIso,
    dateModified: input.modifiedAtIso,
    author: {
      "@type": "Person",
      name: input.authorName,
    },
  };
}
