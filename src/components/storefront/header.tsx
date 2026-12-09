"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bell,
  BookOpen,
  ChevronLeft,
  Flame,
  Gamepad2,
  Home,
  LayoutDashboard,
  LogIn,
  MapPin,
  Menu,
  Percent,
  Search,
  ShoppingBasket,
  ShoppingCart,
  Sparkles,
  SprayCan,
  UtensilsCrossed,
  Watch,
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
import { DEFAULT_MASTER_CATEGORIES } from "@/lib/catalog/default-categories";
import { createPersianSlug, toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";

const t = getDictionary();

function getCategoryIcon(iconName: string): React.ComponentType<{ className?: string }> {
  switch (iconName) {
    case "Sparkles":
      return Sparkles;
    case "SprayCan":
      return SprayCan;
    case "UtensilsCrossed":
      return UtensilsCrossed;
    case "Watch":
      return Watch;
    case "Gamepad2":
      return Gamepad2;
    case "ShoppingBasket":
    default:
      return ShoppingBasket;
  }
}

interface SearchSuggestion {
  id: string;
  name: string;
  slug: string;
}

export function StorefrontHeader(): React.JSX.Element {
  const cartCount = 0;
  const [megaOpen, setMegaOpen] = React.useState(false);
  const [activeKey, setActiveKey] = React.useState<string>(
    DEFAULT_MASTER_CATEGORIES[0]?.key ?? "beautyCare",
  );
  const [searchQuery, setSearchQuery] = React.useState("");
  const [suggestions, setSuggestions] = React.useState<SearchSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = React.useState(false);
  const closeTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeCategory =
    DEFAULT_MASTER_CATEGORIES.find((cat) => cat.key === activeKey) ??
    DEFAULT_MASTER_CATEGORIES[0];

  const openMegaMenu = (): void => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setMegaOpen(true);
  };

  const scheduleCloseMegaMenu = (): void => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = setTimeout(() => {
      setMegaOpen(false);
    }, 120);
  };

  React.useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search/suggest?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal },
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          suggestions?: Array<{ id: string; name: string; slug: string }>;
        };
        setSuggestions(data.suggestions ?? []);
      } catch {
        // خطای لغو درخواست یا شبکه در پیشنهاد زنده نادیده گرفته می‌شود
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === "Escape") {
        setMegaOpen(false);
        setShowSuggestions(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-card shadow-[0_1px_6px_rgba(15,23,42,0.04)]">
      {/* ردیف اول: لوگو، جستجوی عریض، اعلان، ورود/ثبت‌نام و سبد خرید */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 lg:gap-5 lg:px-6">
        <div className="flex flex-1 items-center gap-3 lg:gap-5">
          {/* منوی همبرگری موبایل */}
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
            <SheetContent side="start" closeLabel={t.common.nav.closeMenu} className="overflow-y-auto">
              <SheetHeader className="border-b border-border pb-4">
                <SheetTitle>{t.common.brand.name}</SheetTitle>
                <SheetDescription>{t.common.brand.tagline}</SheetDescription>
              </SheetHeader>
              <nav className="flex flex-col gap-1.5 px-3 py-3" aria-label={t.common.nav.categories}>
                <Link
                  href="/"
                  className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-foreground hover:bg-accent hover:text-accent-foreground"
                >
                  <Home className="size-4 text-primary" aria-hidden="true" />
                  <span>{t.common.nav.home}</span>
                </Link>

                {DEFAULT_MASTER_CATEGORIES.map((category) => {
                  const Icon = getCategoryIcon(category.iconName);
                  return (
                    <details
                      key={category.key}
                      className="group rounded-xl border border-transparent open:border-border/70 open:bg-muted/30"
                    >
                      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-foreground hover:bg-accent">
                        <span className="flex items-center gap-2.5">
                          <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                            <Icon className="size-4" aria-hidden="true" />
                          </span>
                          <span>{category.name}</span>
                        </span>
                        <ChevronLeft
                          className="size-4 text-muted-foreground transition-transform group-open:-rotate-90"
                          aria-hidden="true"
                        />
                      </summary>
                      <div className="flex flex-col gap-2 px-4 pb-3 pt-1">
                        <Link
                          href={`/category/${encodeURIComponent(category.slug)}`}
                          className="text-xs font-semibold text-primary hover:underline"
                        >
                          {t.storefront.header.allInCategoryPrefix} {category.name}
                        </Link>
                        {category.children.map((group) => (
                          <div key={group.name} className="flex flex-col gap-1 border-s-2 border-primary/50 ps-2.5">
                            <Link
                              href={`/category/${encodeURIComponent(createPersianSlug(group.name))}`}
                              className="text-xs font-bold text-foreground hover:text-primary"
                            >
                              {group.name}
                            </Link>
                            <div className="flex flex-wrap gap-x-3 gap-y-1">
                              {group.children.map((leaf) => (
                                <Link
                                  key={leaf}
                                  href={`/category/${encodeURIComponent(createPersianSlug(leaf))}`}
                                  className="text-[11px] text-muted-foreground hover:text-primary"
                                >
                                  {leaf}
                                </Link>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </details>
                  );
                })}

                <div className="my-2 border-t border-border" />
                <Link
                  href="/track-order"
                  className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-foreground hover:bg-accent"
                >
                  <MapPin className="size-4 text-primary" aria-hidden="true" />
                  <span>{t.common.nav.trackOrder}</span>
                </Link>
                <Link
                  href="/blog"
                  className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-foreground hover:bg-accent"
                >
                  <BookOpen className="size-4 text-primary" aria-hidden="true" />
                  <span>{t.common.nav.blog}</span>
                </Link>
                <Link
                  href="/admin"
                  className="mt-1 flex min-h-11 items-center gap-3 rounded-xl border border-border px-3 text-sm font-semibold text-foreground hover:bg-secondary"
                >
                  <LayoutDashboard className="size-4 text-primary" aria-hidden="true" />
                  <span>{t.common.nav.adminPanel}</span>
                </Link>
              </nav>
            </SheetContent>
          </Sheet>

          {/* لوگوی کوکام */}
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 rounded-xl py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <ShoppingBasket className="size-5" aria-hidden="true" />
            </span>
            <span className="text-xl font-black tracking-tight text-primary">
              {t.common.brand.name}
            </span>
          </Link>

          {/* باکس جستجوی سبک دیجی‌کالا (دسکتاپ) */}
          <form
            action="/products"
            method="get"
            role="search"
            className="relative hidden max-w-xl flex-1 lg:block"
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
          >
            <div className="relative w-full">
              <Search
                className="pointer-events-none absolute top-1/2 start-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                name="q"
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchQuery(val);
                  if (val.trim().length < 2) {
                    setSuggestions([]);
                  }
                }}
                placeholder={t.storefront.search.placeholder}
                aria-label={t.storefront.search.buttonLabel}
                className="h-11 rounded-xl border-transparent bg-muted/70 ps-10 pe-4 text-sm focus-visible:border-border focus-visible:bg-background"
              />
            </div>

            {showSuggestions && searchQuery.trim().length >= 2 && suggestions.length > 0 ? (
              <div className="absolute top-full start-0 end-0 z-50 mt-1.5 overflow-hidden rounded-xl border border-border bg-card shadow-lg">
                {suggestions.map((item) => (
                  <Link
                    key={item.id}
                    href={`/product/${encodeURIComponent(item.slug)}`}
                    className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-foreground hover:bg-muted/60"
                  >
                    <Search className="size-3.5 text-muted-foreground" aria-hidden="true" />
                    <span className="truncate">{item.name}</span>
                  </Link>
                ))}
              </div>
            ) : null}
          </form>
        </div>

        {/* بخش چپ هدر: اعلان، ورود | ثبت‌نام، جداکننده، سبد خرید */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Button
            asChild
            variant="ghost"
            size="icon"
            aria-label={t.storefront.header.notifications}
            className="hidden text-muted-foreground hover:text-foreground sm:inline-flex"
          >
            <Link href="/track-order">
              <Bell className="size-5" aria-hidden="true" />
            </Link>
          </Button>

          <Button
            asChild
            variant="outline"
            className="hidden h-10 gap-2 rounded-lg border-border px-3.5 text-xs font-semibold text-foreground hover:bg-muted/60 sm:inline-flex"
          >
            <Link href="/login">
              <LogIn className="size-4 text-muted-foreground" aria-hidden="true" />
              <span>{t.common.nav.signIn}</span>
            </Link>
          </Button>

          <span className="hidden h-6 w-px bg-border sm:block" aria-hidden="true" />

          <Button
            asChild
            variant="ghost"
            size="icon"
            aria-label={t.common.nav.cart}
            className="relative text-foreground hover:bg-muted/70"
          >
            <Link href="/cart">
              <ShoppingCart className="size-5" aria-hidden="true" />
              <span className="tabular-fa absolute -top-0.5 -end-0.5 flex size-4.5 items-center justify-center rounded-md bg-primary text-[10px] font-bold text-primary-foreground">
                {toPersianDigits(cartCount)}
              </span>
            </Link>
          </Button>
        </div>
      </div>

      {/* ردیف دوم دسکتاپ: دکمه دسته‌بندی کالاها + مگامنو + لینک‌های سریع + انتخاب آدرس */}
      <div className="relative hidden border-t border-border/50 lg:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6">
          <div className="flex items-center gap-1">
            {/* تریگر مگامنو دسته‌بندی کالاها */}
            <div
              className="relative"
              onMouseEnter={openMegaMenu}
              onMouseLeave={scheduleCloseMegaMenu}
            >
              <button
                type="button"
                aria-expanded={megaOpen}
                aria-haspopup="true"
                onClick={() => setMegaOpen((prev) => !prev)}
                className={cn(
                  "flex h-10 items-center gap-2 border-b-2 px-1 pe-3 text-sm font-bold transition-colors",
                  megaOpen
                    ? "border-primary text-primary"
                    : "border-transparent text-foreground hover:border-primary hover:text-primary",
                )}
              >
                <Menu className="size-4" aria-hidden="true" />
                <span>{t.storefront.header.categoriesMenu}</span>
              </button>
            </div>

            <span className="mx-2 h-4 w-px bg-border" aria-hidden="true" />

            {/* لینک‌های سریع کنار دسته‌بندی‌ها */}
            <nav className="flex items-center gap-1" aria-label={t.common.footer.quickLinksTitle}>
              <Link
                href="/products?sort=discount"
                className="flex h-10 items-center gap-1.5 px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <Percent className="size-3.5" aria-hidden="true" />
                <span>{t.storefront.header.amazingOffers}</span>
              </Link>
              <Link
                href={`/category/${encodeURIComponent("سوپرمارکت-و-خوراکی")}`}
                className="flex h-10 items-center gap-1.5 px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <ShoppingBasket className="size-3.5" aria-hidden="true" />
                <span>{t.storefront.header.supermarket}</span>
              </Link>
              <Link
                href="/products?sort=bestselling"
                className="flex h-10 items-center gap-1.5 px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <Flame className="size-3.5" aria-hidden="true" />
                <span>{t.storefront.header.bestsellers}</span>
              </Link>
              <Link
                href="/blog"
                className="flex h-10 items-center gap-1.5 px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <BookOpen className="size-3.5" aria-hidden="true" />
                <span>{t.common.nav.blog}</span>
              </Link>
              <Link
                href="/admin"
                className="flex h-10 items-center gap-1.5 px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
              >
                <LayoutDashboard className="size-3.5" aria-hidden="true" />
                <span>{t.common.nav.adminPanel}</span>
              </Link>
            </nav>
          </div>

          {/* انتخاب آدرس در انتهای نوار (سمت چپ در RTL) */}
          <Link
            href="/account"
            className="flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/15"
          >
            <MapPin className="size-3.5" aria-hidden="true" />
            <span>{t.storefront.header.selectAddress}</span>
          </Link>
        </div>

        {/* پنل مگامنو (سبک دیجی‌کالا) */}
        {megaOpen && activeCategory ? (
          <div
            onMouseEnter={openMegaMenu}
            onMouseLeave={scheduleCloseMegaMenu}
            className="absolute top-full start-0 end-0 z-50"
          >
            <div className="mx-auto max-w-7xl px-6">
              <div className="flex min-h-[380px] overflow-hidden rounded-b-2xl border border-t-0 border-border bg-card shadow-2xl">
                {/* ستون راست: دسته‌های مادر */}
                <ul
                  className="w-60 shrink-0 border-e border-border bg-muted/35 py-2"
                  role="tablist"
                  aria-label={t.common.nav.categories}
                >
                  {DEFAULT_MASTER_CATEGORIES.map((category) => {
                    const Icon = getCategoryIcon(category.iconName);
                    const isActive = category.key === activeCategory.key;
                    return (
                      <li key={category.key} role="presentation">
                        <Link
                          href={`/category/${encodeURIComponent(category.slug)}`}
                          onMouseEnter={() => setActiveKey(category.key)}
                          onFocus={() => setActiveKey(category.key)}
                          onClick={() => setMegaOpen(false)}
                          className={cn(
                            "flex items-center gap-2.5 px-4 py-3 text-xs transition-colors",
                            isActive
                              ? "bg-card font-bold text-primary shadow-[inset_2px_0_0_var(--color-primary)]"
                              : "font-medium text-foreground hover:bg-card/70 hover:text-primary",
                          )}
                        >
                          <Icon className="size-4 shrink-0" aria-hidden="true" />
                          <span>{category.name}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>

                {/* پنل چپ: همه محصولات دسته + ستون‌های زیردسته سطح ۲ و ۳ */}
                <div className="flex-1 p-6">
                  <div className="mb-5 flex items-center justify-between border-b border-border/60 pb-3">
                    <Link
                      href={`/category/${encodeURIComponent(activeCategory.slug)}`}
                      onClick={() => setMegaOpen(false)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                    >
                      <span>
                        {t.storefront.header.allInCategoryPrefix} {activeCategory.name}
                      </span>
                      <ChevronLeft className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>

                  <div className="grid grid-cols-2 gap-6 xl:grid-cols-4">
                    {activeCategory.children.map((group) => (
                      <div key={group.name} className="flex flex-col gap-2">
                        <Link
                          href={`/category/${encodeURIComponent(createPersianSlug(group.name))}`}
                          onClick={() => setMegaOpen(false)}
                          className="flex items-center gap-1 border-s-2 border-primary ps-2 text-xs font-bold text-foreground transition-colors hover:text-primary"
                        >
                          <span>{group.name}</span>
                          <ChevronLeft className="size-3.5 text-muted-foreground" aria-hidden="true" />
                        </Link>
                        <ul className="flex flex-col gap-1.5 ps-2.5">
                          {group.children.map((leaf) => (
                            <li key={leaf}>
                              <Link
                                href={`/category/${encodeURIComponent(createPersianSlug(leaf))}`}
                                onClick={() => setMegaOpen(false)}
                                className="block py-0.5 text-xs text-muted-foreground transition-colors hover:text-primary"
                              >
                                {leaf}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* باکس جستجوی موبایل */}
      <div className="border-t border-border/60 px-4 py-2 lg:hidden">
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
              className="h-10 rounded-xl border-transparent bg-muted/70 ps-10 pe-4 text-sm"
            />
          </div>
        </form>
      </div>
    </header>
  );
}
