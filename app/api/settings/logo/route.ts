import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/apiAuth";
import { apiError, apiErrorFromException } from "@/lib/apiErrors";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/rolePolicy";
import { acceptedUploadTypes, maxUploadBytes } from "@/lib/imageProcessing";
import { consumeRateLimit, rateLimitPolicies, rateLimitResponse } from "@/lib/rateLimiter";
import { deleteStoredImageByUrl, storedImageUrl, storeImage } from "@/services/images";

export const runtime = "nodejs";

type JsonRecord = Record<string, unknown>;

async function readBusinessSettings(organizationId: string) {
  const existing = await prisma.organization.findUnique({ where: { id: organizationId }, select: { settings: true } });
  const settings = (existing?.settings as JsonRecord | null) ?? {};
  const business = (settings.business as JsonRecord | null) ?? {};
  return { settings, business };
}

async function requireLogoManager() {
  const user = await getAuthenticatedUser();
  if (!user?.organizationId) return { error: apiError("Authentication required.", 401) } as const;
  if (!hasPermission(user.role, "settings:manage")) {
    return { error: apiError("You do not have permission to manage workspace settings.", 403) } as const;
  }
  return { user: { ...user, organizationId: user.organizationId } } as const;
}

export async function POST(request: Request) {
  const auth = await requireLogoManager();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const rateLimit = await consumeRateLimit(`upload:user:${user.id}`, rateLimitPolicies.uploadPerUser);
  if (!rateLimit.allowed) return rateLimitResponse(rateLimit, "Too many uploads. Please try again later.");

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  if (!(file instanceof File)) return apiError("No file was uploaded.", 400);
  if (!acceptedUploadTypes.LOGO.has(file.type)) return apiError("Upload a PNG, JPG, WEBP or SVG image.", 400);
  if (file.size > maxUploadBytes) return apiError("The image must be 10 MB or smaller.", 400);

  try {
    const stored = await storeImage(user.organizationId, "LOGO", Buffer.from(await file.arrayBuffer()));
    const { settings, business } = await readBusinessSettings(user.organizationId);
    const previousId = typeof business.logoImageId === "string" ? business.logoImageId : null;

    await prisma.organization.update({
      where: { id: user.organizationId },
      data: {
        settings: { ...settings, business: { ...business, logoImageId: stored.id, logoData: "", logoUrl: "" } } as never,
      },
    });
    if (previousId) await deleteStoredImageByUrl(user.organizationId, storedImageUrl(previousId));

    return NextResponse.json({ success: true, logoImageId: stored.id, logoUrl: stored.url });
  } catch (error) {
    return apiErrorFromException(error, "The logo could not be saved.");
  }
}

export async function DELETE() {
  const auth = await requireLogoManager();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  try {
    const { settings, business } = await readBusinessSettings(user.organizationId);
    const previousId = typeof business.logoImageId === "string" ? business.logoImageId : null;

    await prisma.organization.update({
      where: { id: user.organizationId },
      data: {
        settings: { ...settings, business: { ...business, logoImageId: null, logoData: "", logoUrl: "" } } as never,
      },
    });
    if (previousId) await deleteStoredImageByUrl(user.organizationId, storedImageUrl(previousId));

    return NextResponse.json({ success: true });
  } catch (error) {
    return apiErrorFromException(error, "The logo could not be removed.");
  }
}
