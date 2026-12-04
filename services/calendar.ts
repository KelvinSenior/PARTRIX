import { addMonths, endOfMonth, endOfWeek, format, startOfMonth, startOfWeek } from "date-fns";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { hasPermission } from "@/lib/rolePolicy";
import { getOrganizationSettings } from "@/services/settings";
import { getCalendarDateStart, getInventoryAvailability } from "@/services/inventoryAvailability";
import type { BookingStatus } from "@/types/booking";

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

export type CalendarBooking = {
  id: string;
  bookingNumber: string;
  status: BookingStatus;
  customerName: string;
  start: string; // YYYY-MM-DD
  end: string; // YYYY-MM-DD (return date, or the event date when there is none)
  itemCount: number;
};

export type CalendarDelivery = {
  id: string;
  bookingId: string;
  bookingNumber: string | null;
  customerName: string | null;
  status: string;
  day: string;
  time: string;
  address: string;
};

export type CalendarDay = {
  date: string;
  inMonth: boolean;
  isToday: boolean;
  starts: CalendarBooking[];
  returns: CalendarBooking[];
  onRent: CalendarBooking[];
  deliveries: CalendarDelivery[];
};

export type DayAvailability = {
  id: string;
  name: string;
  sku: string;
  available: number;
  committed: number;
  total: number;
  minimumThreshold: number;
};

export type CalendarMonth = {
  month: string;
  label: string;
  previousMonth: string;
  nextMonth: string;
  today: string;
  weeks: CalendarDay[][];
  selectedDay: CalendarDay | null;
  availability: DayAvailability[] | null;
};

/** Booking dates are stored as calendar dates (UTC midnight), so read them in UTC. */
function utcDay(date: Date) {
  return date.toISOString().slice(0, 10);
}

/** Parses a YYYY-MM-DD string to a Date at UTC midnight (date-fns works in local time, so build explicitly). */
function dayToUtcDate(day: string) {
  return new Date(`${day}T00:00:00.000Z`);
}

function zonedDay(date: Date, timeZone: string) {
  return utcDay(getCalendarDateStart(date, timeZone));
}

function zonedTime(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit" }).format(date);
}

/** Iterates whole days from start to end (inclusive), as YYYY-MM-DD strings. */
function eachDay(start: string, end: string) {
  const days: string[] = [];
  for (let time = dayToUtcDate(start).getTime(); time <= dayToUtcDate(end).getTime(); time += DAY_MS) {
    days.push(new Date(time).toISOString().slice(0, 10));
  }
  return days;
}

/**
 * Month view of bookings (start, on rent, return) and deliveries, plus
 * per-item availability for a selected day.
 */
