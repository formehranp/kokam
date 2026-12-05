import * as React from "react";
import Link from "next/link";
import {
  BarChart3,
  Boxes,
  ExternalLink,
  FileText,
  FolderTree,
  LayoutDashboard,
  MessageSquareText,
  Percent,
  Settings,
  ShoppingBag,
  Truck,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getDictionary } from "@/i18n";

const t = getDictionary();

const ADMIN_NAV = [
  { href: "/admin", label: t.admin.menu.overview, Icon: LayoutDashboard },
  { href: "/admin/products", label: t.admin.menu.products, Icon: Boxes },
  { href: "/admin/categories", label: t.admin.menu.categories, Icon: FolderTree },
  { href: "/admin/orders", label: t.admin.menu.orders, Icon: ShoppingBag },
  { href: "/admin/customers", label: t.admin.menu.customers, Icon: Users },
  { href: "/admin/marketing", label: t.admin.menu.marketing, Icon: Percent },
  { href: "/admin/shipping-tax", label: t.admin.menu.shippingTax, Icon: Truck },
  { href: "/admin/sms", label: t.admin.menu.sms, Icon: MessageSquareText },
  { href: "/admin/cms", label: t.admin.menu.cms, Icon: FileText },
  { href: "/admin/reports", label: t.admin.menu.reports, Icon: BarChart3 },
  { href: "/admin/settings", label: t.admin.menu.settings, Icon: Settings },
] as const;

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <div className="admin-shell flex min-h-dvh bg-background text-foreground">
      <aside className="hidden w-64 shrink-0 flex-col border-e border-border bg-card lg:flex">
        <div className="flex items-center justify-between border-b border-border p-4">
          <span className="text-base font-extrabold text-foreground">
            {t.admin.shell.title}
          </span>
          <Badge variant="soft">{t.admin.roles.SUPER_ADMIN}</Badge>
        </div>
        <nav className="flex flex-1 flex-col gap-1 p-3">
          {ADMIN_NAV.map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex min-h-10 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
            >
              <Icon className="size-4 text-primary" aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 lg:px-6">
          <div>
            <h1 className="text-base font-bold text-foreground sm:text-lg">
              {t.admin.shell.title}
            </h1>
            <p className="text-xs text-muted-foreground">
              {t.admin.shell.subtitle}
            </p>
          </div>
          <Button asChild variant="outline" size="sm" className="min-h-10">
            <Link href="/">
              <span>{t.admin.shell.viewStorefront}</span>
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </header>
        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
