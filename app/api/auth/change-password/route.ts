import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, apiErrorFromException, validationError } from "@/lib/apiErrors";
import { getAuthenticatedUser } from "@/lib/apiAuth";
import { passwordSchema } from "@/lib/authValidation";
import { consumeRateLimit, rateLimitPolicies, rateLimitResponse } from "@/lib/rateLimiter";
import { attachSessionCookie } from "@/lib/session";
import { changePassword } from "@/services/passwordReset";

const schema = z.object({
  currentPassword: z.string().min(1, "Enter your current password.").max(256),
  newPassword: passwordSchema,
});

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return apiError("Authentication required.", 401);

  const limited = await consumeRateLimit(`password-change:user:${user.id}`, rateLimitPolicies.passwordChangePerUser);
  if (!limited.allowed) return rateLimitResponse(limited);

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return validationError(parsed.error);

  try {
    const updated = await changePassword(user.id, parsed.data.currentPassword, parsed.data.newPassword);
    // Keep this device signed in with the new session version; others are signed out.
    return attachSessionCookie(NextResponse.json({ success: true }), updated);
  } catch (error) {
    return apiErrorFromException(error, "Your password could not be changed.");
  }
}
