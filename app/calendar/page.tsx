import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, ChevronLeft, ChevronRight, PackageCheck, Truck, Undo2 } from "lucide-react";
import { getCurrentTenantUser } from "@/lib/tenant";
import AppShell from "@/components/layout/AppShell";
import PageHeader from "@/components/layout/PageHeader";
import { appBtnSecondary, appCard, appCardInner, appEyebrow } from "@/lib/appStyles";
import { formatDate } from "@/lib/branding";
import { getOrganizationSettings } from "@/services/settings";
import { getCalendarMonth, type CalendarBooking, type CalendarDay } from "@/services/calendar";

const weekdayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const statusDot: Record<string, string> = {
  PENDING: "bg-amber-500",
  CONFIRMED: "bg-emerald-500",
  IN_PROGRESS: "bg-cyan-500",
  COMPLETED: "bg-slate-400",
};

function dayHref(month: string, day?: string) {
  const params = new URLSearchParams({ month });
  if (day) params.set("day", day);
  return `/calendar?${params.toString()}`;
}

function eventCount(day: CalendarDay) {
  return day.starts.length + day.returns.length + day.deliveries.length;
}

function BookingLine({ booking, kind }: { booking: CalendarBooking; kind: "start" | "return" | "on-rent" }) {
  const label = kind === "start" ? "Starts" : kind === "return" ? "Returns" : "On rent";
  return (
    <Link href={`/bookings/${booking.id}`} className={`${appCardInner} flex items-center justify-between gap-3 py-3 transition hover:border-cyan-300 dark:hover:border-cyan-400/30`}>
      <span className="min-w-0">
        <span className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <span className={`h-2 w-2 shrink-0 rounded-full ${statusDot[booking.status] ?? "bg-slate-400"}`} aria-hidden />
          <span className="truncate">{booking.customerName || "Customer"}</span>
        </span>
        <span className="mt-0.5 block font-mono text-xs text-slate-500 dark:text-zinc-400">
          {booking.bookingNumber} · {booking.itemCount} item{booking.itemCount === 1 ? "" : "s"}
        </span>
      </span>
      <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:bg-white/10 dark:text-zinc-300">{label}</span>
    </Link>
  );
}

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ month?: string; day?: string }> }) {
  const user = await getCurrentTenantUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const [calendar, settings] = await Promise.all([getCalendarMonth(params), getOrganizationSettings()]);
  const selected = calendar.selectedDay;
  const agendaDays = calendar.weeks.flat().filter((day) => day.inMonth && (eventCount(day) > 0 || day.isToday));

  return (
    <AppShell user={user} fabHref="/bookings#new-booking" fabLabel="New booking">
      <PageHeader
        eyebrow="Schedule"
        title="Availability calendar"
        description="See what goes out, what comes back and which deliveries are due, then check stock for any day."
        actions={
          <div className="flex items-center gap-2">
            <Link href={dayHref(calendar.previousMonth)} className={appBtnSecondary} aria-label="Previous month">
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </Link>
            <Link href={dayHref(calendar.today.slice(0, 7), calendar.today)} className={appBtnSecondary}>
              Today
            </Link>
            <Link href={dayHref(calendar.nextMonth)} className={appBtnSecondary} aria-label="Next month">
              <ChevronRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        }
      />

      <div className={`grid gap-5 ${selected ? "xl:grid-cols-[minmax(0,1fr)_380px]" : ""}`}>
        <section className={appCard} aria-label={calendar.label}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white">{calendar.label}</h2>
            <ul className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-zinc-400">
              <li className="inline-flex items-center gap-1.5"><PackageCheck className="h-3.5 w-3.5 text-cyan-600" aria-hidden /> Starts</li>
              <li className="inline-flex items-center gap-1.5"><Undo2 className="h-3.5 w-3.5 text-violet-600" aria-hidden /> Returns</li>
              <li className="inline-flex items-center gap-1.5"><Truck className="h-3.5 w-3.5 text-amber-600" aria-hidden /> Deliveries</li>
            </ul>
          </div>

          {/* Month grid (tablet and up) */}
          <div className="hidden md:block">
            <div className="grid grid-cols-7 gap-2 pb-2 text-center text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-zinc-500">
              {weekdayLabels.map((label) => <div key={label}>{label}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-2">
              {calendar.weeks.flat().map((day) => {
                const isSelected = selected?.date === day.date;
                const busy = day.onRent.length + day.starts.length;
                return (
                  <Link
                    key={day.date}
                    href={dayHref(calendar.month, day.date)}
                    scroll={false}
                    aria-current={isSelected ? "date" : undefined}
                    aria-label={`${formatDate(day.date, settings)}: ${day.starts.length} starting, ${day.returns.length} returning, ${day.deliveries.length} deliveries`}
                    className={`flex min-h-24 flex-col rounded-xl border p-2 text-left transition ${
                      isSelected
                        ? "border-cyan-400 bg-cyan-50 ring-2 ring-cyan-400/40 dark:border-cyan-400/50 dark:bg-cyan-400/10"
                        : day.inMonth
                          ? "border-slate-200 bg-white hover:border-cyan-300 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-cyan-400/30"
                          : "border-transparent bg-slate-50/60 text-slate-400 dark:bg-white/[0.01] dark:text-zinc-600"
                    }`}
                  >
                    <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${day.isToday ? "bg-cyan-600 text-white dark:bg-cyan-400 dark:text-slate-950" : ""}`}>
                      {Number(day.date.slice(8))}
                    </span>
                    <span className="mt-auto flex flex-wrap gap-1 text-[11px] font-semibold">
                      {day.starts.length ? <span className="inline-flex items-center gap-0.5 rounded-md bg-cyan-100 px-1.5 py-0.5 text-cyan-800 dark:bg-cyan-400/15 dark:text-cyan-200"><PackageCheck className="h-3 w-3" aria-hidden />{day.starts.length}</span> : null}
                      {day.returns.length ? <span className="inline-flex items-center gap-0.5 rounded-md bg-violet-100 px-1.5 py-0.5 text-violet-800 dark:bg-violet-400/15 dark:text-violet-200"><Undo2 className="h-3 w-3" aria-hidden />{day.returns.length}</span> : null}
                      {day.deliveries.length ? <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-100 px-1.5 py-0.5 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200"><Truck className="h-3 w-3" aria-hidden />{day.deliveries.length}</span> : null}
                    </span>
                    {busy > 0 ? (
                      <span className="mt-1 h-1 rounded-full bg-gradient-to-r from-cyan-400 to-blue-500" style={{ opacity: Math.min(1, 0.25 + busy * 0.15) }} aria-hidden />
                    ) : null}
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Agenda (phones) */}
          <ol className="space-y-2 md:hidden">
            {agendaDays.length === 0 ? (
              <li className={`${appCardInner} text-center text-sm text-slate-500 dark:text-zinc-400`}>Nothing scheduled this month.</li>
            ) : (
              agendaDays.map((day) => (
                <li key={day.date}>
                  <Link
                    href={dayHref(calendar.month, day.date)}
                    scroll={false}
                    className={`flex items-center justify-between gap-3 rounded-2xl border p-3 transition ${selected?.date === day.date ? "border-cyan-400 bg-cyan-50 dark:border-cyan-400/40 dark:bg-cyan-400/10" : "border-slate-200 bg-white dark:border-white/10 dark:bg-white/[0.03]"}`}
                  >
                    <span>
                      <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                        {formatDate(day.date, settings)}{day.isToday ? " · Today" : ""}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-500 dark:text-zinc-400">
                        {day.starts.length} starting · {day.returns.length} returning · {day.deliveries.length} deliveries
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden />
                  </Link>
                </li>
              ))
            )}
          </ol>
        </section>

        {selected ? (
          <aside className="space-y-5" aria-label={`Details for ${formatDate(selected.date, settings)}`}>
            <section className={appCard}>
              <p className={appEyebrow}><CalendarDays className="mr-1.5 inline h-3.5 w-3.5" aria-hidden />Selected day</p>
              <h2 className="mt-2 text-xl font-semibold text-slate-900 dark:text-white">{formatDate(selected.date, settings)}</h2>

              <div className="mt-4 space-y-2">
                {selected.starts.map((booking) => <BookingLine key={`s-${booking.id}`} booking={booking} kind="start" />)}
                {selected.returns.map((booking) => <BookingLine key={`r-${booking.id}`} booking={booking} kind="return" />)}
                {selected.deliveries.map((delivery) => (
                  <Link key={delivery.id} href={`/deliveries/${delivery.id}`} className={`${appCardInner} flex items-center justify-between gap-3 py-3 transition hover:border-amber-300`}>
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                        <Truck className="h-4 w-4 shrink-0 text-amber-600" aria-hidden />
                        <span className="truncate">{delivery.customerName ?? "Delivery"}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-slate-500 dark:text-zinc-400">{delivery.time} · {delivery.address}</span>
                    </span>
                    <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:bg-amber-400/15 dark:text-amber-200">{delivery.status.replace(/_/g, " ")}</span>
                  </Link>
                ))}
                {selected.onRent.map((booking) => <BookingLine key={`o-${booking.id}`} booking={booking} kind="on-rent" />)}
                {eventCount(selected) + selected.onRent.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-zinc-400">Nothing scheduled for this day.</p>
                ) : null}
              </div>
            </section>

            {calendar.availability ? (
              <section className={appCard}>
                <p className={appEyebrow}>Stock for this day</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Lowest availability first. Includes items reserved by other bookings.</p>
                {calendar.availability.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500 dark:text-zinc-400">No inventory items yet.</p>
                ) : (
                  <ul className="mt-4 max-h-[420px] space-y-2 overflow-y-auto pr-1">
                    {calendar.availability.map((item) => {
                      const tone = item.available === 0
                        ? "text-rose-700 dark:text-rose-300"
                        : item.available <= item.minimumThreshold
                          ? "text-amber-700 dark:text-amber-300"
                          : "text-emerald-700 dark:text-emerald-300";
                      return (
                        <li key={item.id} className={`${appCardInner} flex items-center justify-between gap-3 py-2.5`}>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium text-slate-900 dark:text-white">{item.name}</span>
                            <span className="block font-mono text-[11px] text-slate-500 dark:text-zinc-500">{item.sku}</span>
                          </span>
                          <span className="shrink-0 text-right">
                            <span className={`block text-sm font-semibold ${tone}`}>{item.available} free</span>
                            <span className="block text-[11px] text-slate-500 dark:text-zinc-500">{item.committed} booked · {item.total} owned</span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            ) : null}
          </aside>
        ) : null}
      </div>
    </AppShell>
  );
}
