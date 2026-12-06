import type { MetadataRoute } from "next";
import { getDictionary } from "@/i18n";

const t = getDictionary();

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: t.common.brand.metaTitle,
    short_name: t.common.brand.name,
    description: t.common.brand.metaDescription,
    start_url: "/",
    display: "standalone",
    dir: "rtl",
    lang: "fa",
    background_color: "#FFFBF7",
    theme_color: "#EA580C",
    icons: [
      {
        src: "/icons/icon-192.svg",
        sizes: "192x192",
        type: "image/svg+xml",
      },
      {
        src: "/icons/icon-512.svg",
        sizes: "512x512",
        type: "image/svg+xml",
      },
    ],
  };
}
