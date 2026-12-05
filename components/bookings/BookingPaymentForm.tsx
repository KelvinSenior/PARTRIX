"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { appAlertError, appAlertSuccess, appBtnPrimary, appCard, appInput, appLabel, appTextarea } from "@/lib/appStyles";
import type { PaymentMethod } from "@/types/finance";
import type { SettingsDTO } from "@/types/settings";

const paymentMethods = [
  { label: "Cash", value: "CASH" },
  { label: "Credit card", value: "CREDIT_CARD" },
  { label: "Bank transfer", value: "BANK_TRANSFER" },
  { label: "Check", value: "CHECK" },
  { label: "Mobile wallet", value: "MOBILE_WALLET" },
];

const paymentTypes = [
  { label: "Rental payment", value: "RENTAL" },
  { label: "Refundable deposit payment", value: "SECURITY_DEPOSIT" },
  { label: "Refund", value: "REFUND" },
];

export default function BookingPaymentForm({ bookingId, settings }: { bookingId: string; settings: SettingsDTO }) {
  const router = useRouter();
  const enabledMethods = paymentMethods.filter((option) =>
    settings.payment.acceptedMethods.includes(option.value as PaymentMethod),
  );
  const [amount, setAmount] = useState(0);
  const [method, setMethod] = useState(enabledMethods[0]?.value ?? "CASH");
  const [type, setType] = useState("RENTAL");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);

    try {
      const response = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId,
          amount,
          method,
          type,
          transactionReference: reference || undefined,
          notes: notes || undefined,
        }),
      });

      const body = await response.json();
      if (!response.ok) {
        throw new Error(body?.message || "Failed to record payment.");
      }

      setMessage("Payment recorded successfully.");
      setAmount(0);
      setReference("");
      setNotes("");
      router.refresh();
    } catch (err: any) {
      setError(err?.message ?? "Could not record payment.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section id="booking-payment" className={`${appCard} scroll-mt-24`} aria-labelledby="booking-payment-heading">
      <div className="mb-4">
        <h2 id="booking-payment-heading" className="text-base font-semibold text-slate-900 dark:text-white">Record payment</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">A rental payment, deposit or refund for this booking.</p>
      </div>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
          <label className={appLabel}>
            Amount
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={amount || ""}
              onChange={(e) => setAmount(Number(e.target.value))}
              className={`${appInput} mt-1.5`}
            />
          </label>
          <label className={appLabel}>
            Type
            <select value={type} onChange={(e) => setType(e.target.value)} className={`${appInput} mt-1.5`}>
              {paymentTypes.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
          <label className={appLabel}>
            Method
            <select value={method} onChange={(e) => setMethod(e.target.value)} className={`${appInput} mt-1.5`}>
              {enabledMethods.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
          <label className={appLabel}>
            Reference {settings.payment.requireTransactionReference ? null : <span className="font-normal text-slate-400">(optional)</span>}
            <input
              type="text"
              placeholder="e.g. MoMo or bank reference"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              className={`${appInput} mt-1.5`}
              required={settings.payment.requireTransactionReference}
            />
          </label>
        </div>

        <label className={appLabel}>
          Notes <span className="font-normal text-slate-400">(optional)</span>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={`${appTextarea} mt-1.5 resize-none`}
          />
        </label>

        {message ? (
          <div role="status" className={appAlertSuccess}>{message}</div>
        ) : null}

        {error ? (
          <div role="alert" className={appAlertError}>{error}</div>
        ) : null}

        <button
          type="submit"
          disabled={loading || amount <= 0}
          className={`${appBtnPrimary} w-full`}
        >
          {loading ? "Recording..." : "Record payment"}
        </button>
      </form>
    </section>
  );
}
