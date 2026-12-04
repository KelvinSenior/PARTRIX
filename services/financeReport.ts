import { formatAmount, formatDate } from "@/lib/branding";
import { buildPdf, hexToRgb, line, margin, pageHeight, pageWidth, rect, text } from "@/lib/pdf";
import type { FinanceSummary } from "@/types/finance";
import type { SettingsDTO } from "@/types/settings";

const ink = "0.07 0.09 0.13";
const muted = "0.35 0.39 0.45";
const rule = "0.86 0.88 0.92";

function monthLabel(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  if (!year || !monthNumber) return month;
  return new Date(Date.UTC(year, monthNumber - 1, 1)).toLocaleString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
}

/** Renders a finance summary as a PDF report (no external renderer needed). */
export function buildFinanceReportPdf(options: {
  summary: FinanceSummary;
  settings: SettingsDTO;
  start?: Date;
  end?: Date;
  generatedAt?: Date;
}) {
  const { summary, settings } = options;
  const brand = hexToRgb(settings.appearance.brandColor);
  const brandColor = `${brand.r.toFixed(3)} ${brand.g.toFixed(3)} ${brand.b.toFixed(3)}`;
  const money = (value: number) => (value < 0 ? `-${formatAmount(Math.abs(value), settings)}` : formatAmount(value, settings));
  const period = `${options.start ? formatDate(options.start, settings) : "All time"} - ${options.end ? formatDate(options.end, settings) : "Today"}`;
  const pages: string[] = [];

  let content = "";
  let y = pageHeight - 58;
  content += text(margin, y, settings.business.name, 18, "F2", ink);
  content += rect(margin, y - 12, 58, 3, brandColor);
  content += text(pageWidth - 190, y + 2, "FINANCE REPORT", 16, "F2", ink);
  content += text(margin, y - 32, `Period: ${period}`, 9, "F1", muted);
  content += text(margin, y - 46, `Generated: ${formatDate(options.generatedAt ?? new Date(), settings)}`, 9, "F1", muted);
  content += line(margin, y - 62, pageWidth - margin, y - 62, rule, 0.8);

  y -= 100;
  const cards: Array<[string, number]> = [
    ["Revenue", summary.totals.revenue],
    ["Expenses", summary.totals.expenses],
    ["Profit", summary.totals.profit],
    ["Outstanding", summary.totals.outstanding],
  ];
  const cardWidth = (pageWidth - margin * 2 - 30) / 4;
  cards.forEach(([label, value], index) => {
    const x = margin + index * (cardWidth + 10);
    content += rect(x, y - 30, cardWidth, 56, "0.965 0.973 0.984");
    content += text(x + 10, y + 8, label, 8, "F2", muted);
    content += text(x + 10, y - 14, money(value), 11, "F2", label === "Profit" && value < 0 ? "0.75 0.11 0.11" : ink);
  });

  y -= 76;
  content += text(margin, y, "Monthly breakdown", 11, "F2", ink);
  y -= 22;
  const header = () => {
    content += rect(margin, y - 6, pageWidth - margin * 2, 24, "0.94 0.96 0.98");
    content += text(margin + 12, y + 2, "Month", 8, "F2", ink);
    content += text(250, y + 2, "Revenue", 8, "F2", ink);
    content += text(360, y + 2, "Expenses", 8, "F2", ink);
    content += text(470, y + 2, "Profit", 8, "F2", ink);
    y -= 26;
  };
  header();

  if (summary.monthly.length === 0) {
    content += text(margin + 12, y, "No payments or expenses were recorded in this period.", 9, "F1", muted);
  }

  summary.monthly.forEach((row, index) => {
    if (y < 80) {
      pages.push(content);
      content = "";
      y = pageHeight - 70;
      header();
    }
    if (index % 2 === 0) content += rect(margin, y - 7, pageWidth - margin * 2, 22, "0.985 0.988 0.992");
    content += text(margin + 12, y, monthLabel(row.month), 9, "F1", ink);
    content += text(250, y, money(row.revenue), 9, "F1", ink);
    content += text(360, y, money(row.expenses), 9, "F1", ink);
    content += text(470, y, money(row.profit), 9, "F2", row.profit < 0 ? "0.75 0.11 0.11" : ink);
    y -= 22;
  });

  pages.push(content);
  return buildPdf(
    pages.map((page, index) =>
      page +
      line(margin, 42, pageWidth - margin, 42, "0.88 0.91 0.95", 0.5) +
      text(margin, 25, "Revenue counts completed rental payments. Deposits and refunds are excluded.", 7.5, "F1", muted) +
      text(pageWidth - 100, 25, `Page ${index + 1} of ${pages.length}`, 8, "F1", muted),
    ),
    null,
  );
}
