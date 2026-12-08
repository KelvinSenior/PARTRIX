/**
 * Minimal dependency-free PDF writer (Helvetica / Helvetica-Bold, optional
 * single JPEG image). Used for invoices and finance reports.
 *
 * Text is written in WinAnsiEncoding, so accented Latin letters, €, £, ×, “ ” and
 * similar print correctly. Characters the standard fonts lack are transliterated
 * (₵ → ¢, so "GH₵" prints as the familiar "GH¢").
 */
import { HELVETICA_BOLD_WIDTHS, HELVETICA_WIDTHS, WIN_ANSI_EXTRAS } from "@/lib/pdfFontMetrics";

export const pageWidth = 595;
export const pageHeight = 842;
export const margin = 42;
export type PdfImage = {
  data: Buffer;
  width: number;
  height: number;
};
export type PdfFont = "F1" | "F2";

/** Characters the standard PDF fonts can't draw, and what to print instead. */
const TRANSLITERATIONS: Record<string, string> = {
  "₵": "¢", // Ghana cedi: "GH₵" → "GH¢", as commonly written
  "₦": "N",
  "₹": "Rs",
  "₱": "P",
  "₩": "W",
  "₺": "TL",
  "₽": "RUB",
  "₴": "UAH",
  "₸": "KZT",
  "₫": "d",
  "₪": "ILS",
  " ": " ",
  " ": " ",
  " ": " ",
  "−": "-",
  "‐": "-",
  "‑": "-",
};

