"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatWithThousandSeparator } from "@/lib/money";

export interface SalesChartPoint {
  label: string;
  salesToman: number;
}

export function SalesChart({
  data,
}: {
  data: SalesChartPoint[];
}): React.JSX.Element {
  return (
    <div className="h-72 w-full" dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 16, left: 8, bottom: 0 }}>
          <defs>
            <linearGradient id="kokamSalesGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#EA580C" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#EA580C" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#475569" }} />
          <YAxis tick={{ fontSize: 11, fill: "#475569" }} />
          <Tooltip
            formatter={(val) => {
              const num = typeof val === "number" ? val : Number(val ?? 0);
              return [
                `${formatWithThousandSeparator(BigInt(Math.trunc(num)))} تومان`,
                "فروش",
              ];
            }}
          />
          <Area
            type="monotone"
            dataKey="salesToman"
            stroke="#EA580C"
            strokeWidth={2.5}
            fillOpacity={1}
            fill="url(#kokamSalesGrad)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
