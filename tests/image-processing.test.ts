import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { decodeImageDataUrl, processImage } from "@/lib/imageProcessing";

async function solidPng(width: number, height: number) {
  return sharp({ create: { width, height, channels: 3, background: { r: 30, g: 120, b: 200 } } }).png().toBuffer();
}

describe("image processing", () => {
  it("resizes large inventory photos to WebP within 1000px", async () => {
    const result = await processImage(await solidPng(3000, 2000), "INVENTORY");
    expect(result.mimeType).toBe("image/webp");
    expect(result.width).toBe(1000);
    expect(result.height).toBe(667);
    expect((await sharp(result.bytes).metadata()).format).toBe("webp");
  });

  it("never enlarges small images", async () => {
    const result = await processImage(await solidPng(200, 100), "INVENTORY");
    expect(result.width).toBe(200);
  });

  it("rasterises SVG logos to PNG", async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="600"><script>alert(1)</script><rect width="1200" height="600" fill="red"/></svg>');
    const result = await processImage(svg, "LOGO");
    expect(result.mimeType).toBe("image/png");
    expect(result.width).toBe(512);
    expect(result.bytes.toString("latin1")).not.toContain("<script>");
  });

  it("rejects files that are not images", async () => {
    await expect(processImage(Buffer.from("definitely not an image"), "INVENTORY")).rejects.toThrow("could not be read as an image");
    await expect(processImage(Buffer.alloc(0), "INVENTORY")).rejects.toThrow("empty");
  });

  it("decodes legacy data URLs only", async () => {
    const png = await solidPng(4, 4);
    expect(decodeImageDataUrl(`data:image/png;base64,${png.toString("base64")}`)?.equals(png)).toBe(true);
    expect(decodeImageDataUrl("https://example.com/logo.png")).toBeNull();
    expect(decodeImageDataUrl(null)).toBeNull();
  });
});
