import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/apiAuth";
import { apiError, apiErrorFromException } from "@/lib/apiErrors";
import { persistInventoryImage } from "@/lib/imageUpload";
import { consumeRateLimit, rateLimitPolicies, rateLimitResponse } from "@/lib/rateLimiter";
import { hasPermission } from "@/lib/rolePolicy";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user?.organizationId) {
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

  try {
    const imageUrl = await persistInventoryImage(file, user.organizationId);
    return NextResponse.json({ imageUrl }, { status: 201 });
  } catch (error) {
    return apiErrorFromException(error, "The image could not be saved.");
  }
}
