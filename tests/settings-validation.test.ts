import { describe, expect, it } from "vitest";
import { defaultSettings, settingsSchema } from "@/lib/settingsValidation";

function withCurrency(overrides: Record<string, unknown>) {
  const settings = JSON.parse(JSON.stringify(defaultSettings));
  settings.localization.currency = { ...settings.localization.currency, ...overrides };
  return settings;
}

describe("settings validation", () => {
  it("accepts a space as the thousands separator and keeps it", () => {
    const parsed = settingsSchema.safeParse(withCurrency({ thousandsSeparator: " ", decimalSeparator: "," }));
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.localization.currency.thousandsSeparator).toBe(" ");
  });

  it("still rejects an empty separator", () => {
    expect(settingsSchema.safeParse(withCurrency({ thousandsSeparator: "" })).success).toBe(false);
  });
});
