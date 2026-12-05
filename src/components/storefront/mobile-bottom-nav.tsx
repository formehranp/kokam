"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Grid2x2, Home, Search, ShoppingCart, User } from "lucide-react";
import { getDictionary } from "@/i18n";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";

const t = getDictionary();

const NAV_ITEMS = [
  { href: "/", label: t.common.nav.home, Icon: Home },
  { href: "/products", label: t.common.nav.categories, Icon: Grid2x2 },
  { href: "/products?focus=search", label: t.common.nav.search, Icon: Search },
  { href: "/cart", label: t.common.nav.cart, Icon: ShoppingCart, isCart: true },
  { href: "/account", label: t.common.nav.account, Icon: User },
] as const;

export function MobileBottomNav(): React.JSX.Element {
  const pathname = usePathname();
  const cartCount = 0;

  return (
    <nav
      aria-label={t.common.nav.home}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] shadow-[var(--shadow-sticky-bottom)] backdrop-blur-md lg:hidden"
    >
      <ul className="grid grid-cols-5 items-center gap-1 px-2 py-1">
        {NAV_ITEMS.map((item) => {
          const baseHref = item.href.split("?")[0] ?? "/";
          const isActive =
            baseHref === "/"
              ? pathname === "/"
              : pathname.startsWith(baseHref);
          const { Icon } = item;

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={cn(
                  "relative flex min-h-12 min-w-11 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-xs font-medium transition-colors",
                  isActive
                    ? "text-primary font-bold"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span className="relative">
                  <Icon className="size-5" aria-hidden="true" />
                  {"isCart" in item && item.isCart ? (
                    <span className="tabular-fa absolute -top-1.5 -end-2.5 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                      {toPersianDigits(cartCount)}
                    </span>
                  ) : null}
                </span>
                <span className="truncate">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
