"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import type { BookingSummaryDTO } from "@/types/booking";
import type { SettingsDTO } from "@/types/settings";
import { appCard, appCardInner, appEyebrow, appTitle } from "@/lib/appStyles";
import { formatAmount } from "@/lib/branding";
import { Eye, Search } from "lucide-react";
import CollapsibleFilterPanel from "@/components/ui/CollapsibleFilterPanel";

const statusStyles: Record<string, string> = {
  PENDING: "border border-amber-300/80 bg-amber-50 text-amber-700 dark:border-amber-400/20 dark:bg-amber-400/15 dark:text-amber-200",
  CONFIRMED: "border border-emerald-300/80 bg-emerald-50 text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-400/15 dark:text-emerald-200",
  IN_PROGRESS: "border border-cyan-300/80 bg-cyan-50 text-cyan-700 dark:border-cyan-400/20 dark:bg-cyan-400/15 dark:text-cyan-200",
  COMPLETED: "border border-emerald-300/80 bg-emerald-50 text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-400/15 dark:text-emerald-200",
  CANCELLED: "border border-rose-300/80 bg-rose-50 text-rose-700 dark:border-rose-400/20 dark:bg-rose-400/15 dark:text-rose-200",
  NO_SHOW: "border border-slate-300/80 bg-slate-100 text-slate-700 dark:border-zinc-500/20 dark:bg-zinc-500/20 dark:text-zinc-300",
};

function formatStatus(status: string) {
  return status.replace(/_/g, " ");
}

export type BookingTableFilters = {
  q?: string;
  status?: string;
  from?: string;
  to?: string;
  pageSize?: string;
};

/**
 * Booking list. Filters live in the URL and are applied on the server, so the
 * table pages through every booking instead of a capped client-side list.
 */
