import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getDictionary } from "@/i18n";
import { formatMoneyFa } from "@/lib/money";
import { toPersianDigits } from "@/lib/persian";

const t = getDictionary();

export default function AdminOverviewPage(): React.JSX.Element {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Badge variant="success">{t.admin.shell.phaseBadge}</Badge>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="rounded-xl">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {t.admin.kpis.todaySales}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="tabular-fa text-xl font-extrabold text-foreground">
              {formatMoneyFa(0n, "TOMAN")}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {t.admin.kpis.pendingOrders}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="tabular-fa text-xl font-extrabold text-foreground">
              {toPersianDigits(0)}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {t.admin.kpis.lowStockItems}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="tabular-fa text-xl font-extrabold text-foreground">
              {toPersianDigits(0)}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              {t.admin.kpis.smsQueueStatus}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm font-bold text-info">
              {t.admin.kpis.readyStatus}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
