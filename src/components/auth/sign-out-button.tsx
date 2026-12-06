"use client";

import * as React from "react";
import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";

export interface SignOutButtonProps {
  label: string;
  callbackUrl?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
}

export function SignOutButton({
  label,
  callbackUrl = "/",
  variant = "outline",
  size = "sm",
}: SignOutButtonProps): React.JSX.Element {
  const [pending, setPending] = React.useState(false);

  async function handleSignOut(): Promise<void> {
    setPending(true);
    await signOut({ callbackUrl });
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      disabled={pending}
      onClick={() => void handleSignOut()}
    >
      <LogOut className="size-4 rtl:-scale-x-100" aria-hidden="true" />
      <span>{label}</span>
    </Button>
  );
}
