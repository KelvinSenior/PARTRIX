import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { hasPermission } from "@/lib/rolePolicy";
import { getOrganizationSettings } from "@/services/settings";
import { getFinanceSummary } from "@/services/finance";
import { getCalendarDateStart, getInventoryAvailability } from "@/services/inventoryAvailability";
import type { BookingStatus } from "@/types/booking";
import type { FinanceSummary } from "@/types/finance";

export type DashboardBooking = {
  id: string;
  bookingNumber: string;
  status: BookingStatus;
  eventDate: string;
  customer: { firstName: string; lastName: string };
};

export type DashboardStockAlert = {
  id: string;
  name: string;
  sku: string;
  periodAvailableQuantity: number;
  minimumThreshold: number;
};

export type DashboardData = {
  activeBookings: number;
  totalBookings: number;
  weekdayCounts: number[];
  recentBookings: DashboardBooking[];
  pendingDeliveries: number;
  stockAlerts: DashboardStockAlert[];
  stockAlertCount: number;
  financeSummary: FinanceSummary | null;
};

const emptyFinance: FinanceSummary = { totals: { revenue: 0, expenses: 0, profit: 0, outstanding: 0 }, monthly: [] };

/**
 * Everything the dashboard renders, using counts and narrow selects instead of
 * loading full booking, delivery and inventory lists.
 */
export async function getDashboardData(): Promise<DashboardData> {
  const user = await requirePermission("bookings:read");
  const organizationId = user.organizationId!;
  const settings = await getOrganizationSettings();
  const timeZone = settings.localization.timeZone || "UTC";
  const canReadFinance = hasPermission(user.role, "finance:read");
  const canReadDeliveries = hasPermission(user.role, "deliveries:read");
  const canReadInventory = hasPermission(user.role, "inventory:read");

  const [activeBookings, totalBookings, weekdayRows, recent, pendingDeliveries, stockItems, financeSummary] = await Promise.all([
    prisma.booking.count({ where: { organizationId, status: { in: ["PENDING", "CONFIRMED", "IN_PROGRESS"] } } }),
    prisma.booking.count({ where: { organizationId } }),
    prisma.$queryRaw<Array<{ dow: number; count: number }>>`
      SELECT EXTRACT(DOW FROM ("eventDate" AT TIME ZONE 'UTC') AT TIME ZONE ${timeZone})::int AS "dow",
             COUNT(*)::int AS "count"
      FROM "Booking"
      WHERE "organizationId" = ${organizationId}::uuid
      GROUP BY 1`,
    prisma.booking.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        bookingNumber: true,
        status: true,
        eventDate: true,
        customer: { select: { firstName: true, lastName: true } },
      },
    }),
    canReadDeliveries
      ? prisma.delivery.count({ where: { organizationId, status: { in: ["SCHEDULED", "IN_TRANSIT"] } } })
      : Promise.resolve(0),
    canReadInventory
      ? prisma.inventoryItem.findMany({
          where: { organizationId, status: { not: "RETIRED" } },
          select: {
            id: true,
            name: true,
            sku: true,
            status: true,
            totalQuantity: true,
            rentedQuantity: true,
            damagedQuantity: true,
            minimumThreshold: true,
          },
        })
      : Promise.resolve([]),
    canReadFinance ? getFinanceSummary() : Promise.resolve(null),
  ]);

  let stockAlerts: DashboardStockAlert[] = [];
  if (stockItems.length > 0) {
    const today = getCalendarDateStart(new Date(), timeZone);
    const availability = await getInventoryAvailability(
      organizationId,
      stockItems,
      { eventDate: today, returnDate: today },
      { timeZone },
    );
    stockAlerts = stockItems
      .map((item) => ({
        id: item.id,
        name: item.name,
        sku: item.sku,
        minimumThreshold: item.minimumThreshold,
        periodAvailableQuantity: availability.get(item.id)?.availableQuantity ?? 0,
      }))
      .filter((item) => item.periodAvailableQuantity <= item.minimumThreshold)
      .sort((a, b) => a.periodAvailableQuantity - b.periodAvailableQuantity);
  }

  const weekdayCounts = Array.from({ length: 7 }, () => 0);
  for (const row of weekdayRows) weekdayCounts[Number(row.dow)] = Number(row.count);

  return {
    activeBookings,
    totalBookings,
    weekdayCounts,
    recentBookings: recent.map((booking) => ({
      id: booking.id,
      bookingNumber: booking.bookingNumber,
      status: booking.status as BookingStatus,
      eventDate: booking.eventDate.toISOString(),
      customer: booking.customer,
    })),
    pendingDeliveries,
    stockAlerts: stockAlerts.slice(0, 6),
    stockAlertCount: stockAlerts.length,
    financeSummary: canReadFinance ? financeSummary ?? emptyFinance : null,
  };
}
