import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { prisma, tx, logActivity, createNotification } = vi.hoisted(() => {
  const tx = {
    planPayment: { updateMany: vi.fn(), update: vi.fn() },
    organization: { findUniqueOrThrow: vi.fn(), update: vi.fn() },
  };
  const prisma = {
    planPayment: { findUnique: vi.fn(), updateMany: vi.fn(), create: vi.fn(), update: vi.fn(), findMany: vi.fn() },
    organization: { findUnique: vi.fn() },
    $transaction: vi.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)),
  };
  return { prisma, tx, logActivity: vi.fn(), createNotification: vi.fn(async () => null) };
});

vi.mock("@/lib/prisma", () => ({ prisma }));
vi.mock("@/lib/permissions", () => ({ requirePermission: vi.fn() }));
vi.mock("@/services/audit", () => ({ logActivity }));
vi.mock("@/services/notification", () => ({ createNotification }));

import { addMonths, billingConfig, formatCharge, proPeriodFor, quotePro } from "@/lib/billing";
import { isValidWebhookSignature } from "@/lib/paystack";
import { confirmPlanPayment } from "@/services/billing";
import { daysUntilProEnds } from "@/components/plans/RenewProBanner";

describe("billing rules", () => {
  it("is off until Paystack can price a charge", () => {
    expect(billingConfig({}).enabled).toBe(false);
    expect(billingConfig({ PAYSTACK_SECRET_KEY: "sk_test_x" }).enabled).toBe(false); // GHS needs a rate
    expect(billingConfig({ PAYSTACK_SECRET_KEY: "sk_test_x", PAYSTACK_GHS_PER_USD: "15.5" })).toEqual({ enabled: true, currency: "GHS", ghsPerUsd: 15.5 });
    expect(billingConfig({ PAYSTACK_SECRET_KEY: "sk_test_x", PAYSTACK_CURRENCY: "USD" }).enabled).toBe(true);
  });

  it("prices months at the launch price, in whole cedis when charging GHS", () => {
    expect(quotePro(1, { currency: "USD", ghsPerUsd: null })).toEqual({ months: 1, priceUsd: 37, chargeAmount: 3700, chargeCurrency: "USD" });
    expect(quotePro(3, { currency: "GHS", ghsPerUsd: 15.5 })).toEqual({ months: 3, priceUsd: 111, chargeAmount: 172100, chargeCurrency: "GHS" });
    expect(() => quotePro(1, { currency: "GHS", ghsPerUsd: null })).toThrow();
    expect(formatCharge(172100, "GHS")).toBe("GH₵1,721");
    expect(formatCharge(3700, "USD")).toBe("$37");
  });

  it("adds calendar months and clamps to the end of shorter months", () => {
    expect(addMonths(new Date("2027-01-31T10:00:00Z"), 1).toISOString()).toBe("2027-02-28T10:00:00.000Z");
    expect(addMonths(new Date("2026-12-07T00:00:00Z"), 12).toISOString()).toBe("2027-12-07T00:00:00.000Z");
  });

  it("starts a new period now, or after Pro that is still running", () => {
    const now = new Date("2026-12-07T00:00:00Z");
    expect(proPeriodFor({ plan: "FREE", expiresAt: null }, 1, now)).toEqual({ start: now, end: new Date("2027-01-07T00:00:00Z") });
    const running = new Date("2026-12-20T00:00:00Z");
    expect(proPeriodFor({ plan: "PRO", expiresAt: running }, 1, now).end.toISOString()).toBe("2027-01-20T00:00:00.000Z");
    const ended = new Date("2026-11-01T00:00:00Z");
    expect(proPeriodFor({ plan: "PRO", expiresAt: ended }, 1, now).start).toEqual(now);
  });

  it("reminds only in the last 7 days of Pro", () => {
    const now = new Date("2026-12-07T00:00:00Z");
    expect(daysUntilProEnds("2026-12-10T00:00:00Z", now)).toBe(3);
    expect(daysUntilProEnds("2026-12-30T00:00:00Z", now)).toBeNull();
    expect(daysUntilProEnds("2026-12-01T00:00:00Z", now)).toBeNull();
    expect(daysUntilProEnds(null, now)).toBeNull();
  });
});

