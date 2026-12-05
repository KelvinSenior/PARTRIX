"use client";

import { TrendingDown, TrendingUp } from "lucide-react";
import ColumnChart from "@/components/dashboard/ColumnChart";
import type { FinanceSummary } from "@/types/finance";
import type { SettingsDTO } from "@/types/settings";
import { appCard, appEyebrow } from "@/lib/appStyles";
import { formatAmount } from "@/lib/branding";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function shiftMonth(month: string, delta: number) {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function compact(value: number, settings: SettingsDTO) {
  const symbol = settings.localization?.currency?.symbol ?? "";
  if (Math.abs(value) >= 1_000_000) return `${symbol}${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (Math.abs(value) >= 1_000) return `${symbol}${(value / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
  return `${symbol}${Math.round(value)}`;
}

/**
 * Revenue vs expenses for the last N months (months without activity show as zero).
 * `endMonth` (YYYY-MM) comes from the server so the axis matches the workspace calendar.
 */
export default function RevenueChart({
  financeSummary,
  settings,
  endMonth,
  months = 6,
  title = "Revenue and expenses",
}: {
  financeSummary?: FinanceSummary | null;
  settings: SettingsDTO;
  endMonth?: string;
  months?: number;
  title?: string;
}) {
  const byMonth = new Map((financeSummary?.monthly ?? []).map((row) => [row.month, row]));
  const last = endMonth ?? financeSummary?.monthly.at(-1)?.month;
  const keys = last ? Array.from({ length: months }, (_, index) => shiftMonth(last, index - months + 1)) : [];
  const rows = keys.map((key) => {
    const entry = byMonth.get(key);
    const monthIndex = Number(key.slice(5, 7)) - 1;
    return {
      label: MONTHS[monthIndex],
      fullLabel: `${MONTHS[monthIndex]} ${key.slice(0, 4)}`,
      values: { revenue: entry?.revenue ?? 0, expenses: entry?.expenses ?? 0 },
    };
  });

  const periodRevenue = rows.reduce((sum, row) => sum + row.values.revenue, 0);
  const current = rows.at(-1)?.values.revenue ?? 0;
  const previous = rows.at(-2)?.values.revenue ?? 0;
  const change = previous > 0 ? ((current - previous) / previous) * 100 : null;
  const hasActivity = rows.some((row) => row.values.revenue > 0 || row.values.expenses > 0);

  return (
    <section className={appCard} aria-label={title}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className={appEyebrow}>{title}</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{formatAmount(periodRevenue, settings)}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">Revenue over the last {months} months</p>
        </div>
        {change !== null ? (
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${change >= 0 ? "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20" : "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-400/20"}`}>
            {change >= 0 ? <TrendingUp className="h-3.5 w-3.5" aria-hidden /> : <TrendingDown className="h-3.5 w-3.5" aria-hidden />}
            {change >= 0 ? "+" : ""}{change.toFixed(1)}% vs last month
          </span>
        ) : null}
      </div>

      <div className="mt-5">
        {hasActivity ? (
          <ColumnChart
            rows={rows}
            series={[
              { key: "revenue", label: "Revenue", color: "var(--viz-series-1)" },
              { key: "expenses", label: "Expenses", color: "var(--viz-series-2)" },
            ]}
            formatValue={(value) => formatAmount(value, settings)}
            formatAxis={(value) => compact(value, settings)}
            caption={`${title} by month`}
          />
        ) : (
          <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 text-center dark:border-white/10">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">No revenue or expenses yet</p>
            <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">Completed rental payments and recorded expenses will appear here month by month.</p>
          </div>
        )}
      </div>
    </section>
  );
}
