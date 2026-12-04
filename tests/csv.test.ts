import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "@/lib/csv";

describe("csv export", () => {
  it("neutralises spreadsheet formulas", () => {
    expect(csvCell("=HYPERLINK(\"http://x\")")).toBe(`"'=HYPERLINK(""http://x"")"`);
    expect(csvCell("+1")).toBe(`"'+1"`);
    expect(csvCell("@SUM(A1)")).toBe(`"'@SUM(A1)"`);
    expect(csvCell("-2+3")).toBe(`"'-2+3"`);
  });

  it("keeps negative numbers numeric", () => {
    expect(csvCell(-25.5)).toBe('"-25.5"');
  });

  it("flattens newlines and escapes quotes", () => {
    expect(csvCell('Line "one"\nline two')).toBe('"Line ""one"" line two"');
    expect(csvCell(null)).toBe('""');
  });

  it("builds a document with a header row", () => {
    expect(toCsv(["a", "b"], [[1, "x"]])).toBe('a,b\r\n"1","x"');
  });
});

describe("streamed csv export", () => {
  it("streams every row after the header with a BOM", async () => {
    const { csvStream } = await import("@/lib/csv");
    async function* rows() {
      for (let index = 0; index < 1203; index += 1) yield [index, `=row${index}`];
    }
    const text = await new Response(csvStream(["n", "label"], rows())).text();
    const lines = text.replace(/^\uFEFF/, "").split("\r\n");
    expect(lines[0]).toBe("n,label");
    expect(lines).toHaveLength(1204);
    expect(lines[1]).toBe(`"0","'=row0"`);
    expect(lines[1203]).toBe(`"1202","'=row1202"`);
  });
});
