import * as React from "react";
import Link from "next/link";
import { PhoneCall, ShieldCheck, ShoppingBasket } from "lucide-react";
import { getDictionary } from "@/i18n";

const t = getDictionary();

export function StorefrontFooter(): React.JSX.Element {
  return (
    <footer className="mt-16 border-t border-border bg-background-subtle pb-24 lg:pb-10">
      <div className="mx-auto max-w-7xl px-4 py-10 lg:px-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                <ShoppingBasket className="size-5" aria-hidden="true" />
              </span>
              <span className="text-lg font-extrabold text-foreground">
                {t.common.brand.name}
              </span>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {t.common.brand.tagline}
            </p>
            <div className="mt-1 flex items-center gap-2 text-sm font-semibold text-foreground">
              <PhoneCall className="size-4 text-primary" aria-hidden="true" />
              <span className="tabular-fa">{t.common.footer.supportPhone}</span>
            </div>
            <p className="text-xs text-muted-foreground">
              {t.common.footer.supportHours}
            </p>
          </div>

          <div className="flex flex-col gap-2.5">
            <h2 className="text-sm font-bold text-foreground">
              {t.common.footer.quickLinksTitle}
            </h2>
            <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
              <li>
                <Link href="/products" className="hover:text-primary">
                  {t.common.nav.products}
                </Link>
              </li>
              <li>
                <Link href="/blog" className="hover:text-primary">
                  {t.common.nav.blog}
                </Link>
              </li>
              <li>
                <Link href="/about-us" className="hover:text-primary">
                  {t.common.nav.about}
                </Link>
              </li>
              <li>
                <Link href="/contact-us" className="hover:text-primary">
                  {t.common.nav.contact}
                </Link>
              </li>
            </ul>
          </div>

          <div className="flex flex-col gap-2.5">
            <h2 className="text-sm font-bold text-foreground">
              {t.common.footer.customerServiceTitle}
            </h2>
            <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
              <li>
                <Link href="/track-order" className="hover:text-primary">
                  {t.common.nav.trackOrder}
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-primary">
                  {t.common.footer.faq}
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-primary">
                  {t.common.footer.terms}
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-primary">
                  {t.common.footer.privacy}
                </Link>
              </li>
            </ul>
          </div>

          <div className="flex flex-col gap-3">
            <h2 className="text-sm font-bold text-foreground">
              {t.common.footer.trustTitle}
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex min-h-24 flex-col items-center justify-center gap-1.5 rounded-2xl border border-border bg-card p-3 text-center text-xs text-muted-foreground">
                <ShieldCheck
                  className="size-6 text-success"
                  aria-hidden="true"
                />
                <span>{t.common.footer.enamadPlaceholder}</span>
              </div>
              <div className="flex min-h-24 flex-col items-center justify-center gap-1.5 rounded-2xl border border-border bg-card p-3 text-center text-xs text-muted-foreground">
                <ShieldCheck className="size-6 text-info" aria-hidden="true" />
                <span>{t.common.footer.samandehiPlaceholder}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 border-t border-border pt-6 text-center text-xs text-muted-foreground">
          {t.common.footer.copyright}
        </div>
      </div>
    </footer>
  );
}
