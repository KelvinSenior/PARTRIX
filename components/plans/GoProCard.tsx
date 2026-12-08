"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, X } from "lucide-react";
import { PRO_PRICE, formatProPrice } from "@/lib/plans";

const DISMISS_KEY = "partrix-go-pro-dismissed-until";
const DISMISS_DAYS = 7;

/** Small Pro promotion for Free workspaces. Hidden for a week when dismissed. */
export default function GoProCard() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const until = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
      setVisible(!until || until < Date.now());
    } catch {
      setVisible(true);
    }
  }, []);

  function dismiss() {
    setVisible(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now() + DISMISS_DAYS * 86_400_000));
    } catch {
      /* ignore */
    }
  }

  if (!visible) return null;

  return (
    <div className="relative mb-3 overflow-hidden rounded-xl bg-[#0B1020] p-3.5 text-white">
      <div aria-hidden className="pointer-events-none absolute -right-8 -top-10 h-24 w-24 rounded-full bg-cyan-500/30 blur-2xl" />
      <button
        type="button"
        onClick={dismiss}
        className="absolute right-1.5 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white"
        aria-label="Hide for a week"
      >
        <X className="h-3.5 w-3.5" aria-hidden />
      </button>
      <p className="relative flex items-center gap-1.5 text-sm font-semibold">
        <Sparkles className="h-4 w-4 text-cyan-300" aria-hidden />
        Partrix Pro
      </p>
      <p className="relative mt-1 pr-4 text-xs leading-5 text-slate-300">{`No promotions, unbranded invoices and no limits. ${formatProPrice(PRO_PRICE.launch)} / ${PRO_PRICE.period} at launch.`}</p>
      <Link href="/settings#plan" className="relative mt-2.5 inline-flex text-xs font-semibold text-cyan-300 hover:text-cyan-200">
        See plans →
      </Link>
    </div>
  );
}
