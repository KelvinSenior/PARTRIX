"use client";

import { useState } from "react";
import { Lock } from "lucide-react";
import { toastError } from "@/components/ui/Toast";

export type ProQuoteView = {
  months: number;
  /** e.g. "$111" */
  priceLabel: string;
  /** What Paystack charges when it isn't USD, e.g. "GH₵1,721". */
  chargeLabel: string | null;
};

/** Pick a number of months and continue to Paystack. */
export default function ProCheckout({ quotes, extending }: { quotes: ProQuoteView[]; extending: boolean }) {
  const [months, setMonths] = useState(quotes[0]?.months ?? 1);
  const [busy, setBusy] = useState(false);
  const selected = quotes.find((quote) => quote.months === months) ?? quotes[0];

  async function pay() {
    setBusy(true);
    try {
      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ months }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.authorizationUrl) throw new Error(body?.message || "The payment could not be started.");
      await openCheckout(body.accessCode, body.authorizationUrl);
    } catch (error) {
      toastError((error as Error).message);
      setBusy(false);
    }
  }

  /**
   * Paystack's pop-up keeps the customer inside Partrix. That matters on iPhone home-screen
   * apps, where leaving for another site opens a separate browser without the sign-in.
   * If the pop-up can't load, fall back to Paystack's own page (which returns via the callback).
   */
  async function openCheckout(accessCode: string | undefined, authorizationUrl: string) {
    let PaystackPop: (typeof import("@paystack/inline-js"))["default"] | null = null;
    try {
      if (accessCode) PaystackPop = (await import("@paystack/inline-js")).default;
    } catch {
      PaystackPop = null;
    }
    if (!PaystackPop || !accessCode) {
      window.location.assign(authorizationUrl);
      return;
    }

    new PaystackPop().resumeTransaction(accessCode, {
      onSuccess: (transaction) => void finish(transaction.reference),
      onCancel: () => setBusy(false),
      onError: () => window.location.assign(authorizationUrl),
    });
  }

  /** Confirms with our server (which checks with Paystack), then shows the result on this page. */
  async function finish(reference: string) {
    let billing = "pending";
    try {
      const response = await fetch("/api/billing/confirm", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference }),
      });
      const body = await response.json().catch(() => null);
      if (response.ok && body?.billing) billing = body.billing;
    } catch {
      /* the webhook will still confirm it; show "pending" */
    }
    const target = new URL(`/settings?billing=${encodeURIComponent(billing)}#plan`, window.location.href);
    // Going to the exact same address only jumps to #plan; reload so the new plan shows.
    if (target.href === window.location.href) window.location.reload();
    else window.location.assign(target.href);
  }

  return (
    <div>
      <fieldset>
        <legend className="text-xs font-semibold text-slate-300">{extending ? "Add months" : "Pay for"}</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {quotes.map((quote) => {
            const active = quote.months === months;
            return (
              <label
                key={quote.months}
                className={`flex cursor-pointer flex-col rounded-lg border px-3 py-2 text-sm transition ${
                  active ? "border-cyan-300 bg-cyan-400/15 text-white" : "border-white/15 bg-white/5 text-slate-300 hover:border-white/30"
                }`}
              >
                <input type="radio" name="pro-months" value={quote.months} checked={active} onChange={() => setMonths(quote.months)} className="sr-only" />
                <span className="font-semibold">{quote.months === 1 ? "1 month" : `${quote.months} months`}</span>
                <span className="text-xs text-slate-400">{quote.priceLabel}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <button
        type="button"
        onClick={pay}
        disabled={busy}
        className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-cyan-400 px-4 text-sm font-semibold text-[#050816] transition hover:bg-cyan-300 disabled:opacity-60"
      >
        <Lock className="h-4 w-4" aria-hidden />
        {busy ? "Opening Paystack…" : `Pay ${selected?.priceLabel ?? ""} with Paystack`}
      </button>
      <p className="mt-2 text-xs leading-5 text-slate-400">
        Card or mobile money.
        {selected?.chargeLabel ? ` Charged as ${selected.chargeLabel} at today's rate.` : ""} One-off payment, no automatic renewal.
      </p>
    </div>
  );
}
