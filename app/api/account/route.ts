import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, apiErrorFromException, validationError } from "@/lib/apiErrors";
import { getAuthenticatedUser } from "@/lib/apiAuth";
import { clearAuthCookie } from "@/lib/cookies";
import { consumeRateLimit, rateLimitPolicies, rateLimitResponse } from "@/lib/rateLimiter";
import { deleteOwnAccount } from "@/services/accountDeletion";

const schema = z.object({ password: z.string().min(1, "Enter your password.").max(256) });

/** Deletes the signed-in user's own account. */
export async function DELETE(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return apiError("Authentication required.", 401);

  const limited = await consumeRateLimit(`account-delete:user:${user.id}`, rateLimitPolicies.accountDeletionPerUser);
  if (!limited.allowed) return rateLimitResponse(limited);

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return validationError(parsed.error);

  try {
    await deleteOwnAccount(user.id, parsed.data.password);
    await clearAuthCookie();
    return NextResponse.json({ success: true });
  } catch (error) {
    return apiErrorFromException(error, "Your account could not be deleted.");
  }
}