export async function getCalendarMonth(options: { month?: string; day?: string } = {}): Promise<CalendarMonth> {
  const user = await requirePermission("bookings:read");
  const organizationId = user.organizationId!;
  const settings = await getOrganizationSettings();
  const timeZone = settings.localization.timeZone || "UTC";
  const today = zonedDay(new Date(), timeZone);

  const month = options.month && MONTH_PATTERN.test(options.month) ? options.month : today.slice(0, 7);
  // date-fns grid math in local time on a plain date, then format back to strings.
  const monthDate = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, 1);
  const gridStart = format(startOfWeek(startOfMonth(monthDate)), "yyyy-MM-dd");
  const gridEnd = format(endOfWeek(endOfMonth(monthDate)), "yyyy-MM-dd");
  const rangeStart = dayToUtcDate(gridStart);
  const rangeEndExclusive = new Date(dayToUtcDate(gridEnd).getTime() + DAY_MS);

  const canSeeDeliveries = hasPermission(user.role, "deliveries:read");
  const [bookingRows, deliveryRows] = await Promise.all([
    prisma.booking.findMany({
      where: {
        organizationId,
        status: { notIn: ["CANCELLED", "NO_SHOW"] },
        eventDate: { lt: rangeEndExclusive },
        OR: [{ returnDate: { gte: rangeStart } }, { returnDate: null, eventDate: { gte: rangeStart } }],
      },
      orderBy: { eventDate: "asc" },
      take: 1000,
      select: {
        id: true,
        bookingNumber: true,
        status: true,
        eventDate: true,
        returnDate: true,
        customer: { select: { firstName: true, lastName: true } },
        _count: { select: { bookingItems: true } },
      },
    }),
    canSeeDeliveries
      ? prisma.delivery.findMany({
          where: {
            organizationId,
            status: { not: "CANCELLED" },
            // Pad by a day each side so time zones cannot push a delivery out of the grid.
            scheduledAt: { gte: new Date(rangeStart.getTime() - DAY_MS), lt: new Date(rangeEndExclusive.getTime() + DAY_MS) },
          },
          orderBy: { scheduledAt: "asc" },
          take: 1000,
          select: {
            id: true,
            bookingId: true,
            status: true,
            scheduledAt: true,
            address: true,
            booking: { select: { bookingNumber: true } },
            customer: { select: { firstName: true, lastName: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  const bookings: CalendarBooking[] = bookingRows.map((row) => {
    const start = utcDay(row.eventDate);
    const end = row.returnDate && utcDay(row.returnDate) > start ? utcDay(row.returnDate) : start;
    return {
      id: row.id,
      bookingNumber: row.bookingNumber,
      status: row.status as BookingStatus,
      customerName: `${row.customer.firstName} ${row.customer.lastName}`.trim(),
      start,
      end,
      itemCount: row._count.bookingItems,
    };
  });

  const deliveries: CalendarDelivery[] = deliveryRows.map((row) => ({
    id: row.id,
    bookingId: row.bookingId,
    bookingNumber: row.booking?.bookingNumber ?? null,
    customerName: row.customer ? `${row.customer.firstName} ${row.customer.lastName}`.trim() : null,
    status: row.status,
    day: zonedDay(row.scheduledAt, timeZone),
    time: zonedTime(row.scheduledAt, timeZone),
    address: row.address,
  }));

  const days = new Map<string, CalendarDay>();
  for (const date of eachDay(gridStart, gridEnd)) {
    days.set(date, { date, inMonth: date.startsWith(month), isToday: date === today, starts: [], returns: [], onRent: [], deliveries: [] });
  }
  for (const booking of bookings) {
    for (const date of eachDay(booking.start < gridStart ? gridStart : booking.start, booking.end > gridEnd ? gridEnd : booking.end)) {
      const day = days.get(date);
      if (!day) continue;
      if (date === booking.start) day.starts.push(booking);
      else if (date === booking.end) day.returns.push(booking);
      else day.onRent.push(booking);
    }
  }
  for (const delivery of deliveries) days.get(delivery.day)?.deliveries.push(delivery);

  const allDays = [...days.values()];
  const weeks: CalendarDay[][] = [];
  for (let index = 0; index < allDays.length; index += 7) weeks.push(allDays.slice(index, index + 7));

  const selectedKey = options.day && DAY_PATTERN.test(options.day) ? options.day : null;
  let selectedDay = selectedKey ? days.get(selectedKey) ?? null : null;
  if (selectedKey && !selectedDay) {
    // A day outside the visible grid: build it from the same data so the panel still works.
    selectedDay = { date: selectedKey, inMonth: false, isToday: selectedKey === today, starts: [], returns: [], onRent: [], deliveries: [] };
  }

  let availability: DayAvailability[] | null = null;
  if (selectedDay && hasPermission(user.role, "inventory:read")) {
    const items = await prisma.inventoryItem.findMany({
      where: { organizationId, status: { not: "RETIRED" } },
      select: { id: true, name: true, sku: true, status: true, totalQuantity: true, rentedQuantity: true, damagedQuantity: true, minimumThreshold: true },
      orderBy: { name: "asc" },
    });
    const dayDate = dayToUtcDate(selectedDay.date);
    const result = await getInventoryAvailability(organizationId, items, { eventDate: dayDate, returnDate: dayDate }, { timeZone });
    availability = items
      .map((item) => ({
        id: item.id,
        name: item.name,
        sku: item.sku,
        total: item.totalQuantity,
        minimumThreshold: item.minimumThreshold,
        available: result.get(item.id)?.availableQuantity ?? 0,
        committed: result.get(item.id)?.committedQuantity ?? 0,
      }))
      .sort((a, b) => a.available - b.available || b.committed - a.committed);
  }

  return {
    month,
    label: format(monthDate, "MMMM yyyy"),
    previousMonth: format(addMonths(monthDate, -1), "yyyy-MM"),
    nextMonth: format(addMonths(monthDate, 1), "yyyy-MM"),
    today,
    weeks,
    selectedDay,
    availability,
  };
}
