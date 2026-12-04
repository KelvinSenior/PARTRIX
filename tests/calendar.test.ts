import { beforeEach, describe, expect, it, vi } from "vitest";

const { prisma, requirePermission, getOrganizationSettings, getInventoryAvailability } = vi.hoisted(() => ({
  prisma: {
    booking: { findMany: vi.fn() },
    delivery: { findMany: vi.fn() },
    inventoryItem: { findMany: vi.fn() },
  },
  requirePermission: vi.fn(),
  getOrganizationSettings: vi.fn(),
  getInventoryAvailability: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ prisma }));
vi.mock("@/lib/permissions", () => ({ requirePermission }));
vi.mock("@/services/settings", () => ({ getOrganizationSettings }));
vi.mock("@/services/inventoryAvailability", async () => {
  const actual = await vi.importActual<typeof import("@/services/inventoryAvailability")>("@/services/inventoryAvailability");
  return { ...actual, getInventoryAvailability };
});

import { getCalendarMonth } from "@/services/calendar";

describe("availability calendar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requirePermission.mockResolvedValue({ id: "u1", role: "ADMIN", organizationId: "org-a" });
    getOrganizationSettings.mockResolvedValue({ localization: { timeZone: "UTC" } });
    prisma.booking.findMany.mockResolvedValue([
      {
        id: "b1",
        bookingNumber: "BKG-1",
        status: "CONFIRMED",
        eventDate: new Date("2026-12-10T00:00:00.000Z"),
        returnDate: new Date("2026-12-12T00:00:00.000Z"),
        customer: { firstName: "Ama", lastName: "Owusu" },
        _count: { bookingItems: 2 },
      },
    ]);
    prisma.delivery.findMany.mockResolvedValue([
      {
        id: "d1",
        bookingId: "b1",
        status: "SCHEDULED",
        scheduledAt: new Date("2026-12-09T15:30:00.000Z"),
        address: "12 Ring Rd",
        booking: { bookingNumber: "BKG-1" },
        customer: { firstName: "Ama", lastName: "Owusu" },
      },
    ]);
    prisma.inventoryItem.findMany.mockResolvedValue([
      { id: "i1", name: "Chair", sku: "CH-1", status: "AVAILABLE", totalQuantity: 10, rentedQuantity: 0, damagedQuantity: 0, minimumThreshold: 2 },
    ]);
    getInventoryAvailability.mockResolvedValue(new Map([["i1", { availableQuantity: 4, committedQuantity: 6 }]]));
  });

  it("places starts, on-rent days, returns and deliveries on the right days", async () => {
    const calendar = await getCalendarMonth({ month: "2026-12", day: "2026-12-11" });
    const days = new Map(calendar.weeks.flat().map((day) => [day.date, day]));

    expect(calendar.label).toBe("December 2026");
    expect(calendar.weeks.every((week) => week.length === 7)).toBe(true);
    expect(days.get("2026-12-10")?.starts.map((b) => b.id)).toEqual(["b1"]);
    expect(days.get("2026-12-11")?.onRent.map((b) => b.id)).toEqual(["b1"]);
    expect(days.get("2026-12-12")?.returns.map((b) => b.id)).toEqual(["b1"]);
    expect(days.get("2026-12-09")?.deliveries[0]).toMatchObject({ id: "d1", time: "15:30" });
    expect(calendar.selectedDay?.date).toBe("2026-12-11");
    expect(calendar.availability?.[0]).toMatchObject({ id: "i1", available: 4, committed: 6 });
  });

  it("scopes queries to the workspace and excludes cancelled bookings", async () => {
    await getCalendarMonth({ month: "2026-12" });
    const where = prisma.booking.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({ organizationId: "org-a", status: { notIn: ["CANCELLED", "NO_SHOW"] } });
    expect(prisma.inventoryItem.findMany).not.toHaveBeenCalled();
  });

  it("falls back to the current month for invalid input", async () => {
    const calendar = await getCalendarMonth({ month: "2026-13", day: "bad" });
    expect(calendar.month).toMatch(/^\d{4}-\d{2}$/);
    expect(calendar.selectedDay).toBeNull();
  });
});
