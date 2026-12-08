import Link from "next/link";
import { ArrowRight, Check, Minus, Sparkles } from "lucide-react";
import ProPrice from "@/components/plans/ProPrice";
import { formatProPrice } from "@/lib/plans";
import { billingConfig } from "@/lib/billing";

const freeFeatures = [
  "Bookings, calendar and availability checks",
  "Inventory, customers, deliveries and returns",
  "Payments, deposits, expenses and reports",
  "PDF invoices and CSV exports",
  "Up to 3 team members",
  "Up to 100 inventory items",
  "Up to 40 new bookings a month",
];

const proFeatures = [
  "Everything in Free",
  "Unlimited team members",
  "Unlimited inventory items and bookings",
  "No Partrix promotions",
  "Invoices without Partrix branding",
  "Priority support",
];

const comparison: Array<{ label: string; free: string | boolean; pro: string | boolean }> = [
  { label: "Team members", free: "3", pro: "Unlimited" },
  { label: "Inventory items", free: "100", pro: "Unlimited" },
  { label: "New bookings per month", free: "40", pro: "Unlimited" },
  { label: "All core features", free: true, pro: true },
  { label: "Partrix promotions", free: "Shown", pro: "None" },
  { label: "\"Created with Partrix\" on invoices", free: true, pro: false },
];

function Cell({ value }: { value: string | boolean }) {
  if (value === true) return <Check className="mx-auto h-4 w-4 text-cyan-700" aria-label="Included" />;
  if (value === false) return <Minus className="mx-auto h-4 w-4 text-slate-300" aria-label="Not included" />;
  return <span>{value}</span>;
}

export default function PricingTable() {
  // Read at build time: the landing page is static, so redeploy after setting the Paystack keys.
  const paymentsOpen = billingConfig().enabled;
  return (
    <div>
      <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-2">
        <article className="flex flex-col rounded-2xl border border-slate-200 bg-white p-7 sm:p-8">
          <h3 className="text-lg font-semibold text-[#0B1020]">Free</h3>
          <p className="mt-1 text-sm text-slate-600">Everything a small rental business needs to get organised.</p>
          <p className="mt-6 flex items-baseline gap-2">
            <span className="text-4xl font-semibold tracking-tight text-[#0B1020]">{formatProPrice(0)}</span>
            <span className="text-sm text-slate-500">forever</span>
          </p>
          <Link
            href="/signup"
            className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#0B1020] px-5 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            Start free
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <ul className="mt-7 space-y-3 border-t border-slate-100 pt-6">
            {freeFeatures.map((feature) => (
              <li key={feature} className="flex items-start gap-3 text-sm text-slate-700">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-cyan-700" aria-hidden />
                {feature}
              </li>
            ))}
          </ul>
        </article>

        <article className="relative flex flex-col overflow-hidden rounded-2xl bg-[#0B1020] p-7 text-white shadow-[0_30px_70px_-25px_rgba(8,145,178,0.55)] sm:p-8">
          <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-cyan-500/25 blur-3xl" />
          <div className="relative flex items-center justify-between gap-3">
            <h3 className="text-lg font-semibold">Pro</h3>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-400/15 px-3 py-1 text-xs font-semibold text-cyan-200 ring-1 ring-inset ring-cyan-300/30">
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
              Launch offer
            </span>
          </div>
          <p className="relative mt-1 text-sm text-slate-300">For growing teams that want no limits and a cleaner look.</p>
          <div className="relative mt-6">
            <ProPrice dark />
          </div>
          {paymentsOpen ? (
            <Link
              href="/settings#plan"
              className="relative mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-cyan-400 px-5 text-sm font-semibold text-[#050816] transition hover:bg-cyan-300"
            >
              Upgrade to Pro
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          ) : (
            <span className="relative mt-6 inline-flex min-h-12 items-center justify-center rounded-lg border border-white/15 bg-white/5 px-5 text-sm font-semibold text-slate-200">
              Upgrades open soon
            </span>
          )}
          <ul className="relative mt-7 space-y-3 border-t border-white/10 pt-6">
            {proFeatures.map((feature) => (
              <li key={feature} className="flex items-start gap-3 text-sm text-slate-200">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" aria-hidden />
                {feature}
              </li>
            ))}
          </ul>
        </article>
      </div>

      <div className="mx-auto mt-10 max-w-3xl overflow-x-auto">
        <table className="w-full min-w-[480px] text-sm">
          <caption className="sr-only">Free and Pro plan comparison</caption>
          <thead>
            <tr className="border-b border-slate-200 text-left">
              <th scope="col" className="py-3 pr-4 font-semibold text-slate-900">Compare plans</th>
              <th scope="col" className="w-28 py-3 text-center font-semibold text-slate-900">Free</th>
              <th scope="col" className="w-28 py-3 text-center font-semibold text-slate-900">Pro</th>
            </tr>
          </thead>
          <tbody>
            {comparison.map((row) => (
              <tr key={row.label} className="border-b border-slate-100">
                <th scope="row" className="py-3 pr-4 text-left font-normal text-slate-600">{row.label}</th>
                <td className="py-3 text-center text-slate-800"><Cell value={row.free} /></td>
                <td className="py-3 text-center text-slate-800"><Cell value={row.pro} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mx-auto mt-6 max-w-2xl text-center text-sm text-slate-500">
        {paymentsOpen
          ? "Pay for Pro by card or mobile money through Paystack, for 1 to 12 months at a time. No automatic renewal."
          : "Early access: every feature is free today, with no limits. Pro upgrades and Free plan limits start together, and you'll hear from us first."}
      </p>
    </div>
  );
}
