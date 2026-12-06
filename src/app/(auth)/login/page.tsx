"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { ArrowLeft, KeyRound, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getDictionary } from "@/i18n";
import {
  normalizeIranianPhone,
  toEnglishDigits,
  toPersianDigits,
} from "@/lib/persian";

const t = getDictionary();

function formatCountdown(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${toPersianDigits(String(mins).padStart(2, "0"))}:${toPersianDigits(String(secs).padStart(2, "0"))}`;
}

function LoginFormContent(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawCallback = searchParams.get("callbackUrl") ?? "/account";
  const safeCallbackUrl = rawCallback.startsWith("/") && !rawCallback.startsWith("//")
    ? rawCallback
    : "/account";

  const [step, setStep] = React.useState<"PHONE" | "OTP">("PHONE");
  const [phone, setPhone] = React.useState("");
  const [otpCode, setOtpCode] = React.useState("");
  const [secondsLeft, setSecondsLeft] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1_000);
    return () => window.clearInterval(timer);
  }, [secondsLeft]);

  async function handleRequestOtp(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setErrorMessage(null);

    const normalized = normalizeIranianPhone(phone);
    if (!normalized) {
      setErrorMessage(t.auth.errors.invalidPhone);
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: normalized, purpose: "LOGIN" }),
      });

      const data = (await response.json()) as {
        ok: boolean;
        expiresInSeconds?: number;
        message?: string;
      };

      if (!response.ok || !data.ok) {
        setErrorMessage(data.message ?? t.auth.errors.rateLimited);
        return;
      }

      setPhone(normalized);
      setStep("OTP");
      setSecondsLeft(data.expiresInSeconds ?? 120);
    } catch {
      setErrorMessage(t.auth.errors.networkError);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setErrorMessage(null);

    const cleanCode = toEnglishDigits(otpCode).trim();
    if (!/^\d{5,6}$/.test(cleanCode)) {
      setErrorMessage(t.auth.errors.invalidCredentials);
      return;
    }

    setIsLoading(true);
    try {
      const result = await signIn("phone-otp", {
        phone,
        code: cleanCode,
        purpose: "LOGIN",
        redirect: false,
      });

      if (!result || result.error) {
        setErrorMessage(t.auth.errors.invalidCredentials);
        return;
      }

      router.push(safeCallbackUrl);
      router.refresh();
    } catch {
      setErrorMessage(t.auth.errors.networkError);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Card className="border-border shadow-[var(--shadow-floating)]">
      <CardHeader className="gap-2 text-start">
        <CardTitle className="text-xl font-extrabold text-foreground">
          {step === "PHONE"
            ? t.auth.customerLogin.title
            : t.auth.customerLogin.otpStepTitle}
        </CardTitle>
        <CardDescription className="leading-6">
          {step === "PHONE" ? (
            t.auth.customerLogin.subtitle
          ) : (
            <span>
              {t.auth.customerLogin.otpStepSubtitlePrefix}{" "}
              <strong className="tabular-fa font-bold text-foreground" dir="ltr">
                {toPersianDigits(phone)}
              </strong>{" "}
              {t.auth.customerLogin.otpStepSubtitleSuffix}
            </span>
          )}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        {errorMessage ? (
          <div
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive-soft px-3.5 py-2.5 text-xs font-medium text-destructive"
          >
            {errorMessage}
          </div>
        ) : null}

        {step === "PHONE" ? (
          <form onSubmit={handleRequestOtp} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <label
                htmlFor="customer-phone"
                className="text-sm font-semibold text-foreground"
              >
                {t.auth.customerLogin.phoneLabel}
              </label>
              <div className="relative">
                <Smartphone
                  className="pointer-events-none absolute top-1/2 start-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="customer-phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  dir="ltr"
                  value={phone}
                  onChange={(ev) => setPhone(toEnglishDigits(ev.target.value))}
                  placeholder={t.auth.customerLogin.phonePlaceholder}
                  className="tabular-fa ps-10 text-end"
                  required
                />
              </div>
            </div>

            <Button type="submit" size="lg" disabled={isLoading} className="w-full">
              <span>
                {isLoading
                  ? t.auth.customerLogin.sendingOtp
                  : t.auth.customerLogin.sendOtpButton}
              </span>
              <ArrowLeft className="size-4" aria-hidden="true" />
            </Button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <label
                htmlFor="customer-otp"
                className="text-sm font-semibold text-foreground"
              >
                {t.auth.customerLogin.otpLabel}
              </label>
              <div className="relative">
                <KeyRound
                  className="pointer-events-none absolute top-1/2 start-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="customer-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  dir="ltr"
                  value={otpCode}
                  onChange={(ev) => setOtpCode(toEnglishDigits(ev.target.value))}
                  placeholder={t.auth.customerLogin.otpPlaceholder}
                  className="tabular-fa ps-10 text-center text-lg font-bold tracking-[0.35em]"
                  required
                />
              </div>
            </div>

            <Button type="submit" size="lg" disabled={isLoading} className="w-full">
              <span>
                {isLoading
                  ? t.auth.customerLogin.verifyingOtp
                  : t.auth.customerLogin.verifyOtpButton}
              </span>
            </Button>

            <div className="flex items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setStep("PHONE");
                  setOtpCode("");
                  setErrorMessage(null);
                }}
                className="min-h-11 font-semibold text-primary hover:underline"
              >
                {t.auth.customerLogin.editPhone}
              </button>

              {secondsLeft > 0 ? (
                <span className="tabular-fa text-muted-foreground">
                  {`${t.auth.customerLogin.resendCountdownPrefix} ${formatCountdown(secondsLeft)}`}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={(ev) => void handleRequestOtp(ev)}
                  disabled={isLoading}
                  className="min-h-11 font-semibold text-foreground hover:text-primary"
                >
                  {t.auth.customerLogin.resendButton}
                </button>
              )}
            </div>
          </form>
        )}

        <p className="border-t border-border pt-4 text-center text-xs leading-5 text-muted-foreground">
          {t.auth.customerLogin.termsNotice}
        </p>

        <div className="text-center">
          <Link
            href="/admin-login"
            className="inline-flex min-h-11 items-center text-xs font-medium text-muted-foreground hover:text-primary"
          >
            {t.auth.customerLogin.adminLoginLink}
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

export default function CustomerLoginPage(): React.JSX.Element {
  return (
    <React.Suspense fallback={null}>
      <LoginFormContent />
    </React.Suspense>
  );
}
