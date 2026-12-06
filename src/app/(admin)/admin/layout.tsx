import * as React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  BarChart3,
  Boxes,
  ExternalLink,
  FileText,
  FolderTree,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  Percent,
  Settings,
  ShoppingBag,
  Truck,
  Users,
} from "lucide-react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { getDictionary } from "@/i18n";
import {
  getVerifiedActor,
  hasPermission,
  isAdminPanelRole,
  type Permission,
} from "@/server/modules/rbac/permissions";

export const dynamic = "force-dynamic";

const t = getDictionary();

const ADMIN_NAV: ReadonlyArray<{
  href: string;
  label: string;
  permission: Permission;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    href: "/admin",
    label: t.admin.menu.overview,
    permission: "dashboard:view",
    Icon: LayoutDashboard,
  },
  {
    href: "/admin/products",
    label: t.admin.menu.products,
    permission: "products:read",
    Icon: Boxes,
  },
  {
    href: "/admin/categories",
    label: t.admin.menu.categories,
    permission: "categories:manage",
    Icon: FolderTree,
  },
  {
    href: "/admin/orders",
    label: t.admin.menu.orders,
    permission: "orders:read",
    Icon: ShoppingBag,
  },
  {
    href: "/admin/customers",
    label: t.admin.menu.customers,
    permission: "customers:read",
    Icon: Users,
  },
  {
    href: "/admin/marketing",
    label: t.admin.menu.marketing,
    permission: "marketing:manage",
    Icon: Percent,
  },
  {
    href: "/admin/shipping-tax",
    label: t.admin.menu.shippingTax,
    permission: "shipping_tax:manage",
    Icon: Truck,
  },
  {
    href: "/admin/sms",
    label: t.admin.menu.sms,
    permission: "sms:manage",
    Icon: MessageSquareText,
  },
  {
    href: "/admin/cms",
    label: t.admin.menu.cms,
    permission: "cms:manage",
    Icon: FileText,
  },
  {
    href: "/admin/reports",
    label: t.admin.menu.reports,
    permission: "reports:read",
    Icon: BarChart3,
  },
  {
    href: "/admin/settings",
    label: t.admin.menu.settings,
    permission: "settings:manage",
    Icon: Settings,
  },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}): Promise<React.JSX.Element> {
  const actor = await getVerifiedActor();
  if (!actor || !isAdminPanelRole(actor.role)) {
    redirect("/admin-login");
  }

  const visibleNav = ADMIN_NAV.filter((item) =>
    hasPermission(actor.role, item.permission),
  );
  const roleLabel = t.admin.roles[actor.role];

  return (
    <div className="admin-shell flex min-h-dvh bg-background text-foreground">
      <aside className="hidden w-64 shrink-0 flex-col border-e border-border bg-card lg:flex">
        <div className="flex items-center justify-between border-b border-border p-4">
          <span className="text-base font-extrabold text-foreground">
            {t.admin.shell.title}
          </span>
          <Badge variant="soft">{roleLabel}</Badge>
        </div>
        <nav className="flex flex-1 flex-col gap-1 p-3">
          {visibleNav.map(({ href, label, Icon }) => (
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

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 lg:px-6">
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
                  <SheetTitle>{t.admin.shell.title}</SheetTitle>
                </SheetHeader>
                <nav className="flex flex-col gap-1 px-3">
                  {visibleNav.map(({ href, label, Icon }) => (
                    <Link
                      key={href}
                      href={href}
                      className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-foreground hover:bg-secondary"
                    >
                      <Icon className="size-4 text-primary" aria-hidden="true" />
                      <span>{label}</span>
                    </Link>
                  ))}
                </nav>
              </SheetContent>
            </Sheet>

            <div>
              <h1 className="text-base font-bold text-foreground sm:text-lg">
                {t.admin.shell.title}
              </h1>
              <p className="hidden text-xs text-muted-foreground sm:block">
                {t.admin.shell.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm" className="min-h-10">
              <Link href="/">
                <span>{t.admin.shell.viewStorefront}</span>
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </Link>
            </Button>
            <SignOutButton
              label={t.admin.shell.signOut}
              callbackUrl="/admin-login"
              variant="ghost"
              size="sm"
            />
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
