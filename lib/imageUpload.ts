import { acceptedUploadTypes, maxUploadBytes } from "@/lib/imageProcessing";
import { InvalidOperationError } from "@/lib/domainErrors";
import { storeImage } from "@/services/images";

/** Validates the declared type, then compresses and stores the image in Postgres. */
export async function persistInventoryImage(file: File, organizationId: string) {
  if (!acceptedUploadTypes.INVENTORY.has(file.type)) {
    throw new InvalidOperationError("Inventory images must be JPG, PNG, WEBP, or GIF.");
  }
  if (file.size > maxUploadBytes) {
    throw new InvalidOperationError("Images must be 10 MB or smaller.");
  }

  const stored = await storeImage(organizationId, "INVENTORY", Buffer.from(await file.arrayBuffer()));
  return stored.url;
}
