"use client";

import ColumnChart from "@/components/dashboard/ColumnChart";
import { appCard, appEyebrow } from "@/lib/appStyles";

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const fullWeekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Bookings by event weekday. `weekdayCounts[0]` is Sunday. */
export default function BookingChart({ weekdayCounts, totalBookings }: { weekdayCounts: number[]; totalBookings: number }) {
  const busiest = weekdayCounts.reduce((best, value, index) => (value > weekdayCounts[best] ? index : best), 0);

  return (
    <section className={appCard} aria-label="Bookings by weekday">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className={appEyebrow}>Bookings by event day</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{totalBookings.toLocaleString()}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {totalBookings > 0 ? `Busiest day: ${fullWeekdays[busiest]}` : "Bookings will show here by the day of the event"}
          </p>
        </div>
      </div>
      <div className="mt-5">
        <ColumnChart
          rows={weekdays.map((label, index) => ({ label, fullLabel: fullWeekdays[index], values: { bookings: weekdayCounts[index] ?? 0 } }))}
          series={[{ key: "bookings", label: "Bookings", color: "var(--viz-series-1)" }]}
          formatValue={(value) => `${value} booking${value === 1 ? "" : "s"}`}
          formatAxis={(value) => String(Math.round(value))}
          height={160}
          caption="Bookings by event weekday"
        />
      </div>
    </section>
  );
}
