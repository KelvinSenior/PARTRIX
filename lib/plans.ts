/**
 * Plan rules shared by server and client. No database access here.
 *
 * Free workspaces see Partrix promotions and a small "Created with Partrix"
 * line on invoices. Plan limits only block new records when
 * PLAN_LIMITS_ENFORCED=true (early access runs without limits).
 */

export type PlanId = "FREE" | "PRO";
export type LimitKind = "members" | "inventoryItems" | "bookingsPerMonth";

export const PLAN_LIMITS: Record<PlanId, Record<LimitKind, number | null>> = {
  FREE: { members: 3, inventoryItems: 100, bookingsPerMonth: 40 },
  PRO: { members: null, inventoryItems: null, bookingsPerMonth: null },
};

/**
 * Pro pricing shown on the landing page and in Settings. `regular` is the price
 * new customers pay after the launch offer ends, so the struck-through figure
 * is a real price, not an invented one. Keep both honest if they change.
 */
export const PRO_PRICE = {
  launch: 37,
  regular: 59,
  currency: "USD",
  symbol: "$",
  period: "month",
} as const;

export const PRO_SAVING_PERCENT = Math.round((1 - PRO_PRICE.launch / PRO_PRICE.regular) * 100);

export function formatProPrice(amount: number) {
  return `${PRO_PRICE.symbol}${amount}`;
}

export const LIMIT_LABELS: Record<LimitKind, { label: string; noun: string }> = {
  members: { label: "Team members", noun: "team members (including pending invitations)" },
  inventoryItems: { label: "Inventory items", noun: "inventory items" },
  bookingsPerMonth: { label: "New bookings this month", noun: "new bookings a month" },
};

/** PRO only counts while it has not expired. */
export function effectivePlan(plan: string | null | undefined, expiresAt: Date | string | null | undefined, now = new Date()): PlanId {
  if (plan !== "PRO") return "FREE";
  if (!expiresAt) return "PRO";
  const expiry = expiresAt instanceof Date ? expiresAt : new Date(expiresAt);
  return Number.isFinite(expiry.getTime()) && expiry.getTime() > now.getTime() ? "PRO" : "FREE";
}

export function planFeatures(plan: PlanId) {
  return {
    showPromotions: plan === "FREE",
    invoiceBranding: plan === "FREE",
  };
}

export function limitsEnforced() {
  return process.env.PLAN_LIMITS_ENFORCED === "true";
}

export function limitMessage(kind: LimitKind, max: number) {
  return `Your Free plan includes up to ${max} ${LIMIT_LABELS[kind].noun}. Upgrade to Pro to add more.`;
}
