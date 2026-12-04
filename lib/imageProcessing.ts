import sharp from "sharp";
import { InvalidOperationError } from "@/lib/domainErrors";

export type ImageKind = "INVENTORY" | "LOGO";

export type ProcessedImage = {
  bytes: Buffer;
  mimeType: string;
  width: number;
  height: number;
};

/** Raw upload ceiling, before compression. */
export const maxUploadBytes = 10 * 1024 * 1024;
const maxInputPixels = 40_000_000;

export const acceptedUploadTypes: Record<ImageKind, ReadonlySet<string>> = {
  INVENTORY: new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]),
  LOGO: new Set(["image/jpeg", "image/png", "image/webp", "image/svg+xml"]),
};

/**
 * Decodes, normalises and compresses an uploaded image.
 * - Inventory photos become WebP, at most 1000px on the long edge.
 * - Logos become PNG (keeps transparency), at most 512px. SVGs are rasterised,
 *   so no script-capable markup is ever stored or served.
 * Decoding with sharp is also the content check: files that are not real
 * images are rejected no matter what their declared MIME type says.
 */
export async function processImage(input: Buffer, kind: ImageKind): Promise<ProcessedImage> {
  if (input.length === 0) throw new InvalidOperationError("The uploaded file is empty.");
  if (input.length > maxUploadBytes) throw new InvalidOperationError("Images must be 10 MB or smaller.");

  try {
    const pipeline = sharp(input, { limitInputPixels: maxInputPixels, failOn: "error", animated: false })
      .rotate()
      .resize({
        width: kind === "LOGO" ? 512 : 1000,
        height: kind === "LOGO" ? 512 : 1000,
        fit: "inside",
        withoutEnlargement: true,
      });

    const { data, info } = kind === "LOGO"
      ? await pipeline.png({ compressionLevel: 9, palette: true }).toBuffer({ resolveWithObject: true })
      : await pipeline.webp({ quality: 78, effort: 4 }).toBuffer({ resolveWithObject: true });

    return {
      bytes: data,
      mimeType: kind === "LOGO" ? "image/png" : "image/webp",
      width: info.width,
      height: info.height,
    };
  } catch (error) {
    throw new InvalidOperationError("This file could not be read as an image. Upload a JPG, PNG or WEBP file.", { cause: error });
  }
}

const DATA_URL = /^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\r\n]+)$/i;

/** Decodes a legacy `data:image/...;base64,...` URL; returns null for anything else. */
export function decodeImageDataUrl(value: string | null | undefined): Buffer | null {
  if (!value) return null;
  const match = DATA_URL.exec(value.trim());
  if (!match) return null;
  const bytes = Buffer.from(match[2], "base64");
  return bytes.length ? bytes : null;
}
