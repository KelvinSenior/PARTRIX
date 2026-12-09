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
    "Cache-Control": "no-store, no-cache, max-age=0, must-revalidate",
    Pragma: "no-cache",
    Expires: "0",
  };
}

/** Streams a CSV document row by row, so large exports never sit in memory at once. */
export function csvStream(header: string[], rows: AsyncIterable<unknown[]>): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const iterator = rows[Symbol.asyncIterator]();
  let headerSent = false;

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (!headerSent) {
        headerSent = true;
        // UTF-8 BOM so Excel opens non-ASCII names correctly.
        controller.enqueue(encoder.encode(`\uFEFF${header.join(",")}`));
        return;
      }
      try {
        const chunk: string[] = [];
        for (let index = 0; index < 500; index += 1) {
          const next = await iterator.next();
          if (next.done) {
            if (chunk.length) controller.enqueue(encoder.encode(chunk.join("")));
            controller.close();
            return;
          }
          chunk.push(`\r\n${csvRow(next.value)}`);
        }
        controller.enqueue(encoder.encode(chunk.join("")));
      } catch (error) {
        console.error("[csv] Export failed while streaming", error);
        controller.error(error);
      }
    },
    async cancel() {
      await iterator.return?.();
    },
  });
}
