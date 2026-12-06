import * as React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LayoutDashboard, ShieldCheck, Smartphone } from "lucide-react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getDictionary } from "@/i18n";
import { toPersianDigits } from "@/lib/persian";
import {
  getVerifiedActor,
  isAdminPanelRole,
} from "@/server/modules/rbac/permissions";

export const dynamic = "force-dynamic";

const t = getDictionary();

export default async function CustomerAccountPage(): Promise<React.JSX.Element> {
  const actor = await getVerifiedActor();
  if (!actor) {
    redirect("/login?callbackUrl=/account");
  }

  const roleTitle = t.admin.roles[actor.role];

  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-8 lg:px-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-border">
          <div className="flex flex-col gap-1">
            <CardTitle className="text-xl font-extrabold">
              {t.storefront.account.title}
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              {actor.name ?? t.storefront.account.welcome}
            </p>
          </div>
          <Badge variant="soft">{roleTitle}</Badge>
        </CardHeader>

        <CardContent className="flex flex-col gap-5 pt-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex items-center gap-3 rounded-2xl border border-border bg-background p-4">
              <Smartphone className="size-5 text-primary" aria-hidden="true" />
              <div>
                <p className="text-xs text-muted-foreground">
                  {t.storefront.account.phoneLabel}
                </p>
                <p className="tabular-fa text-sm font-bold text-foreground" dir="ltr">
                  {toPersianDigits(actor.phone)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-border bg-background p-4">
              <ShieldCheck className="size-5 text-success" aria-hidden="true" />
              <div>
                <p className="text-xs text-muted-foreground">
                  {t.storefront.account.roleLabel}
                </p>
                <p className="text-sm font-bold text-foreground">{roleTitle}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            {isAdminPanelRole(actor.role) ? (
              <Button asChild variant="secondary">
                <Link href="/admin">
                  <LayoutDashboard className="size-4" aria-hidden="true" />
                  <span>{t.storefront.account.adminShortcut}</span>
                </Link>
              </Button>
            ) : (
              <span />
            )}

            <SignOutButton
              label={t.storefront.account.signOut}
              callbackUrl="/"
              variant="outline"
              size="default"
            />
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
