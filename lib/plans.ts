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
