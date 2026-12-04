import { describe, expect, it } from "vitest";
import { formatDate } from "@/lib/branding";

const settings = (timeZone: string, dateFormat = "YYYY-MM-DD") => ({ localization: { timeZone, dateFormat } }) as never;

describe("formatDate", () => {
  it("never shifts calendar dates stored at UTC midnight", () => {
    expect(formatDate("2026-12-10T00:00:00.000Z", settings("America/New_York"))).toBe("2026-12-10");
    expect(formatDate("2026-12-10", settings("Pacific/Auckland"))).toBe("2026-12-10");
  });

  it("shows real timestamps in the workspace time zone", () => {
    expect(formatDate("2026-12-10T02:30:00.000Z", settings("America/New_York"))).toBe("2026-12-09");
    expect(formatDate("2026-12-10T23:30:00.000Z", settings("Asia/Tokyo"))).toBe("2026-12-11");
  });

  it("respects the date format and tolerates bad input", () => {
    expect(formatDate("2026-12-10", settings("UTC", "DD/MM/YYYY"))).toBe("10/12/2026");
    expect(formatDate("2026-12-10", settings("UTC", "MM/DD/YYYY"))).toBe("12/10/2026");
    expect(formatDate("not a date", settings("UTC"))).toBe("");
    expect(formatDate("2026-12-10T05:00:00.000Z", settings("Not/AZone"))).toBe("2026-12-10");
  });
});
