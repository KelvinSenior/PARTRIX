import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { ConflictError, InvalidOperationError } from "@/lib/domainErrors";
import { billingConfig, formatCharge, proPeriodFor, quotePro, type BillingMonths } from "@/lib/billing";
import { initializeTransaction, verifyTransaction, type PaystackTransaction } from "@/lib/paystack";
import { logActivity } from "@/services/audit";
import { createNotification } from "@/services/notification";

export type PlanPaymentDTO = {
  id: string;
  months: number;
  priceUsd: number;
  chargeAmount: number;
  chargeCurrency: string;
  channel: string | null;
  paidAt: string | null;
  periodEnd: string | null;
};

/**
 * Starts a Pro checkout: records a pending payment and asks Paystack for a
 * payment page. Owners and admins only.
 */
export async function startProCheckout(months: BillingMonths, callbackUrl: string) {
  const user = await requirePermission("settings:manage");
  const config = billingConfig();
  if (!config.enabled) throw new ConflictError("Pro upgrades aren't open yet.");

  const organizationId = user.organizationId!;
  const organization = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { plan: true, planExpiresAt: true },
  });
  if (organization?.plan === "PRO" && !organization.planExpiresAt) {
    throw new ConflictError("Your Pro plan has no end date, so there's nothing to pay.");
  }

  const quote = quotePro(months, config);
  const reference = `ptx_${randomUUID().replace(/-/g, "")}`;
  const payment = await prisma.planPayment.create({
    data: {
      organizationId,
      initiatedById: user.id,
      reference,
      months,
      priceUsd: quote.priceUsd,
      chargeAmount: quote.chargeAmount,
      chargeCurrency: quote.chargeCurrency,
    },
    select: { id: true },
  });

  try {
    const checkout = await initializeTransaction({
      email: user.email,
      amount: quote.chargeAmount,
      currency: quote.chargeCurrency,
      reference,
      callbackUrl,
      metadata: { organizationId, planPaymentId: payment.id, months, product: "Partrix Pro" },
    });
    return { authorizationUrl: checkout.authorization_url, accessCode: checkout.access_code, reference };
  } catch (error) {
    await prisma.planPayment.update({ where: { id: payment.id }, data: { status: "FAILED" } });
    throw error;
  }
}

export type ConfirmResult = "activated" | "already-applied" | "not-paid" | "mismatch" | "unknown";

/**
 * Applies a Paystack transaction to the workspace exactly once. Called from the
 * webhook and from the checkout callback, possibly at the same moment: the
 * PENDING → SUCCESS update is conditional, so only one of them extends Pro.
 * The charged amount and currency must match what we asked for.
 */
export async function confirmPlanPayment(transaction: PaystackTransaction): Promise<ConfirmResult> {
  const payment = await prisma.planPayment.findUnique({ where: { reference: transaction.reference } });
  if (!payment) return "unknown";
  if (payment.status === "SUCCESS") return "already-applied";

  if (transaction.status !== "success") {
    if (transaction.status === "failed" || transaction.status === "reversed") {
      await prisma.planPayment.updateMany({ where: { id: payment.id, status: "PENDING" }, data: { status: "FAILED" } });
    }
    return "not-paid";
  }

  if (Number(transaction.amount) !== payment.chargeAmount || String(transaction.currency).toUpperCase() !== payment.chargeCurrency) {
    await logActivity({
      organizationId: payment.organizationId,
      action: "Pro payment amount mismatch",
      entity: "PlanPayment",
      entityId: payment.id,
      level: "ERROR",
      details: {
        reference: payment.reference,
        expected: formatCharge(payment.chargeAmount, payment.chargeCurrency),
        received: formatCharge(Number(transaction.amount), String(transaction.currency).toUpperCase()),
      },
    });
    return "mismatch";
  }

  const result = await prisma.$transaction(async (tx) => {
    const claimed = await tx.planPayment.updateMany({
      where: { id: payment.id, status: { not: "SUCCESS" } },
      data: { status: "SUCCESS" },
    });
    if (claimed.count === 0) return null;

    const organization = await tx.organization.findUniqueOrThrow({
      where: { id: payment.organizationId },
      select: { plan: true, planExpiresAt: true },
    });
    const period = proPeriodFor({ plan: organization.plan, expiresAt: organization.planExpiresAt }, payment.months);

    await tx.organization.update({
      where: { id: payment.organizationId },
      data: { plan: "PRO", planExpiresAt: period.end, planSource: "PAYSTACK" },
    });
    await tx.planPayment.update({
      where: { id: payment.id },
      data: {
        paystackId: String(transaction.id),
        channel: transaction.channel ?? null,
        paidAt: transaction.paid_at ? new Date(transaction.paid_at) : new Date(),
        periodStart: period.start,
        periodEnd: period.end,
      },
    });
    await logActivity({
      tx,
      organizationId: payment.organizationId,
      userId: payment.initiatedById,
      action: "Pro plan paid",
      entity: "PlanPayment",
      entityId: payment.id,
      details: {
        months: payment.months,
        amount: formatCharge(payment.chargeAmount, payment.chargeCurrency),
        channel: transaction.channel ?? null,
        activeUntil: period.end.toISOString(),
      },
    });
    return period;
  });

  if (!result) return "already-applied";

  if (payment.initiatedById) {
    await createNotification({
      organizationId: payment.organizationId,
      userId: payment.initiatedById,
      type: "ORGANIZATION",
      priority: "SUCCESS",
      entity: "PlanPayment",
      entityId: payment.id,
      title: "Partrix Pro is active",
      message: `Thanks for your payment. Pro is active until ${result.end.toISOString().slice(0, 10)}.`,
      href: "/settings#plan",
    }).catch(() => null);
  }
  return "activated";
}

/** Looks a payment up with Paystack (never trusting the browser) and applies it. */
export async function confirmPlanPaymentByReference(reference: string) {
  if (!/^ptx_[a-f0-9]{32}$/.test(reference)) throw new InvalidOperationError("Unknown payment reference.");
  return confirmPlanPayment(await verifyTransaction(reference));
}

/** Recent successful Pro payments for the signed-in workspace. */
export async function listPlanPayments(organizationId: string, take = 6): Promise<PlanPaymentDTO[]> {
  const rows = await prisma.planPayment.findMany({
    where: { organizationId, status: "SUCCESS" },
    orderBy: { paidAt: "desc" },
    take,
  });
  return rows.map((row) => ({
    id: row.id,
    months: row.months,
    priceUsd: Number(row.priceUsd),
    chargeAmount: row.chargeAmount,
    chargeCurrency: row.chargeCurrency,
    channel: row.channel,
    paidAt: row.paidAt?.toISOString() ?? null,
    periodEnd: row.periodEnd?.toISOString() ?? null,
  }));
}
