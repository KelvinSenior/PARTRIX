import { beforeEach, describe, expect, it, vi } from "vitest";

const { prisma, requirePermission } = vi.hoisted(() => ({
  prisma: { booking: { findMany: vi.fn(), count: vi.fn() } },
  requirePermission: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ prisma }));
vi.mock("@/lib/permissions", () => ({ requirePermission }));
vi.mock("@/services/settings", () => ({ getOrganizationSettings: vi.fn() }));
vi.mock("@/services/audit", () => ({ logActivity: vi.fn() }));
vi.mock("@/services/notification", () => ({ createNotification: vi.fn() }));

import { listBookings } from "@/services/booking";

const decimal = (value: number) => ({ toString: () => value.toFixed(2), toNumber: () => value });

describe("booking list", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requirePermission.mockResolvedValue({ id: "user-a", role: "STAFF", organizationId: "org-a" });
    prisma.booking.count.mockResolvedValue(45);
    prisma.booking.findMany.mockResolvedValue([
      {
        id: "b1",
        bookingNumber: "BKG-1",
        eventDate: new Date("2026-12-10T00:00:00.000Z"),
        returnDate: null,
        status: "PENDING",
        totalAmount: decimal(120),
        balanceDue: decimal(20),
        customer: { id: "c1", firstName: "Ama", lastName: "Owusu", email: null },
        _count: { bookingItems: 3 },
      },
    ]);
  });

  it("applies filters and pages through every booking in the workspace", async () => {
    const result = await listBookings({ search: "ama", status: "PENDING", from: "2026-12-01", to: "2026-12-31", page: "3", pageSize: "20" });

    expect(result).toMatchObject({ total: 45, page: 3, pageSize: 20, pageCount: 3 });
    expect(result.bookings[0]).toMatchObject({ bookingNumber: "BKG-1", totalAmount: 120, balanceDue: 20, itemCount: 3 });
    const args = prisma.booking.findMany.mock.calls[0][0];
    expect(args).toMatchObject({ skip: 40, take: 20 });
    expect(args.where).toMatchObject({
      organizationId: "org-a",
      status: "PENDING",
      eventDate: { gte: new Date("2026-12-01T00:00:00.000Z"), lte: new Date("2026-12-31T23:59:59.999Z") },
    });
    expect(args.where.OR).toHaveLength(5);
  });

  it("ignores unknown statuses and malformed dates", async () => {
    await listBookings({ status: "DROP TABLE", from: "yesterday" });
    const where = prisma.booking.findMany.mock.calls[0][0].where;
    expect(where.status).toBeUndefined();
    expect(where.eventDate).toBeUndefined();
  });
});
