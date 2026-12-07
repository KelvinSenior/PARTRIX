import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { PlanLimitError } from "@/lib/domainErrors";
import { getCalendarDateStart } from "@/services/inventoryAvailability";
import { PLAN_LIMITS, effectivePlan, limitMessage, limitsEnforced, planFeatures, type LimitKind, type PlanId } from "@/lib/plans";

export type WorkspacePlanInfo = {
  plan: PlanId;
  /** The stored plan, which may be an expired PRO. */
  storedPlan: PlanId;
  expiresAt: string | null;
  source: string | null;
  features: ReturnType<typeof planFeatures>;
  limitsEnforced: boolean;
};

export type PlanUsage = Record<LimitKind, { used: number; max: number | null }>;

/** The workspace's plan, read once per request. Unknown workspaces count as FREE. */
export const getWorkspacePlan = cache(async (organizationId: string): Promise<WorkspacePlanInfo> => {
  const organization = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { plan: true, planExpiresAt: true, planSource: true },
  });
  const plan = effectivePlan(organization?.plan, organization?.planExpiresAt);
  return {
    plan,
    storedPlan: organization?.plan === "PRO" ? "PRO" : "FREE",
    expiresAt: organization?.planExpiresAt?.toISOString() ?? null,
    source: organization?.planSource ?? null,
    features: planFeatures(plan),
    limitsEnforced: limitsEnforced(),
  };
});

/** Milliseconds the zone is ahead of UTC at `instant`. */
function zoneOffsetMs(instant: Date, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(instant)
      .map(({ type, value }) => [type, value]),
  );
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/** Midnight on the 1st of the current month in the workspace time zone, as a UTC instant. */
export function monthStart(timeZone: string, now = new Date()) {
  let zone = timeZone;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
  } catch {
    zone = "UTC";
  }
  const today = getCalendarDateStart(now, zone);
  const firstOfMonthUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1);
  // Two passes handle zones whose offset changes around midnight (DST).
  let guess = firstOfMonthUtc - zoneOffsetMs(new Date(firstOfMonthUtc), zone);
  guess = firstOfMonthUtc - zoneOffsetMs(new Date(guess), zone);
  return new Date(guess);
}

async function countUsage(organizationId: string, kind: LimitKind, timeZone: string) {
  switch (kind) {
    case "members": {
      const [users, invitations] = await Promise.all([
        prisma.user.count({ where: { organizationId } }),
        prisma.organizationInvitation.count({
          where: { organizationId, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
        }),
      ]);
      return users + invitations;
    }
    case "inventoryItems":
      return prisma.inventoryItem.count({ where: { organizationId } });
    case "bookingsPerMonth":
      return prisma.booking.count({ where: { organizationId, createdAt: { gte: monthStart(timeZone) } } });
  }
}

export async function getPlanUsage(organizationId: string, timeZone: string): Promise<PlanUsage> {
  const { plan } = await getWorkspacePlan(organizationId);
  const kinds: LimitKind[] = ["members", "inventoryItems", "bookingsPerMonth"];
  const counts = await Promise.all(kinds.map((kind) => countUsage(organizationId, kind, timeZone)));
  return Object.fromEntries(kinds.map((kind, index) => [kind, { used: counts[index], max: PLAN_LIMITS[plan][kind] }])) as PlanUsage;
}

/**
 * Throws PlanLimitError when adding one more record would pass the Free limit.
 * Does nothing while limits are not enforced, or for PRO workspaces.
 */
export async function assertWithinPlanLimit(organizationId: string, kind: LimitKind, timeZone = "UTC") {
  if (!limitsEnforced()) return;
  const { plan } = await getWorkspacePlan(organizationId);
  const max = PLAN_LIMITS[plan][kind];
  if (max === null) return;
  const used = await countUsage(organizationId, kind, timeZone);
  if (used >= max) throw new PlanLimitError(limitMessage(kind, max), { limit: kind, max });
}
