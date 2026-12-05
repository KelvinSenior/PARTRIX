"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { CalendarDays, ChevronRight, Search, SlidersHorizontal, X } from "lucide-react";
import type { BookingSummaryDTO } from "@/types/booking";
import type { SettingsDTO } from "@/types/settings";
import { appBtnGhost, appCard, appInput, appTable, appTd, appTh, appTr } from "@/lib/appStyles";
import { formatAmount, formatDate } from "@/lib/branding";
import StatusBadge from "@/components/ui/StatusBadge";
import EmptyState from "@/components/ui/EmptyState";

const statusFilters = [
  { value: "all", label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "IN_PROGRESS", label: "On rent" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "NO_SHOW", label: "No-show" },
];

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

  function resetFilters() {
    setQuery("");
    startTransition(() => router.replace(pathname, { scroll: false }));
  }

  const hasFilters = Boolean(query || status !== "all" || from || to);
  const [showMore, setShowMore] = useState(Boolean(from || to));

  return (
    <section className={`${appCard} !p-0`} aria-label="Bookings">
      <div className="space-y-3 border-b border-slate-100 p-4 sm:p-5 dark:border-white/5">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search bookings"
              placeholder="Search by booking number, customer, email or company"
              className={`${appInput} pl-9`}
              type="search"
            />
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setShowMore((current) => !current)} aria-expanded={showMore} className={`${appBtnGhost} border border-slate-200 dark:border-white/10`}>
              <SlidersHorizontal className="h-4 w-4" aria-hidden />
              Filters{from || to ? " · dates" : ""}
            </button>
            {hasFilters ? (
              <button type="button" onClick={resetFilters} className={appBtnGhost}>
                <X className="h-4 w-4" aria-hidden /> Clear
              </button>
            ) : null}
          </div>
        </div>

        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5" role="group" aria-label="Filter by status">
          {statusFilters.map((filter) => {
            const active = status === filter.value;
            return (
              <button
                key={filter.value}
                type="button"
                onClick={() => navigate({ status: filter.value })}
                aria-pressed={active}
                className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-medium transition ${
                  active
                    ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>

        {showMore ? (
          <div className="grid gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-2 lg:grid-cols-4 dark:bg-white/[0.03]">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Event from
              <input type="date" value={from} max={to || undefined} onChange={(event) => navigate({ from: event.target.value })} className={`${appInput} mt-1`} />
            </label>
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Event to
              <input type="date" value={to} min={from || undefined} onChange={(event) => navigate({ to: event.target.value })} className={`${appInput} mt-1`} />
            </label>
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Rows per page
              <select value={rowsPerPage} onChange={(event) => navigate({ pageSize: event.target.value })} className={`${appInput} mt-1`}>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </label>
            <fieldset className="text-xs font-medium text-slate-500 dark:text-slate-400">
              <legend>Display</legend>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm font-normal text-slate-700 dark:text-slate-300">
                <label className="inline-flex items-center gap-2">
                  <input type="checkbox" checked={compact} onChange={(event) => setCompact(event.target.checked)} className="h-4 w-4 rounded border-slate-300 accent-cyan-600" />
                  Compact rows
                </label>
                {Object.entries(visibleColumns).map(([key, checked]) => (
                  <label key={key} className="inline-flex items-center gap-2 capitalize">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(event) => setVisibleColumns((current) => ({ ...current, [key]: event.target.checked }))}
                      className="h-4 w-4 rounded border-slate-300 accent-cyan-600"
                    />
                    {key.replace(/([A-Z])/g, " $1").toLowerCase()}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        ) : null}

        <p className="text-xs text-slate-500 dark:text-slate-400" aria-live="polite">
          {total.toLocaleString()} booking{total === 1 ? "" : "s"}{hasFilters ? " match your filters" : ""}
        </p>
      </div>

      {bookings.length === 0 ? (
        <div className="p-4 sm:p-5">
          <EmptyState
            compact
            icon={CalendarDays}
            title={hasFilters ? "No bookings match" : "No bookings yet"}
            description={hasFilters ? "Try a different search or clear the filters." : "Create a booking to start reserving items for your customers."}
            action={hasFilters ? (
              <button type="button" onClick={resetFilters} className="text-sm font-semibold text-cyan-700 hover:underline dark:text-cyan-300">Clear filters</button>
            ) : (
              <Link href="/bookings/new" className="text-sm font-semibold text-cyan-700 hover:underline dark:text-cyan-300">New booking</Link>
            )}
          />
        </div>
      ) : (
        <div className={`transition-opacity ${isPending ? "opacity-60" : ""}`} aria-busy={isPending}>
          {/* Phones: one card per booking */}
          <ul className="divide-y divide-slate-100 md:hidden dark:divide-white/5">
            {bookings.map((booking) => (
              <li key={booking.id}>
                <Link href={`/bookings/${booking.id}`} className="flex items-start gap-3 px-4 py-3.5 transition active:bg-slate-50 dark:active:bg-white/5">
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">{booking.customer.firstName} {booking.customer.lastName}</span>
                      <StatusBadge status={booking.status} size="sm" />
                    </span>
                    <span className="mt-0.5 block font-mono text-xs text-slate-500 dark:text-slate-400">{booking.bookingNumber}</span>
                    <span className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{formatDate(booking.eventDate, settings)}{booking.returnDate ? ` → ${formatDate(booking.returnDate, settings)}` : ""}</span>
                      <span className="tabular-nums font-medium text-slate-900 dark:text-white">{formatAmount(booking.totalAmount, settings)}</span>
                    </span>
                    {booking.balanceDue > 0 ? (
                      <span className="mt-0.5 block text-right text-xs font-medium text-amber-700 dark:text-amber-300">{formatAmount(booking.balanceDue, settings)} due</span>
                    ) : null}
                  </span>
                  <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-300 dark:text-slate-600" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>

          {/* Tablet and up: table */}
          <div className="hidden overflow-x-auto md:block">
            <table className={appTable}>
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10">
                  <th className={`${appTh} pl-5`}>Booking</th>
                  <th className={appTh}>Customer</th>
                  <th className={appTh}>Event</th>
                  {visibleColumns.returnDate ? <th className={appTh}>Return</th> : null}
                  {visibleColumns.status ? <th className={appTh}>Status</th> : null}
                  {visibleColumns.total ? <th className={`${appTh} text-right`}>Total</th> : null}
                  {visibleColumns.balance ? <th className={`${appTh} text-right`}>Balance</th> : null}
                  <th className={`${appTh} pr-5`}><span className="sr-only">Open</span></th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((booking) => (
                  <tr key={booking.id} className={`${appTr} group cursor-pointer`} onClick={() => router.push(`/bookings/${booking.id}`)}>
                    <td className={`${appTd} pl-5 ${cellPadding}`}>
                      <Link href={`/bookings/${booking.id}`} onClick={(event) => event.stopPropagation()} className="font-mono text-sm font-medium text-cyan-700 hover:underline dark:text-cyan-300">
                        {booking.bookingNumber}
                      </Link>
                      <p className="text-xs text-slate-400">{booking.itemCount} item{booking.itemCount === 1 ? "" : "s"}</p>
                    </td>
                    <td className={`${appTd} ${cellPadding}`}>
                      <p className="font-medium text-slate-900 dark:text-white">{booking.customer.firstName} {booking.customer.lastName}</p>
                      {booking.customer.email ? <p className="max-w-56 truncate text-xs text-slate-500 dark:text-slate-400">{booking.customer.email}</p> : null}
                    </td>
                    <td className={`${appTd} whitespace-nowrap ${cellPadding}`}>{formatDate(booking.eventDate, settings)}</td>
                    {visibleColumns.returnDate ? (
                      <td className={`${appTd} whitespace-nowrap ${cellPadding}`}>
                        {booking.returnDate ? formatDate(booking.returnDate, settings) : <span className="text-slate-400">—</span>}
                      </td>
                    ) : null}
                    {visibleColumns.status ? (
                      <td className={`${appTd} ${cellPadding}`}><StatusBadge status={booking.status} size="sm" /></td>
                    ) : null}
                    {visibleColumns.total ? (
                      <td className={`${appTd} whitespace-nowrap text-right font-medium text-slate-900 dark:text-white ${cellPadding}`}>{formatAmount(booking.totalAmount, settings)}</td>
                    ) : null}
                    {visibleColumns.balance ? (
                      <td className={`${appTd} whitespace-nowrap text-right ${cellPadding}`}>
                        <span className={booking.balanceDue > 0 ? "font-medium text-amber-700 dark:text-amber-300" : "text-slate-400"}>
                          {booking.balanceDue > 0 ? formatAmount(booking.balanceDue, settings) : "Paid"}
                        </span>
                      </td>
                    ) : null}
                    <td className={`${appTd} pr-5 text-right ${cellPadding}`}>
                      <ChevronRight className="ml-auto h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500 dark:text-slate-600" aria-hidden />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {pagination ? <div className="border-t border-slate-100 px-4 py-3 sm:px-5 dark:border-white/5">{pagination}</div> : null}
    </section>
  );
}
