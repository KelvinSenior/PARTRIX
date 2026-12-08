import { Sparkles } from "lucide-react";
import { appCard, appSectionTitle, appSubtitle } from "@/lib/appStyles";
import { formatDate } from "@/lib/branding";
import { LIMIT_LABELS, PLAN_LIMITS, type LimitKind } from "@/lib/plans";
import type { PlanUsage, WorkspacePlanInfo } from "@/services/plans";
import type { SettingsDTO } from "@/types/settings";
import StatusBadge from "@/components/ui/StatusBadge";
import ProBenefits from "@/components/plans/ProBenefits";
import ProPrice from "@/components/plans/ProPrice";
import ProCheckout, { type ProQuoteView } from "@/components/settings/ProCheckout";
import { formatCharge } from "@/lib/billing";
import type { PlanPaymentDTO } from "@/services/billing";

export type PlanBillingView = {
  /** Paystack is configured. */
  enabled: boolean;
  /** The signed-in user may pay (owners and admins). */
  canManage: boolean;
  quotes: ProQuoteView[];
  payments: PlanPaymentDTO[];
};

const order: LimitKind[] = ["members", "inventoryItems", "bookingsPerMonth"];

function UsageRow({ kind, used, max, enforced, native }: { kind: LimitKind; used: number; max: number | null; enforced: boolean; native: boolean }) {
  const ratio = max ? Math.min(used / max, 1) : 0;
  const atLimit = max !== null && used >= max;
  const near = max !== null && !atLimit && ratio >= 0.8;
  const bar = atLimit ? "bg-rose-500" : near ? "bg-amber-500" : "bg-cyan-600 dark:bg-cyan-400";

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-slate-700 dark:text-slate-300">{LIMIT_LABELS[kind].label}</span>
        <span className="tabular-nums font-medium text-slate-900 dark:text-white">
          {used.toLocaleString()}
          <span className="font-normal text-slate-500 dark:text-slate-400"> / {max === null ? "Unlimited" : max.toLocaleString()}</span>
        </span>
      </div>
      {max !== null ? (
        <div
          className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10"
          role="meter"
          aria-label={LIMIT_LABELS[kind].label}
          aria-valuemin={0}
          aria-valuemax={max}
          aria-valuenow={Math.min(used, max)}
        >
          <div className={`h-full rounded-full ${bar}`} style={{ width: `${Math.max(ratio * 100, used > 0 ? 3 : 0)}%` }} />
        </div>
      ) : null}
      {atLimit ? (
        <p className="mt-1.5 text-xs text-rose-700 dark:text-rose-300">
          {enforced
            ? native
              ? "Limit reached on the Free plan."
              : "Limit reached. Upgrade to Pro to add more."
            : "At the Free limit. This will be enforced once Pro upgrades open."}
        </p>
      ) : null}
    </div>
  );
}

export default function PlanPanel({
  plan,
  usage,
  settings,
  native = false,
  billing = { enabled: false, canManage: false, quotes: [], payments: [] },
}: {
  plan: WorkspacePlanInfo;
  usage: PlanUsage;
  settings: SettingsDTO;
  /** In the Android app: no prices or upgrade prompts (Google Play Billing rules). */
  native?: boolean;
  billing?: PlanBillingView;
}) {
  const isPro = plan.plan === "PRO";
  const expiredPro = plan.storedPlan === "PRO" && !isPro;
  // Free workspaces see the Pro card; Pro with an end date can extend once payments are open. Never in the app.
  const showCard = !native && (!isPro || (billing.enabled && Boolean(plan.expiresAt)));

  return (
    <section id="plan" aria-labelledby="plan-heading" className={`${appCard} scroll-mt-24`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="plan-heading" className={appSectionTitle}>Plan &amp; usage</h2>
          <p className={`${appSubtitle} mt-1`}>Your current plan and how much of it you&apos;re using.</p>
        </div>
        <StatusBadge status={plan.plan} label={isPro ? "Pro" : "Free"} tone={isPro ? "accent" : "neutral"} />
      </div>

      {isPro ? (
        <p className="mt-4 text-sm text-slate-700 dark:text-slate-300">
          {plan.expiresAt ? `Pro is active until ${formatDate(plan.expiresAt, settings)}.` : "Pro is active."} No promotions, unbranded invoices and no limits.
        </p>
      ) : expiredPro ? (
        <p className="mt-4 text-sm text-amber-800 dark:text-amber-200">Your Pro plan ended on {formatDate(plan.expiresAt, settings)}. You&apos;re on Free now.</p>
      ) : null}

      <div className={`mt-5 grid gap-6 ${showCard ? "lg:grid-cols-[minmax(0,1fr)_320px]" : ""}`}>
        <div className="space-y-5">
          {order.map((kind) => (
            <UsageRow key={kind} kind={kind} used={usage[kind].used} max={usage[kind].max} enforced={plan.limitsEnforced} native={native} />
          ))}
          {!isPro && !plan.limitsEnforced ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {`Early access: nothing is blocked today. Free limits (${PLAN_LIMITS.FREE.members} members, ${PLAN_LIMITS.FREE.inventoryItems} items, ${PLAN_LIMITS.FREE.bookingsPerMonth} bookings a month) apply ${native || billing.enabled ? "later" : "once Pro upgrades open"}, and you'll be told first.`}
            </p>
          ) : null}
          {billing.payments.length > 0 && !native ? (
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Pro payments</h3>
              <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm dark:divide-white/10 dark:border-white/10">
                {billing.payments.map((payment) => (
                  <li key={payment.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5">
                    <span className="text-slate-700 dark:text-slate-300">
                      {formatDate(payment.paidAt, settings)} · {payment.months === 1 ? "1 month" : `${payment.months} months`}
                      {payment.channel ? ` · ${payment.channel === "mobile_money" ? "Mobile money" : payment.channel === "card" ? "Card" : payment.channel}` : ""}
                    </span>
                    <span className="tabular-nums font-medium text-slate-900 dark:text-white">{formatCharge(payment.chargeAmount, payment.chargeCurrency)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        {showCard ? (
          <div className="relative overflow-hidden rounded-xl bg-[#0B1020] p-5 text-white">
            <div aria-hidden className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-cyan-500/30 blur-2xl" />
            <p className="relative flex items-center gap-2 text-sm font-semibold">
              <Sparkles className="h-4 w-4 text-cyan-300" aria-hidden />
              {isPro ? "Extend Partrix Pro" : "Partrix Pro"}
            </p>
            <div className="relative mt-3">
              <ProPrice size="sm" dark />
            </div>
            {!isPro ? (
              <div className="relative mt-4">
                <ProBenefits dark />
              </div>
            ) : (
              <p className="relative mt-3 text-xs leading-5 text-slate-300">New months are added after {formatDate(plan.expiresAt, settings)}.</p>
            )}
            <div className="relative mt-5">
              {billing.enabled && billing.canManage ? (
                <ProCheckout quotes={billing.quotes} extending={isPro} />
              ) : billing.enabled ? (
                <p className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-slate-200">Ask your workspace owner or an admin to upgrade.</p>
              ) : (
                <span className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-semibold text-slate-200">
                  Upgrades open soon
                </span>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
