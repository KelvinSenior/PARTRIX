import Link from "next/link";
import { CalendarClock, ChevronRight, MapPin } from "lucide-react";
import type { DeliveryDTO } from "@/types/delivery";
import type { SettingsDTO } from "@/types/settings";
import StatusBadge from "@/components/ui/StatusBadge";
import { formatDateTime } from "@/lib/branding";

export default function DeliveryCard({ delivery, settings }: { delivery: DeliveryDTO; settings?: SettingsDTO }) {
  return (
    <Link
      href={`/deliveries/${delivery.id}`}
      className="group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-slate-300 hover:shadow-sm dark:border-white/10 dark:bg-slate-900/70 dark:hover:border-white/20"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{delivery.customerName ?? "Delivery"}</p>
          {delivery.bookingNumber ? <p className="truncate font-mono text-xs text-slate-500 dark:text-slate-400">{delivery.bookingNumber}</p> : null}
        </div>
        <StatusBadge status={delivery.status} size="sm" />
      </div>
      <div className="mt-3 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
        <p className="flex items-center gap-2">
          <CalendarClock className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
          {formatDateTime(delivery.scheduledAt, settings)}
        </p>
        <p className="flex items-start gap-2">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden />
          <span className="line-clamp-2">{delivery.address}</span>
        </p>
      </div>
      <div className="mt-auto flex items-center justify-between pt-3 text-xs text-slate-500 dark:text-slate-400">
        <span>{[delivery.driver, delivery.vehicle].filter(Boolean).join(" · ") || "No driver assigned"}</span>
        <ChevronRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500 dark:text-slate-600" aria-hidden />
      </div>
    </Link>
  );
}
