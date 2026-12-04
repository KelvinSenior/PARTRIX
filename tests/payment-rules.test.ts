import { beforeEach, describe, expect, it, vi } from "vitest";

const { prisma, tx, requirePermission, getOrganizationSettings } = vi.hoisted(() => {
  const tx = {
    booking: { findFirst: vi.fn(), update: vi.fn() },
    bookingItem: { findMany: vi.fn(), update: vi.fn() },
    inventoryItem: { findMany: vi.fn(), update: vi.fn() },
    payment: { create: vi.fn(), count: vi.fn() },
    delivery: { updateMany: vi.fn() },
  };
  const prisma = {
    $transaction: vi.fn(),
    booking: { findMany: vi.fn(), groupBy: vi.fn() },
    customer: { findMany: vi.fn() },
    payment: { findMany: vi.fn() },
    expense: { findMany: vi.fn() },
  };
  return { prisma, tx, requirePermission: vi.fn(), getOrganizationSettings: vi.fn() };
});

vi.mock("@/lib/prisma", () => ({ prisma }));
vi.mock("@/lib/permissions", () => ({ requirePermission }));
vi.mock("@/services/settings", () => ({ getOrganizationSettings }));
vi.mock("@/services/audit", () => ({ logActivity: vi.fn() }));
vi.mock("@/services/notification", () => ({ createNotification: vi.fn() }));

import { getCustomerDebts, recordPayment } from "@/services/finance";
import { updateBookingStatus } from "@/services/booking";

const decimal = (value: number) => ({ toNumber: () => value, toString: () => value.toFixed(2) });
const BOOKING_ID = "b09a7cd3-6d18-4c8e-8656-000000000001";

function bookingFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: "booking-a",
    status: "PENDING",
    totalAmount: decimal(100),
    depositAmount: decimal(20),
    depositPaid: decimal(0),
    depositRefunded: decimal(0),
    balanceDue: decimal(120),
    ...overrides,
  };
}

describe("payment rules", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requirePermission.mockResolvedValue({ id: "user-a", role: "ADMIN", organizationId: "org-a" });
    getOrganizationSettings.mockResolvedValue({
      payment: { acceptedMethods: ["CASH"], requireTransactionReference: false },
      localization: {
        timeZone: "UTC",
        currency: { symbol: "$", symbolPosition: "before", decimalPlaces: 2, decimalSeparator: ".", thousandsSeparator: "," },
      },
    });
    tx.booking.update.mockResolvedValue({});
    tx.payment.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: "payment-a",
      bookingId: data.bookingId,
      amount: decimal(Number(data.amount)),
      type: data.type,
      method: data.method,
      status: data.status,
      transactionReference: null,
      processedById: "user-a",
      processedAt: new Date("2026-09-29T00:00:00.000Z"),
      notes: null,
      createdAt: new Date("2026-09-29T00:00:00.000Z"),
      booking: { bookingNumber: "BKG-1" },
    }));
    prisma.$transaction.mockImplementation((operation: (client: typeof tx) => unknown) => operation(tx));
  });

  it("rejects a rental payment larger than the balance due", async () => {
    tx.booking.findFirst.mockResolvedValue(bookingFixture());
    await expect(recordPayment({ bookingId: BOOKING_ID, amount: 120.01, method: "CASH" }, "user-a"))
      .rejects.toThrow("Amount exceeds the balance due of $120.00.");
    expect(tx.payment.create).not.toHaveBeenCalled();
  });

  it("accepts a rental payment equal to the full balance due", async () => {
    tx.booking.findFirst.mockResolvedValue(bookingFixture());
    await recordPayment({ bookingId: BOOKING_ID, amount: 120, method: "CASH" }, "user-a");
    expect(tx.booking.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ balanceDue: "0.00", depositPaid: "20.00", depositStatus: "PAID" }),
    }));
  });

  it("rejects a deposit payment larger than the outstanding deposit", async () => {
    tx.booking.findFirst.mockResolvedValue(bookingFixture({ depositPaid: decimal(15) }));
    await expect(recordPayment({ bookingId: BOOKING_ID, amount: 6, method: "CASH", type: "SECURITY_DEPOSIT" }, "user-a"))
      .rejects.toThrow("Amount exceeds the outstanding deposit of $5.00.");
  });

  it("rejects payments against cancelled bookings", async () => {
    tx.booking.findFirst.mockResolvedValue(bookingFixture({ status: "CANCELLED" }));
    await expect(recordPayment({ bookingId: BOOKING_ID, amount: 10, method: "CASH" }, "user-a"))
      .rejects.toThrow("cancelled booking");
  });

  it("still allows deposit refunds on cancelled bookings", async () => {
    tx.booking.findFirst.mockResolvedValue(bookingFixture({ status: "CANCELLED", depositPaid: decimal(20) }));
    await recordPayment({ bookingId: BOOKING_ID, amount: 20, method: "CASH", type: "REFUND" }, "user-a");
    expect(tx.payment.create).toHaveBeenCalled();
  });

  it("records payments inside a Serializable transaction", async () => {
    tx.booking.findFirst.mockResolvedValue(bookingFixture());
    await recordPayment({ bookingId: BOOKING_ID, amount: 10, method: "CASH" }, "user-a");
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), expect.objectContaining({ isolationLevel: "Serializable" }));
  });

  it("excludes cancelled and no-show bookings from customer debts", async () => {
    prisma.booking.groupBy.mockResolvedValue([]);
    await getCustomerDebts();
    expect(prisma.booking.groupBy).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ status: { notIn: ["CANCELLED", "NO_SHOW"] } }),
    }));
  });
});

describe("booking confirmation rules", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requirePermission.mockResolvedValue({ id: "user-a", role: "ADMIN", organizationId: "org-a" });
    getOrganizationSettings.mockResolvedValue({ localization: { timeZone: "UTC" } });
    prisma.$transaction.mockImplementation((operation: (client: typeof tx) => unknown) => operation(tx));
    tx.booking.findFirst.mockResolvedValue({
      id: "booking-a",
      status: "PENDING",
      eventDate: new Date("2026-10-01T00:00:00.000Z"),
      deliveryDate: null,
      returnDate: null,
      bookingItems: [],
      delivery: null,
    });
  });

  it("refuses to confirm a booking with no completed payment", async () => {
    tx.payment.count.mockResolvedValue(0);
    await expect(updateBookingStatus("booking-a", "CONFIRMED")).rejects.toThrow("Record a payment before confirming");
    expect(tx.booking.update).not.toHaveBeenCalled();
  });
});
