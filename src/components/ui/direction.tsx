"use client";

import * as React from "react";
import { Direction } from "radix-ui";

export interface DirectionProviderProps {
  dir?: "ltr" | "rtl";
  direction?: "ltr" | "rtl";
  children: React.ReactNode;
}

export function DirectionProvider({
  dir,
  direction = "rtl",
  children,
}: DirectionProviderProps): React.JSX.Element {
  const resolved = dir ?? direction;
  return (
    <Direction.DirectionProvider dir={resolved}>
      {children}
    </Direction.DirectionProvider>
  );
}

export const useDirection = Direction.useDirection;
