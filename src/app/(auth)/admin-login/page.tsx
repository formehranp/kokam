"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Lock, Mail, ShieldAlert, Smartphone } from "lucide-react";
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
import { normalizeIranianPhone, toEnglishDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";

const t = getDictionary();

export default function AdminLoginPage(): React.JSX.Element {
  const router = useRouter();
  const [mode, setMode] = React.useState<"PASSWORD" | "OTP">("PASSWORD");

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");

  const [phone, setPhone] = React.useState("");
  const [otpSent, setOtpSent] = React.useState(false);
  const [otpCode, setOtpCode] = React.useState("");

  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  async function handlePasswordLogin(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);
    try {
      const result = await signIn("admin-password", {
        email: email.trim().toLowerCase(),
        password,
        redirect: false,
      });

      if (!result || result.error) {
        setErrorMessage(t.auth.errors.invalidCredentials);
        return;
      }

      router.push("/admin");
      router.refresh();
    } catch {
      setErrorMessage(t.auth.errors.networkError);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleAdminOtpRequest(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setErrorMessage(null);
    const normalized = normalizeIranianPhone(phone);
    if (!normalized) {
      setErrorMessage(t.auth.errors.invalidPhone);
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: normalized, purpose: "ADMIN_LOGIN" }),
      });
      const data = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setErrorMessage(data.message ?? t.auth.errors.rateLimited);
        return;
      }
      setPhone(normalized);
      setOtpSent(true);
    } catch {
      setErrorMessage(t.auth.errors.networkError);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleAdminOtpVerify(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);
    try {
      const result = await signIn("phone-otp", {
        phone,
        code: toEnglishDigits(otpCode).trim(),
        purpose: "ADMIN_LOGIN",
        redirect: false,
      });

      if (!result || result.error) {
        setErrorMessage(t.auth.errors.invalidCredentials);
        return;
      }

      router.push("/admin");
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
        <div className="flex items-center gap-2 text-primary">
          <ShieldAlert className="size-5" aria-hidden="true" />
          <CardTitle className="text-xl font-extrabold text-foreground">
            {t.auth.adminLogin.title}
          </CardTitle>
        </div>
        <CardDescription>{t.auth.adminLogin.subtitle}</CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        <div
          role="tablist"
          className="grid grid-cols-2 gap-1 rounded-2xl bg-secondary p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "PASSWORD"}
            onClick={() => {
              setMode("PASSWORD");
              setErrorMessage(null);
            }}
            className={cn(
              "min-h-11 rounded-xl text-xs font-semibold transition-colors",
              mode === "PASSWORD"
                ? "bg-card text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.auth.adminLogin.tabPassword}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "OTP"}
            onClick={() => {
              setMode("OTP");
              setErrorMessage(null);
            }}
            className={cn(
              "min-h-11 rounded-xl text-xs font-semibold transition-colors",
              mode === "OTP"
                ? "bg-card text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.auth.adminLogin.tabOtp}
          </button>
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive-soft px-3.5 py-2.5 text-xs font-medium text-destructive"
          >
            {errorMessage}
          </div>
        ) : null}

        {mode === "PASSWORD" ? (
          <form onSubmit={handlePasswordLogin} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-email"
                className="text-sm font-semibold text-foreground"
              >
                {t.auth.adminLogin.emailLabel}
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute top-1/2 start-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="admin-email"
                  type="email"
                  dir="ltr"
                  autoComplete="username"
                  value={email}
                  onChange={(ev) => setEmail(ev.target.value)}
                  placeholder={t.auth.adminLogin.emailPlaceholder}
                  className="ps-10 text-end"
                  required
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-password"
                className="text-sm font-semibold text-foreground"
              >
                {t.auth.adminLogin.passwordLabel}
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute top-1/2 start-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="admin-password"
                  type="password"
                  dir="ltr"
                  autoComplete="current-password"
                  minLength={8}
                  value={password}
                  onChange={(ev) => setPassword(ev.target.value)}
                  placeholder={t.auth.adminLogin.passwordPlaceholder}
                  className="ps-10 text-end"
                  required
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="admin"
              size="lg"
              disabled={isLoading}
              className="w-full"
            >
              {isLoading
                ? t.auth.adminLogin.signingIn
                : t.auth.adminLogin.signInButton}
            </Button>
          </form>
        ) : !otpSent ? (
          <form onSubmit={handleAdminOtpRequest} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-phone"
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
                  id="admin-phone"
                  type="tel"
                  inputMode="numeric"
                  dir="ltr"
                  value={phone}
                  onChange={(ev) => setPhone(toEnglishDigits(ev.target.value))}
                  placeholder={t.auth.customerLogin.phonePlaceholder}
                  className="tabular-fa ps-10 text-end"
                  required
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="admin"
              size="lg"
              disabled={isLoading}
              className="w-full"
            >
              {isLoading
                ? t.auth.customerLogin.sendingOtp
                : t.auth.customerLogin.sendOtpButton}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleAdminOtpVerify} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="admin-otp"
                className="text-sm font-semibold text-foreground"
              >
                {t.auth.customerLogin.otpLabel}
              </label>
              <Input
                id="admin-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                dir="ltr"
                value={otpCode}
                onChange={(ev) => setOtpCode(toEnglishDigits(ev.target.value))}
                placeholder={t.auth.customerLogin.otpPlaceholder}
                className="tabular-fa text-center text-lg font-bold tracking-[0.35em]"
                required
              />
            </div>

            <Button
              type="submit"
              variant="admin"
              size="lg"
              disabled={isLoading}
              className="w-full"
            >
              {isLoading
                ? t.auth.customerLogin.verifyingOtp
                : t.auth.adminLogin.signInButton}
            </Button>
          </form>
        )}

        <div className="border-t border-border pt-3 text-center">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center text-xs font-medium text-muted-foreground hover:text-primary"
          >
            {t.auth.adminLogin.backToStore}
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
