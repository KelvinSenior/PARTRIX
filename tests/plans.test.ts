import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { prisma } = vi.hoisted(() => ({
  prisma: {
    organization: { findUnique: vi.fn() },
    user: { count: vi.fn() },
    organizationInvitation: { count: vi.fn() },
    inventoryItem: { count: vi.fn() },
    booking: { count: vi.fn() },
  },
}));

vi.mock("@/lib/prisma", () => ({ prisma }));
// React's cache() memoises across calls in a test file; use the plain function instead.
vi.mock("react", async (importOriginal) => ({ ...(await importOriginal<typeof import("react")>()), cache: <T,>(fn: T) => fn }));

import { PlanLimitError } from "@/lib/domainErrors";
import { effectivePlan, planFeatures } from "@/lib/plans";
import { assertWithinPlanLimit, getPlanUsage, monthStart } from "@/services/plans";

describe("plan rules", () => {
  it("treats PRO as active until it expires", () => {
    const now = new Date("2026-12-06T12:00:00.000Z");
    expect(effectivePlan("PRO", null, now)).toBe("PRO");
    expect(effectivePlan("PRO", "2027-01-01T00:00:00.000Z", now)).toBe("PRO");
    expect(effectivePlan("PRO", "2026-12-01T00:00:00.000Z", now)).toBe("FREE");
    expect(effectivePlan("FREE", null, now)).toBe("FREE");
    expect(effectivePlan(undefined, null, now)).toBe("FREE");
  });

  it("shows promotions and invoice branding only on Free", () => {
    expect(planFeatures("FREE")).toEqual({ showPromotions: true, invoiceBranding: true });
    expect(planFeatures("PRO")).toEqual({ showPromotions: false, invoiceBranding: false });
  });

  it("starts the month at local midnight in the workspace time zone", () => {
    const now = new Date("2026-12-06T12:00:00.000Z");
    expect(monthStart("UTC", now).toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(monthStart("Africa/Accra", now).toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(monthStart("America/New_York", now).toISOString()).toBe("2026-12-01T05:00:00.000Z");
    expect(monthStart("Asia/Tokyo", now).toISOString()).toBe("2026-11-30T15:00:00.000Z");
    expect(monthStart("Not/AZone", now).toISOString()).toBe("2026-12-01T00:00:00.000Z");
  });
});

describe("plan limits", () => {
  const original = process.env.PLAN_LIMITS_ENFORCED;

  beforeEach(() => {
    vi.clearAllMocks();
    prisma.organization.findUnique.mockResolvedValue({ plan: "FREE", planExpiresAt: null, planSource: null });
    prisma.inventoryItem.count.mockResolvedValue(100);
    prisma.booking.count.mockResolvedValue(12);
    prisma.user.count.mockResolvedValue(2);
    prisma.organizationInvitation.count.mockResolvedValue(1);
  });

  afterEach(() => {
    process.env.PLAN_LIMITS_ENFORCED = original;
  });

  it("does not block anything while limits are switched off", async () => {
    process.env.PLAN_LIMITS_ENFORCED = "false";
    await expect(assertWithinPlanLimit("org-a", "inventoryItems")).resolves.toBeUndefined();
    expect(prisma.inventoryItem.count).not.toHaveBeenCalled();
  });

  it("blocks a Free workspace at its limit when enforced", async () => {
    process.env.PLAN_LIMITS_ENFORCED = "true";
    await expect(assertWithinPlanLimit("org-a", "inventoryItems")).rejects.toBeInstanceOf(PlanLimitError);
    await expect(assertWithinPlanLimit("org-a", "members")).rejects.toThrow("up to 3 team members");
    await expect(assertWithinPlanLimit("org-a", "bookingsPerMonth")).resolves.toBeUndefined();
  });

  it("never blocks an active Pro workspace, but does once Pro has expired", async () => {
    process.env.PLAN_LIMITS_ENFORCED = "true";
    prisma.organization.findUnique.mockResolvedValue({ plan: "PRO", planExpiresAt: new Date(Date.now() + 86_400_000), planSource: "MANUAL" });
    await expect(assertWithinPlanLimit("org-a", "inventoryItems")).resolves.toBeUndefined();

    prisma.organization.findUnique.mockResolvedValue({ plan: "PRO", planExpiresAt: new Date(Date.now() - 86_400_000), planSource: "MANUAL" });
    await expect(assertWithinPlanLimit("org-a", "inventoryItems")).rejects.toBeInstanceOf(PlanLimitError);
  });

  it("reports usage against the Free limits", async () => {
    const usage = await getPlanUsage("org-a", "Africa/Accra");
    expect(usage).toEqual({
      members: { used: 3, max: 3 },
      inventoryItems: { used: 100, max: 100 },
      bookingsPerMonth: { used: 12, max: 40 },
    });
  });
});
