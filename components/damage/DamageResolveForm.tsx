"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { appAlertError, appBtnPrimary, appInput } from "@/lib/appStyles";
import { Check } from "lucide-react";
import { selectAllOnFocus } from "@/components/ui/NumberInput";

export default function DamageResolveForm({ damageReportId }: { damageReportId: string }) {
  const router = useRouter();
  const [action, setAction] = useState<"repair" | "mark_lost" | "none">("repair");
  const [customerCharge, setCustomerCharge] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleResolve(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const chargeVal = customerCharge ? parseFloat(customerCharge) : null;

    try {
      const res = await fetch(`/api/damage/${damageReportId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          customerCharge: chargeVal,
        }),
      });

      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json?.message ?? "Failed to resolve damage report.");
      }

      router.refresh();
    } catch (err: any) {
      setError(err?.message ?? "Failed to resolve report.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleResolve} className="space-y-4">
      <div>
        <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
          What happened to the item?
        </label>
        <select
          value={action}
          onChange={(e) => setAction(e.target.value as any)}
          className={appInput}
        >
          <option value="repair">Repair item (restores availability)</option>
          <option value="mark_lost">Mark as lost (reduces total count)</option>
          <option value="none">Close without stock change</option>
        </select>
      </div>

      <div>
        <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
          Charge to customer <span className="font-normal text-slate-400">(optional)</span>
        </label>
        <input
          type="number" onFocus={selectAllOnFocus}
          step="0.01"
          placeholder="0.00"
          value={customerCharge}
          onChange={(e) => setCustomerCharge(e.target.value)}
          className={appInput}
        />
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          Records an assessment in this damage report only. It is not recorded as a collected payment.
        </p>
      </div>

      {error && (
        <div role="alert" className={appAlertError}>{error}</div>
      )}

      <button type="submit" disabled={loading} className={`${appBtnPrimary} w-full gap-2`}>
        <Check className="h-4 w-4" />
        {loading ? "Resolving…" : "Mark as resolved"}
      </button>
    </form>
  );
}
