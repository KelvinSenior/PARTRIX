import Link from "next/link";
import { CalendarDays } from "lucide-react";
import type { DashboardBooking } from "@/services/dashboard";
import type { SettingsDTO } from "@/types/settings";
import { formatDate } from "@/lib/branding";
import { appCard, appSectionTitle } from "@/lib/appStyles";
import StatusBadge from "@/components/ui/StatusBadge";
import EmptyState from "@/components/ui/EmptyState";

export default function RecentBookings({ bookings, settings }: { bookings: DashboardBooking[]; settings?: SettingsDTO }) {
  return (
    <section className={appCard} aria-labelledby="recent-bookings-heading">
      <div className="flex items-center justify-between gap-4">
        <h2 id="recent-bookings-heading" className={appSectionTitle}>Recent bookings</h2>
        <Link href="/bookings" className="text-sm font-medium text-cyan-700 hover:text-cyan-900 dark:text-cyan-300 dark:hover:text-cyan-200">
          View all
        </Link>
      </div>

      {bookings.length === 0 ? (
        <EmptyState
          compact
          icon={CalendarDays}
          className="mt-4"
          title="No bookings yet"
          description="Your newest bookings will appear here."
          action={<Link href="/bookings/new" className="text-sm font-semibold text-cyan-700 hover:underline dark:text-cyan-300">Create the first booking</Link>}
        />
      ) : (
        <ul className="-mx-2 mt-3 divide-y divide-slate-100 dark:divide-white/5">
          {bookings.slice(0, 6).map((booking) => (
            <li key={booking.id}>
              <Link href={`/bookings/${booking.id}`} className="flex items-center gap-3 rounded-lg px-2 py-3 transition hover:bg-slate-50 dark:hover:bg-white/5">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                  {(booking.customer.firstName[0] ?? "") + (booking.customer.lastName?.[0] ?? "")}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-slate-900 dark:text-white">
                    {booking.customer.firstName} {booking.customer.lastName}
                  </span>
                  <span className="block truncate font-mono text-xs text-slate-500 dark:text-slate-400">{booking.bookingNumber}</span>
                </span>
                <span className="hidden text-right text-xs text-slate-500 sm:block dark:text-slate-400">
                  Event
                  <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">{formatDate(booking.eventDate, settings)}</span>
                </span>
                <StatusBadge status={booking.status} size="sm" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
