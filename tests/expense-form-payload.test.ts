import { describe, expect, it } from "vitest";
import { expensePayloadSchema } from "@/lib/financeValidation";

describe("expense form payload", () => {
  it("matches what the finance page form sends (category from the list, date as a timestamp)", () => {
    const day = "2026-12-04";
    const result = expensePayloadSchema.safeParse({
      amount: 125.5,
      category: "MAINTENANCE",
      vendor: "",
      incurredAt: new Date(`${day}T00:00:00.000Z`).toISOString(),
      notes: "",
    });
    expect(result.success).toBe(true);
  });

  it("rejects the values the old form sent", () => {
    expect(expensePayloadSchema.safeParse({ amount: 10, category: "GENERAL", incurredAt: new Date().toISOString() }).success).toBe(false);
    expect(expensePayloadSchema.safeParse({ amount: 10, category: "OTHER", incurredAt: "2026-12-04" }).success).toBe(false);
  });
});
