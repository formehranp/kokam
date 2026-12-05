"use client";

import * as React from "react";
import Link from "next/link";
import {
  Baby,
  ChevronLeft,
  Home,
  LayoutDashboard,
  Menu,
  Search,
  ShoppingBasket,
  ShoppingCart,
  Sparkles,
  User,
  UtensilsCrossed,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { getDictionary } from "@/i18n";
import { toPersianDigits } from "@/lib/persian";

const t = getDictionary();

const MASTER_CATEGORIES = [
  {
    key: "supermarket",
    name: t.storefront.categoriesSection.items.supermarket.name,
    sub: t.storefront.categoriesSection.items.supermarket.sub,
    slug: t.storefront.categoriesSection.items.supermarket.slug,
    Icon: ShoppingBasket,
  },
  {
    key: "homeKitchen",
    name: t.storefront.categoriesSection.items.homeKitchen.name,
    sub: t.storefront.categoriesSection.items.homeKitchen.sub,
    slug: t.storefront.categoriesSection.items.homeKitchen.slug,
    Icon: UtensilsCrossed,
  },
  {
    key: "beautyCare",
    name: t.storefront.categoriesSection.items.beautyCare.name,
    sub: t.storefront.categoriesSection.items.beautyCare.sub,
    slug: t.storefront.categoriesSection.items.beautyCare.slug,
    Icon: Sparkles,
  },
  {
    key: "babyKids",
    name: t.storefront.categoriesSection.items.babyKids.name,
    sub: t.storefront.categoriesSection.items.babyKids.sub,
    slug: t.storefront.categoriesSection.items.babyKids.slug,
    Icon: Baby,
  },
] as const;

export function StorefrontHeader(): React.JSX.Element {
  const cartCount = 0;

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-card/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 lg:px-6">
        <div className="flex items-center gap-2">
          <Sheet>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                aria-label={t.common.nav.openMenu}
              >
                <Menu className="size-5" aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent side="start" closeLabel={t.common.nav.closeMenu}>
              <SheetHeader className="border-b border-border pb-4">
                <SheetTitle>{t.common.brand.name}</SheetTitle>
                <SheetDescription>{t.common.brand.tagline}</SheetDescription>
              </SheetHeader>
              <nav className="flex flex-col gap-1 px-4" aria-label={t.common.nav.categories}>
                <Link
                  href="/"
                  className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-foreground hover:bg-accent hover:text-accent-foreground"
                >
                  <Home className="size-4 text-primary" aria-hidden="true" />
                  <span>{t.common.nav.home}</span>
                </Link>
                {MASTER_CATEGORIES.map(({ key, name, sub, slug, Icon }) => (
                  <Link
                    key={key}
                    href={`/category/${encodeURIComponent(slug)}`}
                    className="flex min-h-12 items-center justify-between gap-3 rounded-xl px-3 py-2 text-start transition-colors hover:bg-accent"
                  >
                    <span className="flex items-center gap-3">
                      <span className="flex size-9 items-center justify-center rounded-xl bg-accent text-primary">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <span className="flex flex-col">
                        <span className="text-sm font-semibold text-foreground">
                          {name}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {sub}
                        </span>
                      </span>
                    </span>
                    <ChevronLeft
                      className="size-4 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </Link>
                ))}
                <Link
                  href="/admin"
                  className="mt-3 flex min-h-11 items-center gap-3 rounded-xl border border-border px-3 text-sm font-semibold text-foreground hover:bg-secondary"
                >
                  <LayoutDashboard
                    className="size-4 text-primary"
                    aria-hidden="true"
                  />
                  <span>{t.common.nav.adminPanel}</span>
                </Link>
              </nav>
            </SheetContent>
          </Sheet>

          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-xl py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex size-10 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
              <ShoppingBasket className="size-5" aria-hidden="true" />
            </span>
            <span className="text-xl font-extrabold tracking-tight text-foreground">
              {t.common.brand.name}
            </span>
          </Link>
        </div>

        <form
          action="/products"
          method="get"
          role="search"
          className="hidden max-w-xl flex-1 items-center md:flex"
        >
          <div className="relative w-full">
            <Search
              className="pointer-events-none absolute top-1/2 start-3.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              name="q"
              type="search"
              placeholder={t.storefront.search.placeholder}
              aria-label={t.storefront.search.buttonLabel}
              className="rounded-full bg-background ps-10 pe-4"
            />
          </div>
        </form>

        <nav className="hidden items-center gap-1 lg:flex">
          <Link
            href="/"
            className="rounded-full px-3.5 py-2 text-sm font-semibold text-primary"
          >
            {t.common.nav.home}
          </Link>
          <Link
            href="/products"
            className="rounded-full px-3.5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            {t.common.nav.products}
          </Link>
          <Link
            href="/blog"
            className="rounded-full px-3.5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            {t.common.nav.blog}
          </Link>
          <Link
            href="/admin"
            className="rounded-full px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            {t.common.nav.adminPanel}
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <Button
            asChild
            variant="outline"
            size="icon"
            aria-label={t.common.nav.cart}
            className="relative"
          >
            <Link href="/cart">
              <ShoppingCart className="size-5" aria-hidden="true" />
              <span className="tabular-fa absolute -top-1 -end-1 flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                {toPersianDigits(cartCount)}
              </span>
            </Link>
          </Button>

          <Button asChild size="default" className="hidden sm:inline-flex">
            <Link href="/account">
              <User className="size-4" aria-hidden="true" />
              <span>{t.common.nav.signIn}</span>
            </Link>
          </Button>
        </div>
      </div>

      <div className="border-t border-border/60 px-4 py-2 md:hidden">
        <form action="/products" method="get" role="search">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 start-3.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              name="q"
              type="search"
              placeholder={t.storefront.search.placeholder}
              aria-label={t.storefront.search.buttonLabel}
              className="rounded-full bg-background ps-10 pe-4"
            />
          </div>
        </form>
      </div>
    </header>
  );
}
