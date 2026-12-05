import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import * as React from "react";
import { AppProviders } from "@/components/providers/app-providers";
import { getDictionary } from "@/i18n";
import "./globals.css";

const vazirmatn = localFont({
  src: "./fonts/Vazirmatn-Variable.woff2",
  variable: "--font-vazirmatn",
  weight: "100 900",
  style: "normal",
  display: "swap",
  preload: true,
});

const t = getDictionary();

export const metadata: Metadata = {
  title: {
    default: t.common.brand.metaTitle,
    template: `%s | ${t.common.brand.name}`,
  },
  description: t.common.brand.metaDescription,
  openGraph: {
    locale: "fa_IR",
    type: "website",
    siteName: t.common.brand.name,
    title: t.common.brand.metaTitle,
    description: t.common.brand.metaDescription,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#EA580C",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): React.JSX.Element {
  return (
    <html lang="fa" dir="rtl" className={vazirmatn.variable}>
      <body className="min-h-dvh bg-background text-foreground font-sans antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
