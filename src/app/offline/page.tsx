import * as React from "react";
import Link from "next/link";
import { WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function OfflinePage(): React.JSX.Element {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md text-center">
        <CardHeader className="items-center gap-3">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-accent text-primary">
            <WifiOff className="size-7" aria-hidden="true" />
          </span>
          <CardTitle className="text-xl font-extrabold">
            اتصال اینترنت برقرار نیست
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            لطفاً اتصال اینترنت خود را بررسی کرده و دوباره تلاش کنید.
          </p>
          <Button asChild size="lg">
            <Link href="/">تلاش مجدد</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