describe("Paystack webhook signature", () => {
  const body = JSON.stringify({ event: "charge.success", data: { reference: "ptx_1" } });
  const sign = (text: string, key: string) => createHmac("sha512", key).update(text).digest("hex");

  it("accepts the HMAC-SHA512 of the raw body", () => {
    expect(isValidWebhookSignature(body, sign(body, "sk_test_secret"), "sk_test_secret")).toBe(true);
  });

  it("rejects missing, wrong or tampered signatures", () => {
    expect(isValidWebhookSignature(body, null, "sk_test_secret")).toBe(false);
    expect(isValidWebhookSignature(body, sign(body, "other"), "sk_test_secret")).toBe(false);
    expect(isValidWebhookSignature(body + " ", sign(body, "sk_test_secret"), "sk_test_secret")).toBe(false);
    expect(isValidWebhookSignature(body, "not-hex", "sk_test_secret")).toBe(false);
    expect(isValidWebhookSignature(body, sign(body, "sk_test_secret"), undefined)).toBe(false);
  });
});

describe("confirmPlanPayment", () => {
  const pending = {
    id: "pay-1",
    organizationId: "org-1",
    initiatedById: "user-1",
    reference: "ptx_abc",
    status: "PENDING",
    months: 3,
    chargeAmount: 172100,
    chargeCurrency: "GHS",
  };
  const paid = { id: 991, reference: "ptx_abc", status: "success", amount: 172100, currency: "GHS", channel: "mobile_money", paid_at: "2026-12-07T10:00:00Z" };

  beforeEach(() => {
    vi.clearAllMocks();
    prisma.planPayment.findUnique.mockResolvedValue(pending);
    tx.planPayment.updateMany.mockResolvedValue({ count: 1 });
    tx.organization.findUniqueOrThrow.mockResolvedValue({ plan: "FREE", planExpiresAt: null });
  });

  it("activates Pro for the months paid and records the period", async () => {
    await expect(confirmPlanPayment(paid)).resolves.toBe("activated");
    const update = tx.organization.update.mock.calls[0][0];
    expect(update.where).toEqual({ id: "org-1" });
    expect(update.data.plan).toBe("PRO");
    expect(update.data.planSource).toBe("PAYSTACK");
    expect(tx.planPayment.update.mock.calls[0][0].data).toMatchObject({ paystackId: "991", channel: "mobile_money" });
    expect(createNotification).toHaveBeenCalledWith(expect.objectContaining({ userId: "user-1", href: "/settings#plan" }));
  });

  it("applies a payment only once (webhook and callback racing)", async () => {
    tx.planPayment.updateMany.mockResolvedValue({ count: 0 });
    await expect(confirmPlanPayment(paid)).resolves.toBe("already-applied");
    expect(tx.organization.update).not.toHaveBeenCalled();

    prisma.planPayment.findUnique.mockResolvedValue({ ...pending, status: "SUCCESS" });
    await expect(confirmPlanPayment(paid)).resolves.toBe("already-applied");
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it("refuses a charge whose amount or currency doesn't match", async () => {
    await expect(confirmPlanPayment({ ...paid, amount: 100 })).resolves.toBe("mismatch");
    await expect(confirmPlanPayment({ ...paid, currency: "USD" })).resolves.toBe("mismatch");
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(logActivity).toHaveBeenCalledWith(expect.objectContaining({ level: "ERROR" }));
  });

  it("does nothing for unpaid or unknown transactions", async () => {
    await expect(confirmPlanPayment({ ...paid, status: "abandoned" })).resolves.toBe("not-paid");
    await expect(confirmPlanPayment({ ...paid, status: "failed" })).resolves.toBe("not-paid");
    expect(prisma.planPayment.updateMany).toHaveBeenCalledWith({ where: { id: "pay-1", status: "PENDING" }, data: { status: "FAILED" } });
    prisma.planPayment.findUnique.mockResolvedValue(null);
    await expect(confirmPlanPayment(paid)).resolves.toBe("unknown");
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
