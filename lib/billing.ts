/**
 * Pro billing rules shared by server and client. No database or network access.
 *
 * Pro is prepaid for a number of months and does not renew automatically
 * (mobile money can't be charged again without the customer). Paying while
 * Pro is active adds the months to the end of the current period.
 */
import { PRO_PRICE } from "@/lib/plans";

export const BILLING_MONTH_OPTIONS = [1, 3, 6, 12] as const;
export type BillingMonths = (typeof BILLING_MONTH_OPTIONS)[number];

export type ChargeCurrency = "GHS" | "USD";

export type BillingConfig = {
  enabled: boolean;
  currency: ChargeCurrency;
  /** Cedis per US dollar, when charging in GHS. */
  ghsPerUsd: number | null;
};

/** Reads the Paystack settings from the environment. Checkout is enabled only when it can price a charge. */
export function billingConfig(source: Record<string, string | undefined> = process.env): BillingConfig {
  const currency: ChargeCurrency = source.PAYSTACK_CURRENCY === "USD" ? "USD" : "GHS";
  const rate = Number(source.PAYSTACK_GHS_PER_USD);
  const ghsPerUsd = Number.isFinite(rate) && rate > 0 ? rate : null;
  const hasKey = Boolean(source.PAYSTACK_SECRET_KEY?.trim());
  return { enabled: hasKey && (currency === "USD" || ghsPerUsd !== null), currency, ghsPerUsd };
}

export function isBillingMonths(value: unknown): value is BillingMonths {
  return BILLING_MONTH_OPTIONS.includes(value as BillingMonths);
}

export type ProQuote = {
  months: BillingMonths;
  priceUsd: number;
  /** Amount in the currency's subunit (pesewas or cents), as Paystack expects. */
  chargeAmount: number;
  chargeCurrency: ChargeCurrency;
};

/**
 * Prices `months` of Pro at the launch price. GHS charges are converted at the
 * configured rate and rounded to whole cedis so customers see a clean figure.
 */
export function quotePro(months: BillingMonths, config: Pick<BillingConfig, "currency" | "ghsPerUsd">): ProQuote {
  const priceUsd = PRO_PRICE.launch * months;
  if (config.currency === "USD") {
    return { months, priceUsd, chargeAmount: Math.round(priceUsd * 100), chargeCurrency: "USD" };
  }
  if (!config.ghsPerUsd) throw new Error("PAYSTACK_GHS_PER_USD is required to charge in GHS.");
  return { months, priceUsd, chargeAmount: Math.round(priceUsd * config.ghsPerUsd) * 100, chargeCurrency: "GHS" };
}

export function formatCharge(amount: number, currency: string) {
  const major = amount / 100;
  const value = major.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(major) ? 0 : 2, maximumFractionDigits: 2 });
  return currency === "GHS" ? `GH₵${value}` : currency === "USD" ? `$${value}` : `${currency} ${value}`;
}

/** Adds calendar months, keeping the time of day and clamping to the last day (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(date: Date, months: number) {
  const result = new Date(date.getTime());
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

/**
 * The period a new payment buys. It starts now, or at the end of a Pro period
 * that is still running, so paying early never loses days.
 */
export function proPeriodFor(
  current: { plan: string | null | undefined; expiresAt: Date | null | undefined },
  months: number,
  now = new Date(),
) {
  const running = current.plan === "PRO" && current.expiresAt && current.expiresAt.getTime() > now.getTime();
  const start = running ? new Date(current.expiresAt!.getTime()) : now;
  return { start, end: addMonths(start, months) };
}
