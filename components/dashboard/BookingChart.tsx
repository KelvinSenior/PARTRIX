import { appCard, appEyebrow } from "@/lib/appStyles";

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * Bookings by event weekday. `weekdayCounts[0]` is Sunday.
 * Rendered on the server; the bars animate with CSS only.
 */
export default function BookingChart({ weekdayCounts, totalBookings }: { weekdayCounts: number[]; totalBookings: number }) {
  const maxValue = Math.max(...weekdayCounts, 1);

  return (
    <div className={appCard}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className={appEyebrow}>Bookings</p>
          <h2 className="mt-2 text-3xl font-semibold text-slate-950 dark:text-white">{totalBookings} total</h2>
        </div>
        <span className="rounded-full border border-cyan-300/70 bg-cyan-50 px-3 py-1.5 text-xs font-semibold text-cyan-700 dark:border-cyan-400/25 dark:bg-cyan-400/15 dark:text-cyan-200">By weekday</span>
      </div>

      <div className="mt-8 grid grid-cols-7 gap-2 sm:gap-4">
        {weekdays.map((label, index) => {
          const value = weekdayCounts[index] ?? 0;
          return (
            <div key={label} className="flex min-w-0 flex-col items-center gap-3">
              <div className="flex h-32 w-full max-w-[40px] items-end" title={`${value} booking${value === 1 ? "" : "s"}`}>
                <div
                  className="animate-grow-y w-full rounded-3xl bg-gradient-to-t from-[#0B1020] to-[#22D3EE]"
                  style={{ height: `${(value / maxValue) * 100}%` }}
                >
                  <span className="sr-only">{value} bookings on {label}</span>
                </div>
              </div>
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">{label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
