"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toastSuccess } from "@/components/ui/Toast";
import { appAlertError, appBtnPrimary, appInput, appLabel } from "@/lib/appStyles";
import { selectAllOnFocus } from "@/components/ui/NumberInput";

const methods = [
  { value: "CASH", label: "Cash" },
  { value: "MOBILE_WALLET", label: "Mobile money / wallet" },
  { value: "BANK_TRANSFER", label: "Bank transfer" },
  { value: "CREDIT_CARD", label: "Card" },
  { value: "CHECK", label: "Cheque" },
];

export default function PaymentForm({ bookingId }: { bookingId?: string | null }) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("CASH");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter a payment amount greater than zero.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, amount: value, method, notes }),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        throw new Error(payload?.message || "Failed to record payment.");
      }
      setAmount("");
      setNotes("");
      toastSuccess("Payment recorded.");
      router.refresh();
    } catch (err) {
      setError((err as Error).message || "Could not record payment.");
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
          Method
          <select value={method} onChange={(e) => setMethod(e.target.value)} className={`${appInput} mt-1.5`}>
            {methods.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
      </div>
      <label className={appLabel}>
        Notes <span className="font-normal text-slate-400">(optional)</span>
        <input className={`${appInput} mt-1.5`} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
      </label>
      {error ? <p role="alert" className={appAlertError}>{error}</p> : null}
      <button type="submit" disabled={loading} className={`${appBtnPrimary} w-full sm:w-auto`}>
        {loading ? "Saving…" : "Record payment"}
      </button>
    </form>
  );
}