export function safeText(value: unknown) {
  return String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function winAnsiByte(char: string): number | null {
  const cp = char.codePointAt(0)!;
  if (cp >= 0x20 && cp <= 0x7e) return cp;
  if (cp >= 0xa0 && cp <= 0xff) return cp;
  return WIN_ANSI_EXTRAS[cp] ?? null;
}

/** Converts text to WinAnsi bytes (as a latin1 string), transliterating what the fonts lack. */
export function toWinAnsi(value: unknown) {
  let out = "";
  for (const char of safeText(value)) {
    const mapped = TRANSLITERATIONS[char] ?? char;
    for (const part of mapped) {
      let byte = winAnsiByte(part);
      if (byte === null) {
        // Drop accents the fonts don't have (e.g. "ŋ" stays "?", "ő" becomes "o").
        const base = part.normalize("NFKD").replace(/[̀-ͯ]/g, "");
        byte = base.length === 1 ? winAnsiByte(base) : null;
        if (byte === null && base.length > 1 && [...base].every((c) => winAnsiByte(c) !== null)) {
          out += base;
          continue;
        }
      }
      out += String.fromCharCode(byte ?? 0x3f);
    }
  }
  return out;
}

export function escapePdfText(value: unknown) {
  return toWinAnsi(value).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

/** Width of `value` in points at `size`. */
export function measure(value: unknown, size: number, font: PdfFont = "F1") {
  const widths = font === "F2" ? HELVETICA_BOLD_WIDTHS : HELVETICA_WIDTHS;
  let total = 0;
  for (const char of toWinAnsi(value)) total += widths[char.charCodeAt(0)] || 556;
  return (total / 1000) * size;
}

/** Shortens `value` with an ellipsis so it fits `maxWidth`. */
export function fit(value: unknown, maxWidth: number, size: number, font: PdfFont = "F1") {
  const full = safeText(value);
  if (measure(full, size, font) <= maxWidth) return full;
  const chars = [...full];
  while (chars.length && measure(`${chars.join("")}…`, size, font) > maxWidth) chars.pop();
  return chars.length ? `${chars.join("").trimEnd()}…` : "";
}

/** Splits `value` into lines no wider than `maxWidth` (long words are cut to fit). */
export function wrapToWidth(value: unknown, maxWidth: number, size: number, font: PdfFont = "F1") {
  const words = safeText(value).split(" ").filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (measure(next, size, font) <= maxWidth) {
      current = next;
      continue;
    }
    if (current) lines.push(current);
    current = measure(word, size, font) <= maxWidth ? word : fit(word, maxWidth, size, font);
  }
  if (current) lines.push(current);
  return lines;
}

export function hexToRgb(hex: string) {
  const normalized = /^#[0-9a-f]{6}$/i.test(hex) ? hex.slice(1) : "22D3EE";
  return {
    r: parseInt(normalized.slice(0, 2), 16) / 255,
    g: parseInt(normalized.slice(2, 4), 16) / 255,
    b: parseInt(normalized.slice(4, 6), 16) / 255,
  };
}

export function rgbString(color: { r: number; g: number; b: number }) {
  return `${color.r.toFixed(3)} ${color.g.toFixed(3)} ${color.b.toFixed(3)}`;
}

/** Darkens a colour until it reads well as text on white (WCAG contrast of at least 4.5:1). */
export function readableOnWhite(color: { r: number; g: number; b: number }) {
  const channel = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const luminance = (c: { r: number; g: number; b: number }) => 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
  let current = { ...color };
  for (let i = 0; i < 40 && 1.05 / (luminance(current) + 0.05) < 4.5; i++) {
    current = { r: current.r * 0.9, g: current.g * 0.9, b: current.b * 0.9 };
  }
  return current;
}

/** A light tint of a colour for backgrounds (mixed with white). */
export function tint(color: { r: number; g: number; b: number }, amount = 0.9) {
  return { r: color.r + (1 - color.r) * amount, g: color.g + (1 - color.g) * amount, b: color.b + (1 - color.b) * amount };
}

export function drawImage(
  name: string,
  image: Pick<PdfImage, "width" | "height">,
  x: number,
  y: number,
  maxWidth: number,
  maxHeight: number,
  align: "center" | "left" = "center",
) {
  const scale = Math.min(maxWidth / image.width, maxHeight / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  const imageX = align === "left" ? x : x + (maxWidth - width) / 2;
  const imageY = y + (maxHeight - height) / 2;
  return `q ${width} 0 0 ${height} ${imageX} ${imageY} cm /${name} Do Q\n`;
}

export function text(x: number, y: number, value: unknown, size = 10, font: PdfFont | string = "F1", color = "0 0 0") {
  return `BT /${font} ${size} Tf ${color} rg ${x} ${y} Td (${escapePdfText(value)}) Tj ET\n`;
}

/** Text whose right edge sits at `right`. */
export function textRight(right: number, y: number, value: unknown, size = 10, font: PdfFont = "F1", color = "0 0 0") {
  return text(right - measure(value, size, font), y, value, size, font, color);
}

export function rect(x: number, y: number, width: number, height: number, color: string) {
  return `${color} rg ${x} ${y} ${width} ${height} re f\n`;
}

/** Filled rectangle with rounded corners. */
export function roundedRect(x: number, y: number, width: number, height: number, radius: number, color: string) {
  const r = Math.min(radius, width / 2, height / 2);
  const k = r * 0.5523; // Bézier approximation of a quarter circle
  return (
    `${color} rg ${x + r} ${y} m ${x + width - r} ${y} l ` +
    `${x + width - r + k} ${y} ${x + width} ${y + r - k} ${x + width} ${y + r} c ` +
    `${x + width} ${y + height - r} l ` +
    `${x + width} ${y + height - r + k} ${x + width - r + k} ${y + height} ${x + width - r} ${y + height} c ` +
    `${x + r} ${y + height} l ` +
    `${x + r - k} ${y + height} ${x} ${y + height - r + k} ${x} ${y + height - r} c ` +
    `${x} ${y + r} l ` +
    `${x} ${y + r - k} ${x + r - k} ${y} ${x + r} ${y} c f\n`
  );
}

export function line(x1: number, y1: number, x2: number, y2: number, color = "0.82 0.86 0.91", width = 0.7) {
  return `${color} RG ${width} w ${x1} ${y1} m ${x2} ${y2} l S\n`;
}

/** Character-count wrapping, kept for callers that don't measure text. */
export function wrap(value: unknown, maxChars: number) {
  const words = safeText(value).split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }

  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

export function buildPdf(pages: string[], image: PdfImage | null) {
  const objects: string[] = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
  ];
  const imageObjectId = image ? objects.length + 1 : null;
  if (image) {
    objects.push(
      `<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.data.length} >>\nstream\n${image.data.toString("latin1")}\nendstream`,
    );
  }
  const pageObjectIds: number[] = [];

  pages.forEach((content) => {
    const contentId = objects.length + 2;
    const pageId = objects.length + 1;
    pageObjectIds.push(pageId);
    const imageResource = imageObjectId ? ` /XObject << /Logo ${imageObjectId} 0 R >>` : "";
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${imageResource} >> /Contents ${contentId} 0 R >>`,
    );
    objects.push(`<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}endstream`);
  });

  objects[1] = `<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageObjectIds.length} >>`;

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf, "latin1"));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });

  const xrefOffset = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return Buffer.from(pdf, "latin1");
}
