import Link from "next/link";
import { PackageCheck } from "lucide-react";
import type { DashboardStockAlert } from "@/services/dashboard";
import { appCard, appSectionTitle } from "@/lib/appStyles";
import StatusBadge from "@/components/ui/StatusBadge";

export default function InventoryAlerts({ items, total }: { items: DashboardStockAlert[]; total?: number }) {
  const count = total ?? items.length;

  return (
    <section id="inventory" className={appCard} aria-labelledby="stock-alerts-heading">
      <div className="flex items-center justify-between gap-4">
        <h2 id="stock-alerts-heading" className={appSectionTitle}>Stock alerts</h2>
        {count > 0 ? <StatusBadge status="LOW" tone="danger" label={`${count} item${count === 1 ? "" : "s"}`} size="sm" /> : null}
      </div>

      {items.length === 0 ? (
        <div className="mt-4 flex items-center gap-3 rounded-xl bg-emerald-50 px-3 py-3 text-sm text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200">
          <PackageCheck className="h-5 w-5 shrink-0" aria-hidden />
          Every item is above its minimum level today.
        </div>
      ) : (
        <ul className="mt-3 space-y-2">
          {items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 px-3 py-2.5 dark:border-white/5">
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-slate-900 dark:text-white">{item.name}</span>
                <span className="block text-xs text-slate-500 dark:text-slate-400">
                  {item.periodAvailableQuantity} free today · minimum {item.minimumThreshold}
                </span>
              </span>
              <StatusBadge
                status={item.periodAvailableQuantity === 0 ? "OUT_OF_STOCK" : "LOW"}
                tone={item.periodAvailableQuantity === 0 ? "danger" : "warning"}
                label={item.periodAvailableQuantity === 0 ? "None free" : "Low"}
                size="sm"
              />
            </li>
          ))}
        </ul>
      )}

      <Link href="/inventory" className="mt-4 inline-block text-sm font-medium text-cyan-700 hover:text-cyan-900 dark:text-cyan-300 dark:hover:text-cyan-200">
        Manage inventory →
      </Link>
    </section>
  );
}
