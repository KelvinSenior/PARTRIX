const FORMULA_TRIGGER = /^[=+\-@\t\r]/;

/**
 * Formats one CSV cell: quotes it, escapes quotes, flattens newlines and
 * neutralises spreadsheet formulas (CSV injection) by prefixing a quote.
 */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '""';
  let text = String(value).replace(/\r?\n/g, " ");
  if (typeof value !== "number" && FORMULA_TRIGGER.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

export function csvRow(values: unknown[]): string {
  return values.map(csvCell).join(",");
}

export function toCsv(header: string[], rows: unknown[][]): string {
  return [header.join(","), ...rows.map(csvRow)].join("\r\n");
}

export function csvHeaders(filename: string) {
  return {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${filename.replace(/[^\w.-]/g, "_")}"`,
    "Cache-Control": "no-store",
  };
}
