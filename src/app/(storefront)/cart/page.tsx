"use client";

import * as React from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getDictionary } from "@/i18n";
import { formatMoneyFa } from "@/lib/money";
import { toPersianDigits } from "@/lib/persian";

const t = getDictionary();

interface ClientCartItem {
  productId: string;
  variantId: string | null;
  productName: string;
  productSlug: string;
  variantTitle: string | null;
  unitPriceRial: string;
  quantity: number;
  lineTotalRial: string;
}

interface ClientCartData {
  items: ClientCartItem[];
  couponCode: string | null;
  subtotalRial: string;
}

export default function CartPage(): React.JSX.Element {
  const [cart, setCart] = React.useState<ClientCartData | null>(null);
  const [couponInput, setCouponInput] = React.useState("");
  const [discountRial, setDiscountRial] = React.useState<bigint>(0n);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const loadCart = React.useCallback(async () => {
    const res = await fetch("/api/cart", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as { ok: boolean; cart?: ClientCartData };
      if (json.cart) setCart(json.cart);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    fetch("/api/cart", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { ok: boolean; cart?: ClientCartData } | null) => {
        if (active && json?.cart) setCart(json.cart);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  async function updateQty(
    item: ClientCartItem,
    exactQty: number,
  ): Promise<void> {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: item.productId,
          variantId: item.variantId,
          quantityDelta: 0,
          setExactQuantity: exactQty,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        cart?: ClientCartData;
        message?: string;
      };
      if (!res.ok || !data.ok) {
        setFeedback(data.message ?? "خطا در بروزرسانی سبد خرید");
        return;
      }
      if (data.cart) setCart(data.cart);
    } finally {
      setBusy(false);
    }
  }

  async function applyCoupon(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/cart/coupon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: couponInput }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        discountRial?: string;
        message?: string;
      };
      if (!res.ok || !data.ok) {
        setFeedback(data.message ?? "کد تخفیف معتبر نیست");
        return;
      }
      setDiscountRial(BigInt(data.discountRial ?? "0"));
      await loadCart();
    } finally {
      setBusy(false);
    }
  }

  const subtotalRial = BigInt(cart?.subtotalRial ?? "0");
  const payablePreview =
    subtotalRial > discountRial ? subtotalRial - discountRial : 0n;

  if (cart && cart.items.length === 0) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-16 text-center">
        <span className="flex size-16 items-center justify-center rounded-3xl bg-accent text-primary">
          <ShoppingBag className="size-8" aria-hidden="true" />
        </span>
        <h1 className="text-xl font-extrabold text-foreground">
          {t.checkout.cart.emptyTitle}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t.checkout.cart.emptyDesc}
        </p>
        <Button asChild size="lg">
          <Link href="/products">{t.checkout.cart.browseShop}</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 lg:px-6">
      <h1 className="text-2xl font-extrabold text-foreground">
        {t.checkout.cart.title}
      </h1>

      {feedback ? (
        <div className="rounded-xl border border-warning/40 bg-warning-soft px-4 py-2.5 text-xs font-medium text-warning-foreground">
          {feedback}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-8">
          {(cart?.items ?? []).map((item) => (
            <Card key={`${item.productId}-${item.variantId ?? "s"}`}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="flex flex-col gap-1">
                  <Link
                    href={`/product/${encodeURIComponent(item.productSlug)}`}
                    className="text-sm font-bold text-foreground hover:text-primary"
                  >
                    {item.productName}
                  </Link>
                  {item.variantTitle ? (
                    <span className="text-xs text-muted-foreground">
                      {item.variantTitle}
                    </span>
                  ) : null}
                  <span className="tabular-fa text-xs font-semibold text-primary">
                    {formatMoneyFa(BigInt(item.unitPriceRial), "TOMAN")}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center rounded-full border border-border bg-background p-1">
                    <button
                      type="button"
                      aria-label="افزایش تعداد"
                      disabled={busy}
                      onClick={() => void updateQty(item, item.quantity + 1)}
                      className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-full hover:bg-secondary"
                    >
                      <Plus className="size-4" aria-hidden="true" />
                    </button>
                    <span className="tabular-fa min-w-8 text-center text-sm font-bold">
                      {toPersianDigits(item.quantity)}
                    </span>
                    <button
                      type="button"
                      aria-label="کاهش تعداد"
                      disabled={busy}
                      onClick={() => void updateQty(item, item.quantity - 1)}
                      className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-full hover:bg-secondary"
                    >
                      {item.quantity <= 1 ? (
                        <Trash2
                          className="size-4 text-destructive"
                          aria-hidden="true"
                        />
                      ) : (
                        <Minus className="size-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  <span className="tabular-fa min-w-28 text-end text-sm font-extrabold text-foreground">
                    {formatMoneyFa(BigInt(item.lineTotalRial), "TOMAN")}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="lg:col-span-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {t.checkout.checkout.summaryTitle}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <form onSubmit={applyCoupon} className="flex gap-2">
                <Input
                  value={couponInput}
                  onChange={(ev) => setCouponInput(ev.target.value)}
                  placeholder={t.checkout.cart.couponPlaceholder}
                />
                <Button type="submit" variant="outline" disabled={busy}>
                  {t.checkout.cart.applyCoupon}
                </Button>
              </form>

              <div className="flex flex-col gap-2 border-t border-border pt-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {t.checkout.cart.subtotal}
                  </span>
                  <span className="tabular-fa font-bold">
                    {formatMoneyFa(subtotalRial, "TOMAN")}
                  </span>
                </div>
                {discountRial > 0n ? (
                  <div className="flex justify-between text-success">
                    <span>{t.checkout.cart.discount}</span>
                    <span className="tabular-fa font-bold">
                      {`${formatMoneyFa(discountRial, "TOMAN")} -`}
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between border-t border-border pt-2 text-base font-extrabold">
                  <span>{t.checkout.checkout.payableTotal}</span>
                  <span className="tabular-fa text-primary">
                    {formatMoneyFa(payablePreview, "TOMAN")}
                  </span>
                </div>
              </div>

              <Button asChild size="lg" className="w-full">
                <Link href="/checkout">
                  {t.checkout.cart.proceedToCheckout}
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
