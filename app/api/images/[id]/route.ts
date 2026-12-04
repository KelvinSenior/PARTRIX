import { z } from "zod";
import { apiError } from "@/lib/apiErrors";
import { getCurrentTenantUser } from "@/lib/tenant";
import { getStoredImage } from "@/services/images";

export const runtime = "nodejs";

const idSchema = z.string().uuid();

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!idSchema.safeParse(id).success) return apiError("Image not found.", 404);

  const user = await getCurrentTenantUser();
  if (!user?.organizationId) return apiError("Authentication required.", 401);

  const image = await getStoredImage(user.organizationId, id);
  if (!image) return apiError("Image not found.", 404);

  return new Response(new Uint8Array(image.bytes), {
    status: 200,
    headers: {
      "Content-Type": image.mimeType,
      "Content-Length": String(image.byteSize),
      // Stored images are immutable (a new upload gets a new id), so browsers may cache them forever.
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
