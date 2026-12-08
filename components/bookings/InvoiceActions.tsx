"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, Mail, Sparkles } from "lucide-react";
import { appBtnPrimary, appBtnSecondary, appCard, appInput, appLabel, appTextarea } from "@/lib/appStyles";
import Modal from "@/components/ui/Modal";
import { toastError, toastSuccess } from "@/components/ui/Toast";
import ProBenefits from "@/components/plans/ProBenefits";
import { PRO_PRICE, formatProPrice } from "@/lib/plans";
import { isInstalledApp, isNativeApp, showInterstitialIfDue } from "@/lib/native";
import FileDownloadLink from "@/components/ui/FileDownloadLink";

const PROMO_KEY = "partrix-invoice-promo-shown";

type InvoiceActionsProps = {
  bookingId: string;
  customerEmail?: string | null;
  /** Free workspaces see a short Pro note after downloading, at most once per session. */
  showPromo?: boolean;
};

export default function InvoiceActions({ bookingId, customerEmail, showPromo = false }: InvoiceActionsProps) {
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState(customerEmail ?? "");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [promoOpen, setPromoOpen] = useState(false);

  // The download itself is never delayed: the link works as normal and the note opens alongside it.
  function handleDownload() {
    if (!showPromo) return;
    if (isNativeApp()) {
      // Android app: the download runs natively; Free workspaces may see an ad (rate limited), never a web upgrade prompt.
      void showInterstitialIfDue();
      return;
    }
    // Home-screen web apps get the phone's share sheet instead; don't stack a note on top of it.
    if (isInstalledApp()) return;
    try {
      if (sessionStorage.getItem(PROMO_KEY)) return;
      sessionStorage.setItem(PROMO_KEY, "1");
    } catch {
      /* storage blocked: still fine to show once */
    }
    window.setTimeout(() => setPromoOpen(true), 400);
  }

  async function sendInvoice(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);

    try {
      const response = await fetch(`/api/bookings/${bookingId}/invoice/send`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to, message: message || undefined }),
      });
      const body = await response.json().catch(() => null);

      if (!response.ok) {
        const fieldMessage = body?.details?.fields
          ? Object.values(body.details.fields).flat().filter(Boolean).join(" ")
          : null;
        throw new Error(fieldMessage || body?.message || "Could not send invoice.");
      }

      toastSuccess("Invoice sent.");
      setOpen(false);
    } catch (error) {
      toastError((error as Error).message);
    } finally {
      setSending(false);
    }
  }

  return (
    <section className={`${appCard} p-6`}>
      <div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">Invoice</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Download the PDF or email it to the customer.</p>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
        <FileDownloadLink href={`/api/bookings/${bookingId}/invoice`} newTab onClick={handleDownload} className={`${appBtnSecondary} w-full`}>
          <Download className="h-4 w-4" aria-hidden />
          Download PDF
        </FileDownloadLink>
        <button type="button" onClick={() => setOpen(true)} className={`${appBtnPrimary} w-full`}>
          <Mail className="h-4 w-4" aria-hidden />
          Send invoice
        </button>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Send invoice" description="The invoice PDF is attached to the email." size="md">
        <form onSubmit={sendInvoice} className="space-y-4">
          <label className={appLabel}>
            Recipient email
            <input
              type="email"
              required
              value={to}
              onChange={(event) => setTo(event.target.value)}
              className={`${appInput} mt-1.5`}
              autoComplete="email"
            />
          </label>
          <label className={appLabel}>
            Message <span className="font-normal text-slate-400">(optional)</span>
            <textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              rows={4}
              className={`${appTextarea} mt-1.5 resize-none`}
              placeholder="Add a short note for the customer."
            />
          </label>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setOpen(false)} className={appBtnSecondary}>Cancel</button>
            <button type="submit" disabled={sending} className={appBtnPrimary}>
              <Mail className="h-4 w-4" aria-hidden />
              {sending ? "Sending…" : "Send invoice"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={promoOpen} onClose={() => setPromoOpen(false)} title="Your invoice is downloading" description="Check your downloads folder in a moment." size="sm">
        <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-4 dark:border-cyan-400/30 dark:bg-cyan-500/10">
          <p className="flex items-center gap-2 text-sm font-semibold text-cyan-900 dark:text-cyan-100">
            <Sparkles className="h-4 w-4" aria-hidden />
            {`Partrix Pro: ${formatProPrice(PRO_PRICE.launch)} / ${PRO_PRICE.period} launch price`}
          </p>
          <div className="mt-3">
            <ProBenefits />
          </div>
        </div>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => setPromoOpen(false)} className={appBtnSecondary}>Close</button>
          <Link href="/settings#plan" onClick={() => setPromoOpen(false)} className={appBtnPrimary}>See plans</Link>
        </div>
      </Modal>
    </section>
  );
}
