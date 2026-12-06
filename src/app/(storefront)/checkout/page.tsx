"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MapPin, Plus, ShieldCheck, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getDictionary } from "@/i18n";
import { calculateOrderTotals, formatMoneyFa } from "@/lib/money";
import { toEnglishDigits, toPersianDigits } from "@/lib/persian";
import { IRAN_PROVINCES } from "@/lib/persian/provinces";

const t = getDictionary();

interface AddressItem {
  id: string;
  title: string;
  recipientName: string;
  recipientPhone: string;
  province: string;
  city: string;
  postalCode: string;
  fullAddress: string;
}

interface ShippingOption {
  methodId: string;
  name: string;
  costRial: string;
  isFree: boolean;
  estimatedDaysMin: number;
  estimatedDaysMax: number;
  supportsCod: boolean;
}

export default function CheckoutPage(): React.JSX.Element {
  const router = useRouter();
  const [addresses, setAddresses] = React.useState<AddressItem[]>([]);
  const [selectedAddressId, setSelectedAddressId] = React.useState("");
  const [shippingOptions, setShippingOptions] = React.useState<ShippingOption[]>([]);
  const [selectedShippingId, setSelectedShippingId] = React.useState("");
  const [paymentMethod, setPaymentMethod] = React.useState<
    "ONLINE_GATEWAY" | "CASH_ON_DELIVERY"
  >("ONLINE_GATEWAY");
  const [subtotalRial, setSubtotalRial] = React.useState(0n);
  const [discountRial, setDiscountRial] = React.useState(0n);
  const [taxRatePercent, setTaxRatePercent] = React.useState(0);
  const [note, setNote] = React.useState("");

  // فرم افزودن آدرس جدید
  const [showNewAddress, setShowNewAddress] = React.useState(false);
  const [addrTitle, setAddrTitle] = React.useState("منزل");
  const [recipientName, setRecipientName] = React.useState("");
  const [recipientPhone, setRecipientPhone] = React.useState("");
  const [province, setProvince] = React.useState("تهران");
  const [city, setCity] = React.useState("تهران");
  const [postalCode, setPostalCode] = React.useState("");
  const [fullAddress, setFullAddress] = React.useState("");

  const [busy, setBusy] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const loadAddresses = React.useCallback(async () => {
    const res = await fetch("/api/addresses", { cache: "no-store" });
    if (res.status === 401) {
      router.push("/login?callbackUrl=/checkout");
      return;
    }
    if (res.ok) {
      const json = (await res.json()) as { ok: boolean; addresses?: AddressItem[] };
      const list = json.addresses ?? [];
      setAddresses(list);
      if (list[0] && !selectedAddressId) {
        setSelectedAddressId(list[0].id);
      }
      if (list.length === 0) {
        setShowNewAddress(true);
      }
    }
  }, [router, selectedAddressId]);

  React.useEffect(() => {
    let active = true;
    fetch("/api/addresses", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          router.push("/login?callbackUrl=/checkout");
          return null;
        }
        return res.ok ? ((await res.json()) as { ok: boolean; addresses?: AddressItem[] }) : null;
      })
      .then((json) => {
        if (!active || !json) return;
        const list = json.addresses ?? [];
        setAddresses(list);
        if (list[0]) {
          setSelectedAddressId((prev) => prev || list[0]!.id);
        }
        if (list.length === 0) {
          setShowNewAddress(true);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [router]);

  React.useEffect(() => {
    if (!selectedAddressId) return;
    void (async () => {
      const res = await fetch("/api/shipping/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ addressId: selectedAddressId }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          ok: boolean;
          subtotalRial?: string;
          discountRial?: string;
          taxRatePercent?: number;
          options?: ShippingOption[];
        };
        setSubtotalRial(BigInt(data.subtotalRial ?? "0"));
        setDiscountRial(BigInt(data.discountRial ?? "0"));
        setTaxRatePercent(data.taxRatePercent ?? 0);
        const opts = data.options ?? [];
        setShippingOptions(opts);
        if (opts[0]) setSelectedShippingId(opts[0].methodId);
      }
    })();
  }, [selectedAddressId]);

  async function handleCreateAddress(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: addrTitle,
          recipientName,
          recipientPhone,
          province,
          city,
          postalCode,
          fullAddress,
          isDefault: true,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        address?: AddressItem;
        message?: string;
      };
      if (!res.ok || !data.ok || !data.address) {
        setErrorMsg(data.message ?? "خطا در ثبت نشانی");
        return;
      }
      setShowNewAddress(false);
      setSelectedAddressId(data.address.id);
      await loadAddresses();
    } finally {
      setBusy(false);
    }
  }

  async function handlePlaceOrder(): Promise<void> {
    if (!selectedAddressId || !selectedShippingId) {
      setErrorMsg("لطفاً نشانی و روش ارسال را انتخاب کنید.");
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          addressId: selectedAddressId,
          shippingMethodId: selectedShippingId,
          paymentMethod,
          customerNote: note,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        orderNumber?: string;
        paymentMethod?: string;
        paymentUrl?: string;
        message?: string;
      };
      if (!res.ok || !data.ok) {
        setErrorMsg(data.message ?? "خطا در ثبت سفارش");
        return;
      }
      if (data.paymentUrl) {
        window.location.assign(data.paymentUrl);
        return;
      }
      router.push(
        `/payment/callback?ok=1&order=${encodeURIComponent(data.orderNumber ?? "")}&msg=${encodeURIComponent("سفارش پرداخت در محل شما با موفقیت ثبت شد.")}`,
      );
    } finally {
      setBusy(false);
    }
  }

  const activeShipping = shippingOptions.find(
    (s) => s.methodId === selectedShippingId,
  );
  const pricing = calculateOrderTotals({
    subtotalRial,
    discountRial,
    taxRatePercent,
    shippingCostRial: activeShipping ? BigInt(activeShipping.costRial) : 0n,
  });

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 lg:px-6">
      <h1 className="text-2xl font-extrabold text-foreground">
        {t.checkout.checkout.title}
      </h1>

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive-soft px-4 py-3 text-xs font-medium text-destructive"
        >
          {errorMsg}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-5 lg:col-span-8">
          {/* ۱. نشانی */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <MapPin className="size-4 text-primary" aria-hidden="true" />
                <span>{t.checkout.checkout.addressSection}</span>
              </CardTitle>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowNewAddress((v) => !v)}
              >
                <Plus className="size-3.5" aria-hidden="true" />
                <span>{t.checkout.checkout.addAddress}</span>
              </Button>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {addresses.map((addr) => (
                <label
                  key={addr.id}
                  className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-3.5 hover:border-primary/50"
                >
                  <input
                    type="radio"
                    name="selectedAddress"
                    checked={selectedAddressId === addr.id}
                    onChange={() => setSelectedAddressId(addr.id)}
                    className="mt-1 size-4 accent-primary"
                  />
                  <div className="flex flex-col gap-1 text-xs">
                    <span className="text-sm font-bold text-foreground">
                      {`${addr.title} — ${addr.recipientName}`}
                    </span>
                    <span className="text-muted-foreground">
                      {`${addr.province}، ${addr.city}، ${addr.fullAddress}`}
                    </span>
                    <span className="tabular-fa text-muted-foreground">
                      {`کدپستی: ${toPersianDigits(addr.postalCode)} | موبایل: ${toPersianDigits(addr.recipientPhone)}`}
                    </span>
                  </div>
                </label>
              ))}

              {showNewAddress ? (
                <form
                  onSubmit={handleCreateAddress}
                  className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-background p-4 sm:grid-cols-2"
                >
                  <Input
                    value={addrTitle}
                    onChange={(ev) => setAddrTitle(ev.target.value)}
                    placeholder="عنوان نشانی (مثلاً منزل)"
                    required
                  />
                  <Input
                    value={recipientName}
                    onChange={(ev) => setRecipientName(ev.target.value)}
                    placeholder="نام و نام خانوادگی گیرنده"
                    required
                  />
                  <Input
                    value={recipientPhone}
                    onChange={(ev) =>
                      setRecipientPhone(toEnglishDigits(ev.target.value))
                    }
                    placeholder="موبایل گیرنده (۰۹۱۲...)"
                    inputMode="numeric"
                    required
                  />
                  <Input
                    value={postalCode}
                    onChange={(ev) =>
                      setPostalCode(toEnglishDigits(ev.target.value))
                    }
                    placeholder="کدپستی ۱۰ رقمی"
                    inputMode="numeric"
                    required
                  />
                  <select
                    value={province}
                    onChange={(ev) => setProvince(ev.target.value)}
                    className="min-h-11 rounded-xl border border-input bg-card px-3 text-sm"
                  >
                    {IRAN_PROVINCES.map((prov) => (
                      <option key={prov} value={prov}>
                        {prov}
                      </option>
                    ))}
                  </select>
                  <Input
                    value={city}
                    onChange={(ev) => setCity(ev.target.value)}
                    placeholder="شهر"
                    required
                  />
                  <Input
                    value={fullAddress}
                    onChange={(ev) => setFullAddress(ev.target.value)}
                    placeholder="نشانی کامل پستی..."
                    required
                    className="sm:col-span-2"
                  />
                  <Button type="submit" disabled={busy} className="sm:col-span-2">
                    ذخیره نشانی
                  </Button>
                </form>
              ) : null}
            </CardContent>
          </Card>

          {/* ۲. روش ارسال */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Truck className="size-4 text-primary" aria-hidden="true" />
                <span>{t.checkout.checkout.shippingSection}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2.5">
              {shippingOptions.map((opt) => (
                <label
                  key={opt.methodId}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border p-3.5"
                >
                  <span className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="shippingMethod"
                      checked={selectedShippingId === opt.methodId}
                      onChange={() => setSelectedShippingId(opt.methodId)}
                      className="size-4 accent-primary"
                    />
                    <span className="text-sm font-semibold text-foreground">
                      {opt.name}
                    </span>
                  </span>
                  <span className="tabular-fa text-sm font-bold text-primary">
                    {opt.isFree
                      ? t.checkout.checkout.freeShipping
                      : formatMoneyFa(BigInt(opt.costRial), "TOMAN")}
                  </span>
                </label>
              ))}
            </CardContent>
          </Card>

          {/* ۳. روش پرداخت */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="size-4 text-success" aria-hidden="true" />
                <span>{t.checkout.checkout.paymentSection}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2.5">
              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border p-3.5">
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === "ONLINE_GATEWAY"}
                  onChange={() => setPaymentMethod("ONLINE_GATEWAY")}
                  className="size-4 accent-primary"
                />
                <span className="text-sm font-semibold">
                  {t.checkout.checkout.onlineGateway}
                </span>
              </label>

              {activeShipping?.supportsCod ? (
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border p-3.5">
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === "CASH_ON_DELIVERY"}
                    onChange={() => setPaymentMethod("CASH_ON_DELIVERY")}
                    className="size-4 accent-primary"
                  />
                  <span className="text-sm font-semibold">
                    {t.checkout.checkout.codMethod}
                  </span>
                </label>
              ) : null}

              <Input
                value={note}
                onChange={(ev) => setNote(ev.target.value)}
                placeholder={t.checkout.checkout.notePlaceholder}
                className="mt-2"
              />
            </CardContent>
          </Card>
        </div>

        {/* خلاصه فاکتور */}
        <div className="lg:col-span-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {t.checkout.checkout.summaryTitle}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  {t.checkout.cart.subtotal}
                </span>
                <span className="tabular-fa font-semibold">
                  {formatMoneyFa(pricing.subtotalRial, "TOMAN")}
                </span>
              </div>
              {pricing.discountRial > 0n ? (
                <div className="flex justify-between text-success">
                  <span>{t.checkout.cart.discount}</span>
                  <span className="tabular-fa font-semibold">
                    {`${formatMoneyFa(pricing.discountRial, "TOMAN")} -`}
                  </span>
                </div>
              ) : null}
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  {t.checkout.checkout.shippingCost}
                </span>
                <span className="tabular-fa font-semibold">
                  {pricing.shippingCostRial === 0n
                    ? t.checkout.checkout.freeShipping
                    : formatMoneyFa(pricing.shippingCostRial, "TOMAN")}
                </span>
              </div>
              {pricing.taxAmountRial > 0n ? (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {t.checkout.checkout.taxLabel}
                  </span>
                  <span className="tabular-fa font-semibold">
                    {formatMoneyFa(pricing.taxAmountRial, "TOMAN")}
                  </span>
                </div>
              ) : null}

              <div className="flex justify-between border-t border-border pt-3 text-base font-extrabold">
                <span>{t.checkout.checkout.payableTotal}</span>
                <span className="tabular-fa text-primary">
                  {formatMoneyFa(pricing.payableAmountRial, "TOMAN")}
                </span>
              </div>

              <Button
                type="button"
                size="lg"
                disabled={busy || !selectedAddressId || !selectedShippingId}
                onClick={() => void handlePlaceOrder()}
                className="mt-2 w-full"
              >
                {t.checkout.checkout.submitOrder}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
