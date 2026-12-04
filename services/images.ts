import { prisma } from "@/lib/prisma";
import { processImage, type ImageKind } from "@/lib/imageProcessing";

const IMAGE_PATH = /^\/api\/images\/([0-9a-f-]{36})$/i;

export function storedImageUrl(id: string) {
  return `/api/images/${id}`;
}

/** Returns the StoredImage id referenced by an `/api/images/{id}` URL, if any. */
export function storedImageIdFromUrl(url: string | null | undefined) {
  if (!url) return null;
  return IMAGE_PATH.exec(url.trim())?.[1] ?? null;
}

/** Compresses an upload and stores it for the organization. */
export async function storeImage(organizationId: string, kind: ImageKind, input: Buffer) {
  const image = await processImage(input, kind);
  const record = await prisma.storedImage.create({
    data: {
      organizationId,
      kind,
      mimeType: image.mimeType,
      bytes: new Uint8Array(image.bytes),
      width: image.width,
      height: image.height,
      byteSize: image.bytes.length,
    },
    select: { id: true },
  });

  return { id: record.id, url: storedImageUrl(record.id), width: image.width, height: image.height, byteSize: image.bytes.length };
}

export async function getStoredImage(organizationId: string, id: string) {
  return prisma.storedImage.findFirst({
    where: { id, organizationId },
    select: { bytes: true, mimeType: true, byteSize: true },
  });
}

/** Deletes a stored image when its URL is replaced or its owner is removed. Never throws. */
export async function deleteStoredImageByUrl(organizationId: string, url: string | null | undefined) {
  const id = storedImageIdFromUrl(url);
  if (!id) return;
  await prisma.storedImage.deleteMany({ where: { id, organizationId } }).catch((error) => {
    console.error("[images] Could not delete replaced image", error);
  });
}
