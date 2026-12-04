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
