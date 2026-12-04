import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/apiAuth";
import { apiError } from "@/lib/apiErrors";
import { maxImageSize, persistInventoryImage } from "@/lib/imageUpload";
import { validateFileUpload } from "@/lib/securityUtils";
import { consumeRateLimit, rateLimitPolicies, rateLimitResponse } from "@/lib/rateLimiter";
import { hasPermission } from "@/lib/rolePolicy";

export const runtime = "nodejs";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return apiError("You must be signed in to upload inventory images.", 401);
  }
  if (!hasPermission(user.role, "inventory:write")) {
    return apiError("You do not have permission to modify inventory.", 403);
  }

  const rateLimit = await consumeRateLimit(`upload:user:${user.id}`, rateLimitPolicies.uploadPerUser);
  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit, "Too many uploads. Please try again later.");
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");

  if (!(file instanceof File)) {
    return apiError("Choose an image to upload.", 400);
  }

  const validation = validateFileUpload(file, allowedTypes, maxImageSize);
  if (!validation.valid) {
    return apiError(validation.error || "File validation failed.", 415);
  }

  try {
    const imageUrl = await persistInventoryImage(file);
    return NextResponse.json({ imageUrl });
  } catch (error) {
    console.error("[SECURITY] File write error:", error);
    return apiError("Failed to save file.", 500);
  }
}

