"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { BookingDTO } from "@/types/booking";
import { appAlertError, appBtnDanger, appCard, appInput, appSectionTitle } from "@/lib/appStyles";
import { ArrowRight, PackageCheck } from "lucide-react";
import StatusBadge from "@/components/ui/StatusBadge";
import { useConfirm } from "@/components/ui/ConfirmDialog";

const STATUS_FLOW: Record<string, { label: string; target: string; description: string }[]> = {
  PENDING: [{ label: "Confirm booking", target: "CONFIRMED", description: "Reserve the items for these dates." }],
  CONFIRMED: [{ label: "Start rental", target: "IN_PROGRESS", description: "The customer has received the items." }],
  IN_PROGRESS: [],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

const statusOptions = [
  { value: "PENDING", label: "Pending (draft / quote)" },
  { value: "CONFIRMED", label: "Confirmed (items reserved)" },
  { value: "IN_PROGRESS", label: "In progress (items with customer)" },
  { value: "COMPLETED", label: "Completed (returns recorded)" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "NO_SHOW", label: "No-show" },
];

export default function BookingStatusControls({
  booking,
}: {
  booking: BookingDTO;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirmDialog = useConfirm();
  const nextSteps = STATUS_FLOW[booking.status] ?? [];

  const isFinal = ["COMPLETED", "CANCELLED", "NO_SHOW"].includes(booking.status);

  // Money already received (rental part + deposit). Confirming requires a payment.
  const depositOutstanding = Math.max(0, booking.depositAmount - booking.depositPaid);
  const rentalPaid = Math.max(0, booking.totalAmount - Math.max(0, booking.balanceDue - depositOutstanding));
  const hasPayment = booking.depositPaid > 0 || rentalPaid > 0;

  const confirmations: Record<string, { title: string; description: string; confirmLabel: string; tone?: "danger" }> = {
    CANCELLED: { title: "Cancel this booking?", description: "Its reserved inventory will be released. Items already with the customer must be returned first.", confirmLabel: "Cancel booking", tone: "danger" },
    NO_SHOW: { title: "Mark as no-show?", description: "The customer did not show up. Reserved inventory will be released.", confirmLabel: "Mark no-show", tone: "danger" },
    COMPLETED: { title: "Complete this booking?", description: "Every item must already be recorded as returned.", confirmLabel: "Complete booking" },
    PENDING: { title: "Move back to Pending?", description: "This lets you edit the booking's items again.", confirmLabel: "Move to Pending" },
  };

  async function transitionTo(targetStatus: string) {
    if (targetStatus === booking.status) return;
    const question = confirmations[targetStatus];
    if (question && !(await confirmDialog(question))) return;

    setError(null);
    setLoading(true);

    const res = await fetch(`/api/bookings/${booking.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "updateStatus", status: targetStatus }),
    }).catch(() => null);

    const data = res ? await res.json().catch(() => null) : null;
    setLoading(false);

    if (!res?.ok) {
      setError(data?.message ?? "Failed to update status. Check your connection and try again.");
      return;
    }

    router.refresh();
  }

  async function handleCancel() {
    await transitionTo("CANCELLED");
  }

  return (
    <section className={`${appCard} space-y-4`} aria-labelledby="status-heading">
      <div className="flex items-center justify-between gap-3">
        <h2 id="status-heading" className={appSectionTitle}>Status</h2>
        <StatusBadge status={booking.status} />
      </div>

      {nextSteps.length > 0 ? (
        <div className="space-y-2">
          {nextSteps.map((step) => {
            const blocked = step.target === "CONFIRMED" && !hasPayment;
            return (
              <button
                key={step.target}
                type="button"
                onClick={() => transitionTo(step.target)}
                disabled={loading || blocked}
                className="group flex w-full items-center justify-between gap-3 rounded-xl bg-cyan-600 px-4 py-3 text-left text-white shadow-sm transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 dark:disabled:bg-white/10 dark:disabled:text-slate-400"
              >
                <span>
                  <span className="block text-sm font-semibold">{step.label}</span>
                  <span className="block text-xs opacity-80">{step.description}</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 transition group-hover:translate-x-0.5" aria-hidden />
              </button>
            );
          })}
          {booking.status === "PENDING" && !hasPayment ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Record a payment or deposit before confirming.{" "}
              <a href="#booking-payment" className="font-semibold text-cyan-700 hover:underline dark:text-cyan-300">Record payment</a>
            </p>
          ) : null}
        </div>
      ) : null}

      {booking.status === "IN_PROGRESS" ? (
        <Link
          href={`/bookings/${booking.id}#returns`}
          className="flex w-full items-center justify-between gap-3 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
        >
          <span className="inline-flex items-center gap-2"><PackageCheck className="h-4 w-4" aria-hidden /> Record returned items</span>
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      ) : null}

      <details className="group rounded-xl border border-slate-200 dark:border-white/10">
        <summary className="cursor-pointer list-none px-3 py-2.5 text-sm font-medium text-slate-600 marker:hidden hover:text-slate-900 dark:text-slate-300 dark:hover:text-white">
          Change status manually
        </summary>
        <div className="border-t border-slate-200 p-3 dark:border-white/10">
          <label className="sr-only" htmlFor="manual-status">Booking status</label>
          <select
            id="manual-status"
            value={booking.status}
            onChange={(e) => transitionTo(e.target.value)}
            disabled={loading}
            className={appInput}
          >
            {statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </div>
      </details>

      {!isFinal ? (
        <button type="button" onClick={handleCancel} disabled={loading} className={`${appBtnDanger} w-full`}>
          Cancel booking
        </button>
      ) : null}

      {loading ? <p className="text-xs text-slate-500 dark:text-slate-400" role="status">Updating status…</p> : null}
      {error ? <p role="alert" className={appAlertError}>{error}</p> : null}
    </section>
  );
}
