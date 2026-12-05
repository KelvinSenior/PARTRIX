"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toastSuccess } from "@/components/ui/Toast";
import { appAlertError, appBtnPrimary, appInput, appLabel } from "@/lib/appStyles";
import { selectAllOnFocus } from "@/components/ui/NumberInput";

const categories = [
  { value: "OPERATIONS", label: "Operations" },
  { value: "MAINTENANCE", label: "Maintenance & repairs" },
  { value: "PROCUREMENT", label: "New stock / procurement" },
  { value: "MARKETING", label: "Marketing" },
  { value: "OTHER", label: "Other" },
];

export default function ExpenseForm({ bookingId }: { bookingId?: string | null }) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("OPERATIONS");
  const [vendor, setVendor] = useState("");
  const [incurredAt, setIncurredAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter an expense amount greater than zero.");
      return;
    }
    if (!incurredAt) {
      setError("Choose the date of the expense.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // The API expects a full timestamp; store the chosen calendar day at UTC midnight.
        body: JSON.stringify({ bookingId, amount: value, category, vendor, incurredAt: new Date(`${incurredAt}T00:00:00.000Z`).toISOString(), notes }),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        const fields = payload?.details?.fields ?? {};
        const first = Object.values(fields).flat()[0];
        throw new Error((typeof first === "string" && first) || payload?.message || "Failed to record expense.");
      }
      setAmount("");
      setVendor("");
      setNotes("");
      toastSuccess("Expense recorded.");
      router.refresh();
    } catch (err) {
      setError((err as Error).message || "Could not record expense.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
        <label className={appLabel}>
          Amount
          <input type="number" onFocus={selectAllOnFocus} inputMode="decimal" step="0.01" min="0" className={`${appInput} mt-1.5`} value={amount} onChange={(e) => { setAmount(e.target.value); if (error) setError(null); }} placeholder="0.00" required />
        </label>
        <label className={appLabel}>
          Category
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={`${appInput} mt-1.5`}>
            {categories.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className={appLabel}>
          Date
          <input type="date" className={`${appInput} mt-1.5`} value={incurredAt} onChange={(e) => setIncurredAt(e.target.value)} required />
        </label>
        <label className={appLabel}>
          Vendor <span className="font-normal text-slate-400">(optional)</span>
          <input className={`${appInput} mt-1.5`} value={vendor} onChange={(e) => setVendor(e.target.value)} maxLength={160} />
        </label>
      </div>
      <label className={appLabel}>
        Notes <span className="font-normal text-slate-400">(optional)</span>
        <input className={`${appInput} mt-1.5`} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
      </label>
      {error ? <p role="alert" className={appAlertError}>{error}</p> : null}
      <button type="submit" disabled={loading} className={`${appBtnPrimary} w-full sm:w-auto`}>
        {loading ? "Saving…" : "Record expense"}
      </button>
    </form>
  );
}
