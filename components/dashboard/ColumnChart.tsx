"use client";

import { useId, useState } from "react";
import { Table2, BarChart3 } from "lucide-react";

export type ChartSeries = { key: string; label: string; color: string };
export type ChartRow = { label: string; fullLabel?: string; values: Record<string, number> };

function niceMax(value: number) {
  if (value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const normalized = value / magnitude;
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return step * magnitude;
}

/**
 * Column chart (one or more series side by side) with a baseline, light
 * gridlines, a hover/focus tooltip per column group, a legend for 2+ series
 * and a table view. Bars are capped at 24px with a 4px rounded top.
 */
export default function ColumnChart({
  rows,
  series,
  formatValue,
  formatAxis,
  height = 192,
  caption,
}: {
  rows: ChartRow[];
  series: ChartSeries[];
  formatValue: (value: number) => string;
  formatAxis?: (value: number) => string;
  height?: number;
  caption: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const tableId = useId();
  const max = niceMax(Math.max(0, ...rows.flatMap((row) => series.map((s) => row.values[s.key] ?? 0))));
  const ticks = [max, max / 2, 0];
  const axis = formatAxis ?? formatValue;

  return (
    <figure className="relative">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {series.length > 1 ? (
          <ul className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300" aria-label="Legend">
            {series.map((s) => (
              <li key={s.key} className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} aria-hidden />
                {s.label}
              </li>
            ))}
          </ul>
        ) : <span />}
        <button
          type="button"
          onClick={() => setShowTable((current) => !current)}
          aria-controls={tableId}
          aria-expanded={showTable}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
        >
          {showTable ? <BarChart3 className="h-3.5 w-3.5" aria-hidden /> : <Table2 className="h-3.5 w-3.5" aria-hidden />}
          {showTable ? "Chart" : "Table"}
        </button>
      </div>

      {showTable ? (
        <div id={tableId} className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">{caption}</caption>
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:text-slate-400">
                <th className="py-2 pr-3 font-semibold">Period</th>
                {series.map((s) => <th key={s.key} className="py-2 pr-3 text-right font-semibold">{s.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label} className="border-b border-slate-100 last:border-0 dark:border-white/5">
                  <td className="py-2 pr-3 text-slate-700 dark:text-slate-300">{row.fullLabel ?? row.label}</td>
                  {series.map((s) => <td key={s.key} className="py-2 pr-3 text-right font-medium text-slate-900 dark:text-white">{formatValue(row.values[s.key] ?? 0)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex gap-2">
          {/* Y axis labels */}
          <div className="flex shrink-0 flex-col justify-between pb-6 text-right text-[11px] text-slate-400 dark:text-slate-500" style={{ height: height + 24 }} aria-hidden>
            {ticks.map((tick) => <span key={tick} className="-translate-y-1/2 tabular-nums leading-none first:translate-y-0 last:translate-y-0">{axis(tick)}</span>)}
          </div>
          <div className="relative min-w-0 flex-1">
            {/* Gridlines */}
            <div className="pointer-events-none absolute inset-x-0 top-0" style={{ height }} aria-hidden>
              {ticks.map((tick, index) => (
                <div key={tick} className="absolute inset-x-0 border-t" style={{ top: `${(index / (ticks.length - 1)) * 100}%`, borderColor: "var(--viz-grid)", borderStyle: index === ticks.length - 1 ? "solid" : "dashed" }} />
              ))}
            </div>
            <div className="relative flex items-end justify-between gap-1" style={{ height }} role="list" aria-label={caption}>
              {rows.map((row, rowIndex) => {
                const summary = `${row.fullLabel ?? row.label}: ${series.map((s) => `${s.label} ${formatValue(row.values[s.key] ?? 0)}`).join(", ")}`;
                return (
                  <div
                    key={row.label}
                    role="listitem"
                    tabIndex={0}
                    aria-label={summary}
                    onMouseEnter={() => setActive(rowIndex)}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => setActive(rowIndex)}
                    onBlur={() => setActive(null)}
                    className={`relative flex h-full flex-1 items-end justify-center gap-0.5 rounded-md outline-none transition-colors focus-visible:ring-2 focus-visible:ring-cyan-500/50 ${active === rowIndex ? "bg-slate-100/80 dark:bg-white/[0.04]" : ""}`}
                  >
                    {series.map((s) => {
                      const value = row.values[s.key] ?? 0;
                      const pct = (value / max) * 100;
                      return (
                        <span
                          key={s.key}
                          className="animate-grow-y block w-full max-w-6 rounded-t-[4px]"
                          style={{ height: value > 0 ? `max(${pct}%, 2px)` : 0, background: s.color }}
                          aria-hidden
                        />
                      );
                    })}
                    {active === rowIndex ? (
                      <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 w-max min-w-36 -translate-x-1/2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-white/10 dark:bg-slate-800" role="tooltip">
                        <p className="font-semibold text-slate-900 dark:text-white">{row.fullLabel ?? row.label}</p>
                        {series.map((s) => (
                          <p key={s.key} className="mt-1 flex items-center justify-between gap-4 text-slate-600 dark:text-slate-300">
                            <span className="inline-flex items-center gap-1.5">
                              <span className="h-2 w-2 rounded-sm" style={{ background: s.color }} aria-hidden />
                              {s.label}
                            </span>
                            <span className="font-semibold tabular-nums text-slate-900 dark:text-white">{formatValue(row.values[s.key] ?? 0)}</span>
                          </p>
                        ))}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
            {/* X axis labels */}
            <div className="mt-2 flex justify-between gap-1 text-[11px] text-slate-500 dark:text-slate-400" aria-hidden>
              {rows.map((row) => <span key={row.label} className="flex-1 truncate text-center">{row.label}</span>)}
            </div>
          </div>
        </div>
      )}
    </figure>
  );
}
