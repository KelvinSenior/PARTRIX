import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/app/generated/prisma";
import { iterateInBatches, toPaginated, type PageRequest, type Paginated } from "@/lib/pagination";
import { CLOSED_BOOKING_STATUSES, runSerializable } from "@/lib/transactions";
import { requirePermission } from "@/lib/permissions";
import { logActivity } from "@/services/audit";
import { getOrganizationSettings } from "@/services/settings";
import { createNotification } from "@/services/notification";
import { formatAmount } from "@/lib/branding";
import { expensePayloadSchema, paymentPayloadSchema } from "@/lib/financeValidation";
import { InvalidOperationError, NotFoundError } from "@/lib/domainErrors";
import type { PaymentPayload, PaymentDTO, ExpensePayload, ExpenseDTO, FinanceSummary } from "@/types/finance";

function decimalToNumber(value: any): number {
  if (value == null) return 0;
  if (typeof value === "number") return value;
  if (typeof value === "string") return Number(value);
  if (typeof value === "object" && "toNumber" in value) return Number(value.toNumber());
  return Number(value.toString());
}

function toCents(value: number | string | { toString: () => string }): number {
  const normalized = typeof value === "object" ? value.toString() : String(value);
  const match = normalized.match(/^(-?)(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) throw new InvalidOperationError("Monetary values must have at most two decimal places.");
  const cents = Number(match[2]) * 100 + Number((match[3] ?? "").padEnd(2, "0"));
  return match[1] ? -cents : cents;
}

function centsToDecimal(cents: number) {
  return (cents / 100).toFixed(2);
}

export async function recordPayment(payload: PaymentPayload, processedById?: string | null): Promise<PaymentDTO> {
  payload = paymentPayloadSchema.parse(payload);
  const user = await requirePermission(payload.type === "REFUND" ? "finance:refund" : "finance:record");
  const settings = await getOrganizationSettings();

  if (!settings.payment.acceptedMethods.includes(payload.method)) {
    throw new InvalidOperationError("This payment method is not enabled in workspace settings.");
  }

  if (settings.payment.requireTransactionReference && !payload.transactionReference?.trim()) {
    throw new InvalidOperationError("Transaction reference is required by workspace settings.");
  }

  const result = await runSerializable(async (tx) => {
    const now = new Date();
    const paymentType = payload.type ?? "RENTAL";
    const booking = payload.bookingId
      ? await tx.booking.findFirst({ where: { id: payload.bookingId, organizationId: user.organizationId! } })
      : null;
    if (payload.bookingId && !booking) {
      throw new NotFoundError("Booking not found.");
    }
    if (paymentType === "REFUND" && !booking) {
      throw new NotFoundError("Booking not found.");
    }

    const amountCents = toCents(payload.amount);
    if (booking) {
      const depositPaidCents = toCents(booking.depositPaid);
      const depositRefundedCents = toCents(booking.depositRefunded);
      if (paymentType === "REFUND" && amountCents > depositPaidCents - depositRefundedCents) {
        throw new InvalidOperationError("Refund exceeds the refundable deposit balance.");
      }
      if (paymentType !== "REFUND") {
        if (booking.status === "CANCELLED") {
          throw new InvalidOperationError("Payments cannot be recorded against a cancelled booking.");
        }
        const depositOutstandingCents = Math.max(0, toCents(booking.depositAmount) - depositPaidCents);
        const collectableCents = paymentType === "SECURITY_DEPOSIT"
          ? depositOutstandingCents
          : Math.max(0, toCents(booking.balanceDue));
        if (amountCents > collectableCents) {
          const label = paymentType === "SECURITY_DEPOSIT" ? "outstanding deposit" : "balance due";
          throw new InvalidOperationError(
            collectableCents === 0
              ? `This booking has no ${label} left to collect.`
              : `Amount exceeds the ${label} of ${formatAmount(collectableCents / 100, settings)}.`,
          );
        }
      }
    }

    const payment = await tx.payment.create({
      data: {
        organizationId: user.organizationId!,
        bookingId: payload.bookingId ?? null,
        amount: payload.amount.toString(),
        method: payload.method as any,
        type: paymentType as any,
        status: paymentType === "REFUND" ? "REFUNDED" : "COMPLETED",
        transactionReference: payload.transactionReference?.trim() || null,
        processedById: processedById ?? null,
        processedAt: now,
        notes: payload.notes ?? null,
      } as any,
      include: { booking: { include: { customer: true } } },
    });

    // If this payment is tied to a booking, update booking financial fields.
    if (payment.bookingId) {
      if (booking) {
        const totalAmountCents = toCents(booking.totalAmount);
        const depositAmountCents = toCents(booking.depositAmount);
        const existingDepositPaidCents = toCents(booking.depositPaid);
        const existingDepositRefundedCents = toCents(booking.depositRefunded);
        const existingBalanceDueCents = toCents(booking.balanceDue);
        const depositOutstandingBefore = Math.max(0, depositAmountCents - existingDepositPaidCents);
        const rentalOutstandingBefore = Math.max(0, existingBalanceDueCents - depositOutstandingBefore);
        const rentalPaidBefore = Math.max(0, totalAmountCents - rentalOutstandingBefore);

        if (payment.type === "SECURITY_DEPOSIT") {
          const depositAllocation = Math.min(amountCents, depositOutstandingBefore);
          const nextDepositPaidCents = existingDepositPaidCents + depositAllocation;
          const depositStatus = nextDepositPaidCents >= depositAmountCents ? "PAID" : "PENDING";
          const remainingBalanceCents = Math.max(0, rentalOutstandingBefore + depositAmountCents - nextDepositPaidCents);

          await tx.booking.update({
            where: { id: booking.id, organizationId: user.organizationId! },
            data: {
              depositPaid: centsToDecimal(nextDepositPaidCents),
              depositStatus,
              balanceDue: centsToDecimal(remainingBalanceCents),
            } as any,
          });
        } else if (payment.type === "REFUND") {
          const refundableCents = Math.max(0, existingDepositPaidCents - existingDepositRefundedCents);
          const nextDepositRefundedCents = existingDepositRefundedCents + Math.min(refundableCents, amountCents);
          const refundStatus = nextDepositRefundedCents >= depositAmountCents ? "APPROVED" : "PARTIAL";
          const remainingBalanceCents = rentalOutstandingBefore + depositOutstandingBefore;
          await tx.booking.update({
            where: { id: booking.id, organizationId: user.organizationId! },
            data: {
              depositRefunded: centsToDecimal(nextDepositRefundedCents),
              depositStatus: nextDepositRefundedCents >= depositAmountCents ? "REFUNDED" : "PARTIALLY_REFUNDED",
              refundStatus,
              balanceDue: centsToDecimal(remainingBalanceCents),
            } as any,
          });
        } else {
          const rentalAllocation = Math.min(amountCents, Math.max(0, totalAmountCents - rentalPaidBefore));
          const remaining = Math.max(0, amountCents - rentalAllocation);
          const depositAllocation = Math.min(remaining, depositOutstandingBefore);
          const nextDepositPaidCents = existingDepositPaidCents + depositAllocation;
          const nextRentalPaid = rentalPaidBefore + rentalAllocation;
          const nextDepositOutstanding = Math.max(0, depositAmountCents - nextDepositPaidCents);
          const nextRentalOutstanding = Math.max(0, totalAmountCents - nextRentalPaid);
          const nextBalanceDue = nextRentalOutstanding + nextDepositOutstanding;

          await tx.booking.update({
            where: { id: booking.id, organizationId: user.organizationId! },
            data: {
              depositPaid: centsToDecimal(nextDepositPaidCents),
              depositStatus: nextDepositOutstanding > 0 ? "PENDING" : "PAID",
              balanceDue: centsToDecimal(nextBalanceDue),
            } as any,
          });
        }
      }

      await logActivity({
        tx,
        organizationId: user.organizationId!,
        userId: processedById ?? null,
        bookingId: payment.bookingId,
        action: "Record payment",
        entity: "Payment",
        entityId: payment.id,
        details: {
          amount: decimalToNumber(payment.amount),
          type: payment.type,
          method: payment.method,
          bookingId: payment.bookingId,
        },
        level: "INFO",
      });

    }

    return {
      id: payment.id,
      bookingId: payment.bookingId ?? null,
      bookingNumber: (payment as any).booking?.bookingNumber ?? null,
      amount: decimalToNumber(payment.amount),
      type: payment.type as any,
      method: payment.method as any,
      status: payment.status,
      transactionReference: payment.transactionReference ?? null,
      processedById: payment.processedById ?? null,
      processedAt: payment.processedAt ? payment.processedAt.toISOString() : null,
      notes: payment.notes ?? null,
      createdAt: payment.createdAt.toISOString(),
    };
  });

  if (result.bookingId) {
    await createNotification({
      organizationId: user.organizationId!,
      userId: processedById ?? user.id,
      type: "PAYMENT",
      priority: result.type === "REFUND" ? "INFO" : "SUCCESS",
      title: result.type === "REFUND" ? "Refund recorded" : "Payment received",
      message: `${result.type.replace(/_/g, " ")} of ${formatAmount(result.amount, settings)} was recorded.`,
      href: `/bookings/${result.bookingId}`,
      entity: "Payment",
      entityId: result.id,
      metadata: { amount: result.amount, method: result.method, paymentType: result.type },
    });
  }

  return result;
}

const paymentInclude = {
  booking: { select: { bookingNumber: true, customer: { select: { firstName: true, lastName: true } } } },
} as const;

type PaymentRow = Prisma.PaymentGetPayload<{ include: typeof paymentInclude }>;

function serializePayment(p: PaymentRow): PaymentDTO {
  return {
    id: p.id,
    bookingId: p.bookingId ?? null,
    bookingNumber: p.booking?.bookingNumber ?? null,
    customerName: p.booking?.customer ? `${p.booking.customer.firstName} ${p.booking.customer.lastName}`.trim() : null,
    amount: decimalToNumber(p.amount),
    type: p.type as PaymentDTO["type"],
    method: p.method as PaymentDTO["method"],
    status: p.status,
    transactionReference: p.transactionReference ?? null,
    processedById: p.processedById ?? null,
    processedAt: p.processedAt ? p.processedAt.toISOString() : null,
    notes: p.notes ?? null,
    createdAt: p.createdAt.toISOString(),
  } as PaymentDTO;
}

function paymentWhere(organizationId: string, start?: Date, end?: Date, bookingId?: string): Prisma.PaymentWhereInput {
  return {
    organizationId,
    ...(bookingId ? { bookingId } : {}),
    ...(start || end ? { processedAt: { ...(start ? { gte: start } : {}), ...(end ? { lte: end } : {}) } } : {}),
  };
}

/** Every payment for one booking (or the latest 200 in a range when no booking is given). */
export async function listPayments(start?: Date, end?: Date, options: { bookingId?: string } = {}): Promise<PaymentDTO[]> {
  const user = await requirePermission("finance:read");
  const payments = await prisma.payment.findMany({
    where: paymentWhere(user.organizationId!, start, end, options.bookingId),
    orderBy: [{ processedAt: "desc" }, { createdAt: "desc" }],
    ...(options.bookingId ? {} : { take: 200 }),
    include: paymentInclude,
  });
  return payments.map(serializePayment);
}

export async function listPaymentsPage(start: Date | undefined, end: Date | undefined, request: PageRequest): Promise<Paginated<PaymentDTO>> {
  const user = await requirePermission("finance:read");
  const where = paymentWhere(user.organizationId!, start, end);
  const [rows, total] = await Promise.all([
    prisma.payment.findMany({
      where,
      orderBy: [{ processedAt: "desc" }, { createdAt: "desc" }],
      skip: request.skip,
      take: request.take,
      include: paymentInclude,
    }),
    prisma.payment.count({ where }),
  ]);
  return toPaginated(rows.map(serializePayment), total, request);
}

/** Streams every payment in the range in batches, for CSV export. */
/**
 * Checks access now, then returns a stream of payments in batches. The check must run
 * before the response starts streaming: request data (the session cookie) is only
 * readable while the request is being handled.
 */
export async function iteratePayments(start?: Date, end?: Date): Promise<AsyncGenerator<PaymentDTO>> {
  const user = await requirePermission("finance:read");
  const where = paymentWhere(user.organizationId!, start, end);
  return iterateInBatches(async (skip, take) => {
    const rows = await prisma.payment.findMany({
      where,
      orderBy: [{ processedAt: "desc" }, { id: "asc" }],
      skip,
      take,
      include: paymentInclude,
    });
    return rows.map(serializePayment);
  });
}

export async function recordExpense(payload: ExpensePayload, createdById?: string | null): Promise<ExpenseDTO> {
  payload = expensePayloadSchema.parse(payload);
  const user = await requirePermission("expenses:record");
  const expense = await prisma.$transaction(async (tx) => {
    if (payload.bookingId) {
      const booking = await tx.booking.findFirst({
        where: { id: payload.bookingId, organizationId: user.organizationId! },
        select: { id: true },
      });
      if (!booking) throw new NotFoundError("Booking not found.");
    }
    return tx.expense.create({
      data: {
        organizationId: user.organizationId!,
        category: payload.category as any,
        amount: payload.amount.toFixed(2),
        incurredAt: new Date(payload.incurredAt),
        vendor: payload.vendor ?? null,
        receiptUrl: payload.receiptUrl ?? null,
        bookingId: payload.bookingId ?? null,
        createdById: createdById ?? null,
        notes: payload.notes ?? null,
      } as any,
    });
  });

  await logActivity({
    organizationId: user.organizationId!,
    userId: createdById ?? null,
    bookingId: payload.bookingId ?? null,
    action: "Record expense",
    entity: "Expense",
    entityId: expense.id,
    details: {
      category: expense.category,
      amount: decimalToNumber(expense.amount),
      vendor: expense.vendor,
      bookingId: expense.bookingId,
    },
    level: "INFO",
  });

  return {
    id: expense.id,
    category: expense.category,
    amount: decimalToNumber(expense.amount),
    incurredAt: expense.incurredAt.toISOString(),
    vendor: expense.vendor ?? null,
    receiptUrl: expense.receiptUrl ?? null,
    bookingId: expense.bookingId ?? null,
    createdById: expense.createdById ?? null,
    notes: expense.notes ?? null,
    createdAt: expense.createdAt.toISOString(),
  };
}

function serializeExpense(e: Prisma.ExpenseGetPayload<object>): ExpenseDTO {
  return {
    id: e.id,
    category: e.category,
    amount: decimalToNumber(e.amount),
    incurredAt: e.incurredAt.toISOString(),
    vendor: e.vendor ?? null,
    receiptUrl: e.receiptUrl ?? null,
    bookingId: e.bookingId ?? null,
    createdById: e.createdById ?? null,
    notes: e.notes ?? null,
    createdAt: e.createdAt.toISOString(),
  } as ExpenseDTO;
}

function expenseWhere(organizationId: string, start?: Date, end?: Date): Prisma.ExpenseWhereInput {
  return {
    organizationId,
    ...(start || end ? { incurredAt: { ...(start ? { gte: start } : {}), ...(end ? { lte: end } : {}) } } : {}),
  };
}


export async function listExpensesPage(start: Date | undefined, end: Date | undefined, request: PageRequest): Promise<Paginated<ExpenseDTO>> {
  const user = await requirePermission("expenses:read");
  const where = expenseWhere(user.organizationId!, start, end);
  const [rows, total] = await Promise.all([
    prisma.expense.findMany({ where, orderBy: [{ incurredAt: "desc" }, { createdAt: "desc" }], skip: request.skip, take: request.take }),
    prisma.expense.count({ where }),
  ]);
  return toPaginated(rows.map(serializeExpense), total, request);
}

/** Streams every expense in the range in batches, for CSV export. */
/**
 * Checks access now, then returns a stream of expenses in batches. The check must run
 * before the response starts streaming: request data (the session cookie) is only
 * readable while the request is being handled.
 */
export async function iterateExpenses(start?: Date, end?: Date): Promise<AsyncGenerator<ExpenseDTO>> {
  const user = await requirePermission("expenses:read");
  const where = expenseWhere(user.organizationId!, start, end);
  return iterateInBatches(async (skip, take) => {
    const rows = await prisma.expense.findMany({ where, orderBy: [{ incurredAt: "desc" }, { id: "asc" }], skip, take });
    return rows.map(serializeExpense);
  });
}

type MonthlyTotalRow = { month: string; total: string | number | null };

/**
 * Revenue (completed rental payments), expenses, profit and collectable
 * balances for a period, computed in the database. Months are bucketed in the
 * workspace time zone.
 */
export async function getFinanceSummary(start?: Date, end?: Date): Promise<FinanceSummary> {
  const user = await requirePermission("finance:read");
  const settings = await getOrganizationSettings();
  const organizationId = user.organizationId!;
  const timeZone = settings.localization?.timeZone || "UTC";
  const from = start ?? new Date(0);
  const to = end ?? new Date();
  // Columns hold UTC wall-clock times; pass ISO strings and convert explicitly.
  const fromUtc = from.toISOString();
  const toUtc = to.toISOString();

  const paymentWhere = {
    organizationId,
    status: "COMPLETED" as const,
    type: "RENTAL" as const,
    processedAt: { gte: from, lte: to },
  };
  const expenseWhere = { organizationId, incurredAt: { gte: from, lte: to } };

  const [revenue, expenses, outstanding, monthlyRevenue, monthlyExpenses] = await Promise.all([
    prisma.payment.aggregate({ where: paymentWhere, _sum: { amount: true } }),
    prisma.expense.aggregate({ where: expenseWhere, _sum: { amount: true } }),
    prisma.booking.aggregate({
      where: { organizationId, status: { notIn: [...CLOSED_BOOKING_STATUSES] }, balanceDue: { gt: 0 } },
      _sum: { balanceDue: true },
    }),
    prisma.$queryRaw<MonthlyTotalRow[]>`
      SELECT to_char(date_trunc('month', ("processedAt" AT TIME ZONE 'UTC') AT TIME ZONE ${timeZone}), 'YYYY-MM') AS "month",
             SUM("amount")::text AS "total"
      FROM "Payment"
      WHERE "organizationId" = ${organizationId}::uuid
        AND "status" = 'COMPLETED' AND "type" = 'RENTAL'
        AND "processedAt" >= (${fromUtc}::timestamptz AT TIME ZONE 'UTC')
        AND "processedAt" <= (${toUtc}::timestamptz AT TIME ZONE 'UTC')
      GROUP BY 1`,
    prisma.$queryRaw<MonthlyTotalRow[]>`
      SELECT to_char(date_trunc('month', ("incurredAt" AT TIME ZONE 'UTC') AT TIME ZONE ${timeZone}), 'YYYY-MM') AS "month",
             SUM("amount")::text AS "total"
      FROM "Expense"
      WHERE "organizationId" = ${organizationId}::uuid
        AND "incurredAt" >= (${fromUtc}::timestamptz AT TIME ZONE 'UTC')
        AND "incurredAt" <= (${toUtc}::timestamptz AT TIME ZONE 'UTC')
      GROUP BY 1`,
  ]);

  const sumCents = (value: unknown) => (value == null ? 0 : toCents(value as { toString: () => string }));
  const revenueCents = sumCents(revenue._sum.amount);
  const expenseCents = sumCents(expenses._sum.amount);
  const outstandingCents = sumCents(outstanding._sum.balanceDue);

  const monthsMap = new Map<string, { revenueCents: number; expenseCents: number }>();
  const bucket = (month: string) => {
    const entry = monthsMap.get(month) ?? { revenueCents: 0, expenseCents: 0 };
    monthsMap.set(month, entry);
    return entry;
  };
  for (const row of monthlyRevenue) bucket(row.month).revenueCents += sumCents(row.total);
  for (const row of monthlyExpenses) bucket(row.month).expenseCents += sumCents(row.total);

  const monthly = [...monthsMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, totals]) => ({
      month,
      revenue: totals.revenueCents / 100,
      expenses: totals.expenseCents / 100,
      profit: (totals.revenueCents - totals.expenseCents) / 100,
    }));

  return {
    totals: {
      revenue: revenueCents / 100,
      expenses: expenseCents / 100,
      profit: (revenueCents - expenseCents) / 100,
      outstanding: outstandingCents / 100,
    },
    monthly,
  };
}

export async function getCustomerDebts(): Promise<Array<{ customerId: string; customerName: string; email: string | null; outstanding: number }>> {
  const user = await requirePermission("finance:read");
  const organizationId = user.organizationId!;
  const grouped = await prisma.booking.groupBy({
    by: ["customerId"],
    where: { organizationId, status: { notIn: [...CLOSED_BOOKING_STATUSES] }, balanceDue: { gt: 0 } },
    _sum: { balanceDue: true },
  });
  if (grouped.length === 0) return [];

  const customers = await prisma.customer.findMany({
    where: { organizationId, id: { in: grouped.map((row) => row.customerId) } },
    select: { id: true, firstName: true, lastName: true, email: true },
  });
  const byId = new Map(customers.map((customer) => [customer.id, customer]));

  return grouped
    .map((row) => {
      const customer = byId.get(row.customerId);
      return {
        customerId: row.customerId,
        customerName: customer ? `${customer.firstName} ${customer.lastName}`.trim() : "Unknown customer",
        email: customer?.email ?? null,
        outstanding: (row._sum.balanceDue == null ? 0 : toCents(row._sum.balanceDue)) / 100,
      };
    })
    .sort((a, b) => b.outstanding - a.outstanding);
}
