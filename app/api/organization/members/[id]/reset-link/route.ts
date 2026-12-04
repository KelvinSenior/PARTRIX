import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/apiAuth";
import { apiError, apiErrorFromException } from "@/lib/apiErrors";
import { getAppBaseUrl } from "@/lib/appUrl";
import { createMemberResetLink } from "@/services/passwordReset";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) return apiError("Authentication required.", 401);

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) return apiError("Invalid member ID.", 400);
  if (id === user.id) return apiError("Use Change password on your profile instead.", 400);

  try {
    const link = await createMemberResetLink(id, getAppBaseUrl(request));
    return NextResponse.json(link, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorFromException(error, "A reset link could not be created.");
  }
}
