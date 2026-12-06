import * as React from "react";
import Link from "next/link";
import { ShoppingBasket } from "lucide-react";
import { getDictionary } from "@/i18n";

const t = getDictionary();

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 py-8">
      <div className="mb-6 flex flex-col items-center gap-2 text-center">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 rounded-2xl p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex size-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
            <ShoppingBasket className="size-6" aria-hidden="true" />
          </span>
          <span className="text-2xl font-extrabold text-foreground">
            {t.common.brand.name}
          </span>
        </Link>
      </div>
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
