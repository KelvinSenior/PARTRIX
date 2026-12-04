import { describe, expect, it } from "vitest";
import { defaultSettings } from "@/lib/settingsValidation";
import { buildFinanceReportPdf } from "@/services/financeReport";
import { escapeHtml, escapeHtmlMultiline } from "@/lib/html";
import type { SettingsDTO } from "@/types/settings";

describe("finance report pdf", () => {
  it("renders a real PDF with totals and monthly rows", () => {
    const pdf = buildFinanceReportPdf({
      settings: defaultSettings as SettingsDTO,
      summary: {
        totals: { revenue: 1200, expenses: 300, profit: 900, outstanding: 50 },
        monthly: [{ month: "2026-11", revenue: 1200, expenses: 300, profit: 900 }],
      },
    });
    const body = pdf.toString("latin1");
    expect(body.startsWith("%PDF-1.4")).toBe(true);
    expect(body).toContain("FINANCE REPORT");
    expect(body).toContain("Nov 2026");
    expect(body.trimEnd().endsWith("%%EOF")).toBe(true);
  });
});

describe("html escaping", () => {
  it("escapes markup in user-provided text", () => {
    expect(escapeHtml(`<a href="x">Hi & 'bye'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;Hi &amp; &#39;bye&#39;&lt;/a&gt;");
    expect(escapeHtmlMultiline("a\n<b>")).toBe("a<br>&lt;b&gt;");
  });
});
