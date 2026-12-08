import { describe, expect, it } from "vitest";
import { escapePdfText, fit, measure, readableOnWhite, toWinAnsi, wrapToWidth } from "@/lib/pdf";

describe("PDF text encoding", () => {
  it("prints the cedi sign as GH¢ and keeps accented letters", () => {
    expect(toWinAnsi("GH₵1,200.00")).toBe("GH¢1,200.00");
    expect(toWinAnsi("Kyeremaa-Bréfo")).toBe("Kyeremaa-Bréfo");
    expect(toWinAnsi("10 × 10 m – “tent”")).toBe("10 × 10 m \u0096 \u0093tent\u0094");
    expect(toWinAnsi("€5 £3")).toBe("\u00805 £3");
  });

  it("transliterates or replaces what the standard fonts can't draw", () => {
    expect(toWinAnsi("₦500")).toBe("N500");
    expect(toWinAnsi("ő")).toBe("o");
    expect(toWinAnsi("中")).toBe("?");
  });

  it("escapes PDF string delimiters", () => {
    expect(escapePdfText("a (b) \\ c")).toBe("a \\(b\\) \\\\ c");
  });
});

describe("PDF text measuring", () => {
  it("uses Helvetica widths", () => {
    // Digits are 556/1000 em in Helvetica.
    expect(measure("00", 10)).toBeCloseTo(11.12, 2);
    expect(measure("A", 10, "F2")).toBeGreaterThan(measure("i", 10, "F2"));
  });

  it("shortens and wraps to a width", () => {
    const short = fit("A very long business email address that will not fit", 80, 9);
    expect(short.endsWith("…")).toBe(true);
    expect(measure(short, 9)).toBeLessThanOrEqual(80);
    const lines = wrapToWidth("Deliver to the back gate and call before arrival", 90, 9);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(measure(line, 9)).toBeLessThanOrEqual(90);
  });

  it("darkens light brand colours enough to read as text", () => {
    const cyan = readableOnWhite({ r: 0x22 / 255, g: 0xd3 / 255, b: 0xee / 255 });
    expect(cyan.r + cyan.g + cyan.b).toBeLessThan((0x22 + 0xd3 + 0xee) / 255);
    const black = readableOnWhite({ r: 0, g: 0, b: 0 });
    expect(black).toEqual({ r: 0, g: 0, b: 0 });
  });
});
