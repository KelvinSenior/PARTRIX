import { prisma } from "@/lib/prisma";
import { BOOKING_ITEM_ORDER } from "@/services/booking";
import { ConflictError, InvalidOperationError, NotFoundError } from "@/lib/domainErrors";
import { requirePermission } from "@/lib/permissions";
import { hasPermission } from "@/lib/rolePolicy";
import type { CustomerPayload, CustomerDTO, CustomerDetailDTO, CustomerSearchParams } from "@/types/customer";

function decimalToNumber(value: any): number {
  if (value == null) return 0;
  if (typeof value === "number") return value;
  if (typeof value === "string") return Number(value);
  if (typeof value === "object" && "toNumber" in value) return Number(value.toNumber());
  return Number(value.toString());
}

function decimalToCents(value: unknown): number {
  if (value == null) return 0;
  const normalized = typeof value === "object" && "toString" in value
    ? value.toString()
    : String(value);
  const match = normalized.match(/^(-?)(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) throw new InvalidOperationError("Monetary values must have at most two decimal places.");
  const cents = Number(match[2]) * 100 + Number((match[3] ?? "").padEnd(2, "0"));
  return match[1] ? -cents : cents;
}

function serializeCustomer(customer: any): CustomerDTO {
  return {
    id: customer.id,
    firstName: customer.firstName,
    lastName: customer.lastName,
    email: customer.email ?? null,
    phone: customer.phone ?? null,
    company: customer.company ?? null,
    address: customer.address ?? null,
    notes: customer.notes ?? null,
    createdAt: customer.createdAt.toISOString(),
    updatedAt: customer.updatedAt.toISOString(),
  };
}

export async function createCustomer(payload: CustomerPayload): Promise<CustomerDTO> {
  const user = await requirePermission("customers:write");

  const normalizedPayload = {
    firstName: payload.firstName.trim(),
    lastName: payload.lastName?.trim() || null,
    email: payload.email?.trim() || null,
    phone: payload.phone?.trim() || null,
    company: payload.company?.trim() || null,
    address: payload.address?.trim() || null,
    notes: payload.notes?.trim() || null,
  };

  const customer = await prisma.customer.create({
    data: {
      organizationId: user.organizationId!,
      firstName: normalizedPayload.firstName,
      lastName: normalizedPayload.lastName ?? "",
      email: normalizedPayload.email,
      phone: normalizedPayload.phone,
      company: normalizedPayload.company,
      address: normalizedPayload.address,
      notes: normalizedPayload.notes,
    },
  });

  return serializeCustomer(customer);
}

export async function getCustomer(id: string): Promise<CustomerDTO | null> {
  const user = await requirePermission("customers:read");
  const customer = await prisma.customer.findFirst({ where: { id, organizationId: user.organizationId! } });
  return customer ? serializeCustomer(customer) : null;
}

export async function updateCustomer(id: string, payload: CustomerPayload): Promise<CustomerDTO> {
  const user = await requirePermission("customers:write");
  const existing = await prisma.customer.findFirst({ where: { id, organizationId: user.organizationId! } });
  if (!existing) {
    throw new NotFoundError("Customer not found.");
  }

  const normalizedPayload = {
    firstName: payload.firstName.trim(),
    lastName: payload.lastName?.trim() || null,
    email: payload.email?.trim() || null,
    phone: payload.phone?.trim() || null,
    company: payload.company?.trim() || null,
    address: payload.address?.trim() || null,
    notes: payload.notes?.trim() || null,
  };

  const customer = await prisma.customer.update({
    where: { id, organizationId: user.organizationId! },
    data: {
      firstName: normalizedPayload.firstName,
      lastName: normalizedPayload.lastName ?? undefined,
      email: normalizedPayload.email,
      phone: normalizedPayload.phone,
      company: normalizedPayload.company,
      address: normalizedPayload.address,
      notes: normalizedPayload.notes,
    },
  });

  return serializeCustomer(customer);
}

export async function deleteCustomer(id: string): Promise<boolean> {
  const user = await requirePermission("customers:delete");
  const existing = await prisma.customer.findFirst({
    where: { id, organizationId: user.organizationId! },
    select: { id: true },
  });
  if (!existing) {
    return false;
  }

  if (await prisma.booking.count({ where: { customerId: id, organizationId: user.organizationId! } })) {
    throw new ConflictError("Customers with booking history cannot be deleted.");
  }

  await prisma.customer.deleteMany({ where: { id, organizationId: user.organizationId! } });
  return true;
}

export async function listCustomers(params: CustomerSearchParams = {}): Promise<{ customers: CustomerDTO[]; total: number }> {
  const user = await requirePermission("customers:read");
  const { query, sortBy = "createdAt", order = "desc", limit = 20, offset = 0 } = params;

  const where: any = { organizationId: user.organizationId! };
  if (query) {
    where.OR = [
      { firstName: { contains: query, mode: "insensitive" } },
      { lastName: { contains: query, mode: "insensitive" } },
      { email: { contains: query, mode: "insensitive" } },
      { company: { contains: query, mode: "insensitive" } },
    ];
  }

  const customers = await prisma.customer.findMany({
    where,
    orderBy: { [sortBy]: order },
    take: limit,
    skip: offset,
  });

  const total = await prisma.customer.count({ where });

  return {
    customers: customers.map(serializeCustomer),
    total,
  };
}

export async function getCustomerDetail(id: string): Promise<CustomerDetailDTO | null> {
  const user = await requirePermission("customers:read");
  const canReadFinance = hasPermission(user.role, "finance:read");
  const customer = await prisma.customer.findFirst({
    where: { id, organizationId: user.organizationId! },
    include: {
      bookings: {
        include: {
          bookingItems: true,
        },
      },
    },
  });

  if (!customer) return null;

  const bookingCount = customer.bookings.length;
  const lastBookingDate = customer.bookings.length > 0 ? customer.bookings[0].eventDate.toISOString() : null;

  return {
    ...serializeCustomer(customer),
    bookingCount,
    ...(canReadFinance ? {
      totalSpent: customer.bookings.reduce((sum, booking) => sum + decimalToCents(booking.totalAmount), 0) / 100,
      outstandingBalance: customer.bookings.reduce((sum, booking) => sum + decimalToCents(booking.balanceDue), 0) / 100,
    } : {}),
    lastBookingDate,
  };
}

export interface CustomerBookingSummary {
  id: string;
  bookingNumber: string;
  eventDate: string;
  status: string;
  totalAmount?: number;
  balanceDue?: number;
  itemCount: number;
}

export async function getCustomerBookings(id: string): Promise<CustomerBookingSummary[]> {
  const user = await requirePermission("customers:read");
  const canReadFinance = hasPermission(user.role, "finance:read");
  const bookings = await prisma.booking.findMany({
    where: { customerId: id, organizationId: user.organizationId! },
    include: {
      bookingItems: {
        include: { inventoryItem: true },
        orderBy: BOOKING_ITEM_ORDER,
      },
    },
    orderBy: { eventDate: "desc" },
  });

  return bookings.map((b) => ({
    id: b.id,
    bookingNumber: b.bookingNumber,
    eventDate: b.eventDate.toISOString(),
    status: b.status,
    ...(canReadFinance ? {
      totalAmount: decimalToNumber(b.totalAmount),
      balanceDue: decimalToNumber(b.balanceDue),
    } : {}),
    itemCount: b.bookingItems.length,
  }));
}

export async function getCustomerAnalytics(id: string) {
  const user = await requirePermission("finance:read");
  const bookings = await prisma.booking.findMany({
    where: { customerId: id, organizationId: user.organizationId! },
    include: { payments: true },
  });

  const totalBookings = bookings.length;
  const totalRevenue = bookings.reduce((sum, booking) => sum + decimalToCents(booking.totalAmount), 0) / 100;
  const totalPaid = bookings.reduce((sum, booking) => sum + booking.payments.reduce(
    (paymentSum, payment) => paymentSum + (payment.type === "REFUND" ? -1 : 1) * decimalToCents(payment.amount),
    0,
  ), 0) / 100;
  const totalOutstanding = bookings
    .filter((booking) => booking.status !== "CANCELLED" && booking.status !== "NO_SHOW")
    .reduce((sum, booking) => sum + decimalToCents(booking.balanceDue), 0) / 100;
  const avgOrderValue = totalBookings > 0 ? totalRevenue / totalBookings : 0;

  // Bookings by status
  const statusCounts: Record<string, number> = {};
  for (const b of bookings) {
    statusCounts[b.status] = (statusCounts[b.status] ?? 0) + 1;
  }

  return {
    totalBookings,
    totalRevenue,
    totalPaid,
    totalOutstanding,
    avgOrderValue,
    statusCounts,
  };
}
