import Link from "next/link";
import { CalendarClock } from "lucide-react";

const DAY = 86_400_000;
export const RENEW_REMINDER_DAYS = 7;

/** Days until Pro ends when inside the reminder window, otherwise null. */
export function daysUntilProEnds(expiresAt: string | null, now = new Date()) {
  if (!expiresAt) return null;
  const left = new Date(expiresAt).getTime() - now.getTime();
  if (!Number.isFinite(left) || left <= 0 || left > RENEW_REMINDER_DAYS * DAY) return null;
  return Math.max(1, Math.ceil(left / DAY));
}

/** Reminder for owners and admins: Pro is prepaid and doesn't renew by itself. */
export default function RenewProBanner({ daysLeft }: { daysLeft: number }) {
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/60 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-100">
      <span className="flex items-center gap-2">
        <CalendarClock className="h-4 w-4 shrink-0" aria-hidden />
        {daysLeft === 1 ? "Your Pro plan ends tomorrow." : `Your Pro plan ends in ${daysLeft} days.`} Renew to keep unbranded invoices and no limits.
      </span>
      <Link href="/settings#plan" className="font-semibold underline-offset-2 hover:underline">
        Renew Pro
      </Link>
    </div>
  );
}
