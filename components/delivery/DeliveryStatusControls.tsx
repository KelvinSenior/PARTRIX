"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, PackageCheck } from "lucide-react";
import type { DeliveryDTO, DeliveryStatus } from "@/types/delivery";
import StatusBadge from "@/components/ui/StatusBadge";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { appAlertError, appBtnDanger } from "@/lib/appStyles";

const NEXT_STEPS: Record<DeliveryStatus, { label: string; target: DeliveryStatus; description: string }[]> = {
  SCHEDULED: [{ label: "Mark in transit", target: "IN_TRANSIT", description: "The items have left for the customer." }],
  IN_TRANSIT: [{ label: "Mark delivered", target: "DELIVERED", description: "The customer has received the items." }],
  DELIVERED: [],
  COMPLETED: [],
  CANCELLED: [],
};

export default function DeliveryStatusControls({ delivery }: { delivery: DeliveryDTO }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nextSteps = NEXT_STEPS[delivery.status] ?? [];

  async function transitionTo(status: DeliveryStatus) {
    setError(null);
    setLoading(true);
    const res = await fetch(`/api/deliveries/${delivery.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    }).catch(() => null);
    const data = res ? await res.json().catch(() => null) : null;
    setLoading(false);
    if (!res?.ok) {
      setError(data?.message ?? "Failed to update delivery. Check your connection and try again.");
      return;
    }
    router.refresh();
  }

  async function handleCancel() {
    const ok = await confirm({
      title: "Cancel this delivery?",
      description: "The booking stays as it is; only the delivery is cancelled.",
      confirmLabel: "Cancel delivery",
      cancelLabel: "Keep delivery",
      tone: "danger",
    });
    if (ok) await transitionTo("CANCELLED");
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-slate-500 dark:text-slate-400">Current status</span>
        <StatusBadge status={delivery.status} />
      </div>

      {nextSteps.map((step) => (
        <button
          key={step.target}
          type="button"
          onClick={() => transitionTo(step.target)}
          disabled={loading}
          className="group flex w-full items-center justify-between gap-3 rounded-xl bg-cyan-600 px-4 py-3 text-left text-white shadow-sm transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400"
        >
          <span>
            <span className="block text-sm font-semibold">{step.label}</span>
            <span className="block text-xs opacity-80">{step.description}</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 transition group-hover:translate-x-0.5" aria-hidden />
        </button>
      ))}

      {delivery.status === "DELIVERED" ? (
        <Link
          href={`/bookings/${delivery.bookingId}#returns`}
          className="flex w-full items-center justify-between gap-3 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
        >
          <span className="inline-flex items-center gap-2"><PackageCheck className="h-4 w-4" aria-hidden /> Record returned items</span>
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      ) : null}

      {delivery.status === "SCHEDULED" ? (
        <button type="button" onClick={handleCancel} disabled={loading} className={`${appBtnDanger} w-full`}>
          Cancel delivery
        </button>
      ) : null}

      {loading ? <p className="text-xs text-slate-500 dark:text-slate-400" role="status">Updating…</p> : null}
      {error ? <p role="alert" className={appAlertError}>{error}</p> : null}
    </div>
  );
}
