import * as React from "react";
import Link from "next/link";
import { CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toPersianDigits } from "@/lib/persian";

export const dynamic = "force-dynamic";

export default async function PaymentCallbackPage(props: {
  searchParams: Promise<{
    ok?: string;
    order?: string;
    refId?: string;
    msg?: string;
  }>;
}): Promise<React.JSX.Element> {
  const sp = await props.searchParams;
  const isSuccess = sp.ok === "1";

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-12">
      <Card className="w-full text-center">
        <CardHeader className="items-center gap-3">
          {isSuccess ? (
            <CheckCircle2
              className="size-14 text-success"
              aria-hidden="true"
            />
          ) : (
            <XCircle
              className="size-14 text-destructive"
              aria-hidden="true"
            />
          )}
          <CardTitle className="text-xl font-extrabold">
            {isSuccess ? "پرداخت و ثبت سفارش موفق" : "پرداخت ناموفق یا لغوشده"}
          </CardTitle>
        </CardHeader>

        <CardContent className="flex flex-col gap-4 text-sm">
          <p className="leading-6 text-muted-foreground">
            {sp.msg ??
              (isSuccess
                ? "سفارش شما با موفقیت ثبت و تایید شد."
                : "تراکنش تکمیل نشد. در صورت کسر وجه، مبلغ ظرف ۷۲ ساعت توسط بانک بازگردانده می‌شود.")}
          </p>

          {sp.order ? (
            <div className="rounded-xl border border-border bg-background p-3">
              <span className="text-xs text-muted-foreground">شماره سفارش: </span>
              <strong className="tabular-fa font-bold text-foreground">
                {toPersianDigits(sp.order)}
              </strong>
            </div>
          ) : null}

          {sp.refId ? (
            <div className="rounded-xl border border-border bg-background p-3">
              <span className="text-xs text-muted-foreground">کد پیگیری بانکی: </span>
              <strong className="tabular-fa font-bold text-success">
                {toPersianDigits(sp.refId)}
              </strong>
            </div>
          ) : null}

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Button asChild>
              <Link href="/account">پیگیری سفارش‌های من</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/">بازگشت به فروشگاه</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
