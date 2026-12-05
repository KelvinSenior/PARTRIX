import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { DamageReportDTO } from "@/types/damage";
import type { SettingsDTO } from "@/types/settings";
import StatusBadge from "@/components/ui/StatusBadge";
import { formatDate } from "@/lib/branding";

export default function DamageCard({ d, settings }: { d: DamageReportDTO; settings?: SettingsDTO }) {
  return (
    <Link
      href={`/damage/${d.id}`}
      className="group flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-slate-300 hover:shadow-sm dark:border-white/10 dark:bg-slate-900/70 dark:hover:border-white/20"
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{d.inventoryItemName ?? "Unknown item"}</p>
          <StatusBadge status={d.severity} size="sm" />
          <StatusBadge status={d.resolved ? "RESOLVED" : "OPEN"} label={d.resolved ? "Resolved" : "Open"} size="sm" />
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {d.quantity} unit{d.quantity === 1 ? "" : "s"} · reported {formatDate(d.reportDate, settings)}
        </p>
        {d.notes ? <p className="mt-2 line-clamp-2 text-sm text-slate-600 dark:text-slate-300">{d.notes}</p> : null}
      </div>
      <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500 dark:text-slate-600" aria-hidden />
    </Link>
  );
}
