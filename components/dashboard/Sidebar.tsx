"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CalendarClock, PackageX, Truck } from "lucide-react";
import GoProCard from "@/components/plans/GoProCard";
import { subscribeToMediaQuery, useVisibleInterval } from "@/hooks/useVisibleInterval";
import { getNavGroupsForRole, isNavActive } from "@/lib/navConfig";
import PartrixLogo from "@/components/brand/PartrixLogo";
import type { UserRole } from "@/types/auth";

type LiveAlertCounts = {
  pendingBookings: number;
  lowStockItems: number;
  deliveriesToday: number;
};

/** Desktop sidebar: workspace identity, grouped navigation and live operational counts. */
export default function Sidebar({ role, businessName, logoSrc, showPromo = false }: { role: UserRole; businessName?: string; logoSrc?: string; showPromo?: boolean }) {
  const pathname = usePathname() || "/";
  const groups = getNavGroupsForRole(role);
  const [alerts, setAlerts] = useState<LiveAlertCounts | null>(null);
  const [alertError, setAlertError] = useState(false);

  // The sidebar is only shown on desktop; don't poll on phones where it is hidden.
  const [isDesktop, setIsDesktop] = useState(false);
  useEffect(() => subscribeToMediaQuery("(min-width: 1024px)", setIsDesktop), []);

  const loadAlerts = useCallback(async () => {
    try {
      const response = await fetch("/api/dashboard/live-alerts", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result?.alerts) {
        throw new Error(result?.message ?? "Live alerts request failed.");
      }
      setAlerts(result.alerts);
      setAlertError(false);
    } catch (error) {
      console.error("[DASHBOARD] Failed to refresh live alerts:", error);
      setAlertError(true);
    }
  }, []);

  useVisibleInterval(loadAlerts, 60_000, isDesktop);

  const alertRows = alerts
    ? [
        { label: "Pending bookings", value: alerts.pendingBookings, href: "/bookings?status=PENDING", icon: CalendarClock, tone: "text-amber-600 dark:text-amber-300" },
        { label: "Low-stock items", value: alerts.lowStockItems, href: "/inventory", icon: PackageX, tone: "text-rose-600 dark:text-rose-300" },
        { label: "Deliveries today", value: alerts.deliveriesToday, href: "/deliveries", icon: Truck, tone: "text-cyan-700 dark:text-cyan-300" },
      ]
    : [];

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex dark:border-white/10 dark:bg-slate-950">
      <Link href="/dashboard" className="flex h-16 shrink-0 items-center gap-3 border-b border-slate-100 px-5 dark:border-white/5">
        {logoSrc ? (
          <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-white/10">
            <Image src={logoSrc} alt="" fill unoptimized sizes="36px" className="object-contain p-0.5" />
          </span>
        ) : (
          <PartrixLogo size={36} showWordmark={false} />
        )}
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">{businessName || "Partrix"}</span>
          <span className="block text-xs text-slate-500 dark:text-slate-400">Rental operations</span>
        </span>
      </Link>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Main">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">{group.label}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = isNavActive(pathname, item.href);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                        active
                          ? "bg-cyan-50 text-cyan-800 dark:bg-cyan-400/10 dark:text-cyan-200"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white"
                      }`}
                    >
                      {active ? <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-cyan-600 dark:bg-cyan-400" aria-hidden /> : null}
                      <Icon className={`h-[18px] w-[18px] shrink-0 ${active ? "text-cyan-700 dark:text-cyan-300" : "text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300"}`} aria-hidden />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-slate-100 p-3 dark:border-white/5">
        {showPromo ? <GoProCard /> : null}
        <div className="rounded-xl bg-slate-50 p-3 dark:bg-white/[0.03]">
          <div className="flex items-center justify-between px-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Today</p>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60 motion-reduce:hidden" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
              </span>
              Live
            </span>
          </div>
          {alertError ? (
            <p className="mt-2 px-1 text-xs text-rose-600 dark:text-rose-300">Live counts are unavailable right now.</p>
          ) : !alerts ? (
            <div className="mt-2 space-y-1.5" aria-hidden>
              {[0, 1, 2].map((index) => <div key={index} className="h-7 animate-pulse rounded-md bg-slate-200/70 dark:bg-white/5" />)}
            </div>
          ) : (
            <ul className="mt-1.5 space-y-0.5">
              {alertRows.map((row) => {
                const Icon = row.icon;
                return (
                  <li key={row.label}>
                    <Link href={row.href} className="flex items-center gap-2.5 rounded-md px-1 py-1.5 text-sm text-slate-600 transition hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white">
                      <Icon className={`h-4 w-4 ${row.value > 0 ? row.tone : "text-slate-400 dark:text-slate-500"}`} aria-hidden />
                      <span className="flex-1">{row.label}</span>
                      <span className={`tabular-nums font-semibold ${row.value > 0 ? "text-slate-900 dark:text-white" : "text-slate-400 dark:text-slate-500"}`}>{row.value}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </aside>
  );
}
