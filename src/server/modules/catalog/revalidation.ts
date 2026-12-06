import { revalidatePath, revalidateTag } from "next/cache";

export const CATALOG_CACHE_TAGS = {
  categories: "catalog:categories",
  products: "catalog:products",
  brands: "catalog:brands",
  homepage: "storefront:homepage",
} as const;

export function revalidateCatalogCategory(slug?: string): void {
  try {
    revalidateTag(CATALOG_CACHE_TAGS.categories, "max");
    revalidateTag(CATALOG_CACHE_TAGS.homepage, "max");
    revalidatePath("/");
    revalidatePath("/products");
    if (slug) {
      revalidatePath(`/category/${encodeURIComponent(slug)}`);
    }
  } catch {
    // در اجرای اسکریپت‌های خارج از درخواست Next.js (مثل Seed یا تست واحد) نادیده گرفته می‌شود
  }
}

export function revalidateCatalogProduct(slug?: string): void {
  try {
    revalidateTag(CATALOG_CACHE_TAGS.products, "max");
    revalidateTag(CATALOG_CACHE_TAGS.homepage, "max");
    revalidatePath("/");
    revalidatePath("/products");
    if (slug) {
      revalidatePath(`/product/${encodeURIComponent(slug)}`);
    }
  } catch {
    // نادیده گرفتن خارج از کانتکست Next.js
  }
}