export default function BookingTable({
  bookings,
  total,
  settings,
  filters,
  pagination,
}: {
  bookings: BookingSummaryDTO[];
  total: number;
  settings: SettingsDTO;
  filters: BookingTableFilters;
  pagination?: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname() || "/bookings";
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState(filters.q ?? "");
  const status = filters.status ?? "all";
  const from = filters.from ?? "";
  const to = filters.to ?? "";
  const rowsPerPage = Number(filters.pageSize) || 20;
  const [compact, setCompact] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState({
    returnDate: true,
    status: true,
    total: true,
    balance: true,
  });

  // Keep the latest filters for debounced search without re-creating the timer on every render.
  const filtersRef = useRef(filters);
  useEffect(() => {
    filtersRef.current = filters;
  }, [filters]);

  function navigate(changes: Partial<BookingTableFilters>) {
    const next = { ...filtersRef.current, ...changes };
    const params = new URLSearchParams();
    if (next.q?.trim()) params.set("q", next.q.trim());
    if (next.status && next.status !== "all") params.set("status", next.status);
    if (next.from) params.set("from", next.from);
    if (next.to) params.set("to", next.to);
    if (next.pageSize && next.pageSize !== "20") params.set("pageSize", next.pageSize);
    const search = params.toString();
    startTransition(() => {
      router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false });
    });
  }

  useEffect(() => {
    if ((filters.q ?? "") === query) return;
    const timer = window.setTimeout(() => navigate({ q: query }), 350);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- navigate reads the latest filters from a ref
  }, [query]);

  const cellPadding = compact ? "py-2" : "py-3.5";
  const activeFilterCount = [from, to, compact].filter(Boolean).length;

  function resetFilters() {
    setQuery("");
    startTransition(() => router.replace(pathname, { scroll: false }));
  }

  return (
    <section className={appCard}>
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className={appEyebrow}>All bookings</p>
          <h2 className={`${appTitle} mt-2 text-xl`}>
            {total.toLocaleString()} booking{total !== 1 ? "s" : ""}
          </h2>
        </div>
      </div>

      <div className="sticky top-4 z-20 mb-4 rounded-2xl border border-cyan-200/10 bg-[#050816]/88 p-3 shadow-[0_14px_42px_rgba(2,6,23,0.32)] backdrop-blur-xl">
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_220px_150px]">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label="Search bookings"
                placeholder="Search booking, customer, email, status..."
                className="h-11 w-full rounded-xl border border-cyan-200/15 bg-[#050816]/80 pl-10 pr-4 text-sm text-white outline-none focus:border-cyan-300/60"
              />
            </div>
            <CollapsibleFilterPanel title="Table controls" description="Refine bookings by customer, date, and display preferences" activeCount={activeFilterCount} storageKey="partrix-bookings-table-filters-open">
              <div className="grid gap-2.5 rounded-2xl border border-white/10 bg-white/3 p-2.5 sm:p-3 md:grid-cols-4">
                <input aria-label="Filter bookings from event date" placeholder="From" type="date" value={from} onChange={(event) => navigate({ from: event.target.value })} className="h-11 rounded-xl border border-cyan-200/15 bg-[#050816]/80 px-4 text-sm text-white" />
                <input aria-label="Filter bookings to event date" placeholder="To" type="date" value={to} onChange={(event) => navigate({ to: event.target.value })} className="h-11 rounded-xl border border-cyan-200/15 bg-[#050816]/80 px-4 text-sm text-white" />
                <label className="inline-flex h-11 items-center gap-2 rounded-xl border border-cyan-200/15 bg-[#050816]/80 px-4 text-sm text-zinc-200">
                  <input type="checkbox" checked={compact} onChange={(event) => setCompact(event.target.checked)} />
                  Compact mode
                </label>
                <button type="button" onClick={resetFilters} className="h-11 rounded-xl border border-cyan-200/20 px-4 text-sm font-semibold text-cyan-100">
                  Reset filters
                </button>
                <div className="flex flex-wrap gap-3 text-sm text-zinc-300 md:col-span-4">
                  {Object.entries(visibleColumns).map(([key, checked]) => (
                    <label key={key} className="inline-flex items-center gap-2 capitalize">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(event) => setVisibleColumns((current) => ({ ...current, [key]: event.target.checked }))}
                      />
                      {key.replace(/([A-Z])/g, " $1")}
                    </label>
                  ))}
                </div>
              </div>
            </CollapsibleFilterPanel>
          </div>
          <select aria-label="Filter by status" value={status} onChange={(event) => navigate({ status: event.target.value })} className="h-11 rounded-xl border border-cyan-200/15 bg-[#050816]/80 px-4 text-sm text-white">
            <option value="all">All statuses</option>
            {Object.keys(statusStyles).map((item) => <option key={item} value={item}>{formatStatus(item)}</option>)}
          </select>
          <select aria-label="Rows per page" value={rowsPerPage} onChange={(event) => navigate({ pageSize: event.target.value })} className="h-11 rounded-xl border border-cyan-200/15 bg-[#050816]/80 px-4 text-sm text-white">
            <option value={20}>20 rows</option>
            <option value={50}>50 rows</option>
            <option value={100}>100 rows</option>
          </select>
        </div>
      </div>


      {bookings.length === 0 ? (
        <div className={`${appCardInner} py-10 text-center text-sm text-slate-600 dark:text-zinc-500`}>
          {query || status !== "all" || from || to ? "No bookings match your filters." : "No bookings yet. Create your first booking above."}
        </div>
      ) : (
        <div className={`-mx-1 overflow-x-auto transition-opacity ${isPending ? "opacity-60" : ""}`} aria-busy={isPending}>
          <table className="min-w-195 text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200/80 text-xs uppercase tracking-[0.2em] text-slate-500 dark:border-white/10 dark:text-zinc-500">
                <th className="px-3 py-3">Booking</th>
                <th className="px-3 py-3">Customer</th>
                <th className="px-3 py-3">Event date</th>
                {visibleColumns.returnDate ? <th className="px-3 py-3">Return date</th> : null}
                {visibleColumns.status ? <th className="px-3 py-3">Status</th> : null}
                {visibleColumns.total ? <th className="px-3 py-3">Total</th> : null}
                {visibleColumns.balance ? <th className="px-3 py-3">Balance</th> : null}
                <th className="px-3 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((booking) => (
                <tr key={booking.id} className="border-b border-slate-200/70 transition hover:bg-slate-50/70 dark:border-white/5 dark:hover:bg-white/2">
                  <td className={`px-3 ${cellPadding}`}>
                    <Link href={`/bookings/${booking.id}`} className="font-mono text-sm font-medium text-cyan-700 hover:text-cyan-800 dark:text-cyan-200 dark:hover:text-cyan-100">
                      {booking.bookingNumber}
                    </Link>
                  </td>
                  <td className={`px-3 ${cellPadding}`}>
                    <p className="font-medium text-slate-900 dark:text-zinc-200">{booking.customer.firstName} {booking.customer.lastName}</p>
                    {booking.customer.email ? <p className="text-xs text-slate-500 dark:text-zinc-500">{booking.customer.email}</p> : null}
                  </td>
                  <td className={`px-3 text-zinc-400 ${cellPadding}`}>{new Date(booking.eventDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</td>
                  {visibleColumns.returnDate ? (
                    <td className={`px-3 text-zinc-400 ${cellPadding}`}>
                      {booking.returnDate ? new Date(booking.returnDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : <span className="text-zinc-600">-</span>}
                    </td>
                  ) : null}
                  {visibleColumns.status ? (
                    <td className={`px-3 ${cellPadding}`}>
                      <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${statusStyles[booking.status] ?? statusStyles.PENDING}`}>
                        {formatStatus(booking.status)}
                      </span>
                    </td>
                  ) : null}
                  {visibleColumns.total ? <td className={`px-3 font-medium text-slate-900 dark:text-white ${cellPadding}`}>{formatAmount(booking.totalAmount, settings)}</td> : null}
                  {visibleColumns.balance ? (
                    <td className={`px-3 ${cellPadding}`}>
                      <span className={booking.balanceDue > 0 ? "font-medium text-amber-700 dark:text-amber-200" : "text-emerald-700 dark:text-emerald-300"}>
                        {formatAmount(booking.balanceDue, settings)}
                      </span>
                    </td>
                  ) : null}
                  <td className={`px-3 ${cellPadding}`}>
                    <Link href={`/bookings/${booking.id}`} className="inline-flex h-8 items-center gap-1 rounded-lg border border-cyan-200/60 bg-cyan-50 px-3 text-xs font-medium text-cyan-700 transition hover:bg-cyan-100 dark:border-cyan-200/20 dark:bg-cyan-400/10 dark:text-cyan-200 dark:hover:bg-cyan-400/20">
                      <Eye className="h-3.5 w-3.5" />
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {pagination ? <div className="mt-4">{pagination}</div> : null}
        </div>
      )}
    </section>
  );
}
