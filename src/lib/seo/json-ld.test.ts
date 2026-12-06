import { describe, expect, it } from "vitest";
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildOrganizationJsonLd,
  buildProductJsonLd,
  buildWebsiteSearchActionJsonLd,
} from "./json-ld";

describe("Phase 6 SEO: JSON-LD structured data builders", () => {
  it("builds valid Organization, WebSite SearchAction, BreadcrumbList, FAQPage, and Product JSON-LD", () => {
    const org = buildOrganizationJsonLd("https://kokam.ir");
    expect(org["@type"]).toBe("Organization");
    expect(org.logo).toBe("https://kokam.ir/icons/icon-512.svg");

    const site = buildWebsiteSearchActionJsonLd("https://kokam.ir");
    expect(site.potentialAction.target).toBe(
      "https://kokam.ir/products?q={search_term_string}",
    );

    const crumb = buildBreadcrumbJsonLd([
      { name: "خانه", url: "https://kokam.ir" },
      { name: "سوپرمارکت", url: "https://kokam.ir/category/سوپرمارکت" },
    ]);
    expect(crumb.itemListElement).toHaveLength(2);

    const product = buildProductJsonLd({
      name: "خشکبار ممتاز",
      url: "https://kokam.ir/product/خشکبار",
      sku: "KKM-1",
      brandName: "کوکام",
      priceRial: 5440000n,
      inStock: true,
      ratingAvg: 4.9,
      ratingCount: 120,
    });
    expect(product.offers.priceCurrency).toBe("IRR");
    expect(product.offers.price).toBe("5440000");
    expect(product.aggregateRating?.ratingValue).toBe(4.9);

    const faq = buildFaqJsonLd([
      { question: "زمان ارسال چقدر است؟", answer: "۱ تا ۲ روز کاری." },
    ]);
    expect(faq["@type"]).toBe("FAQPage");
    expect(faq.mainEntity).toHaveLength(1);
  });
});
