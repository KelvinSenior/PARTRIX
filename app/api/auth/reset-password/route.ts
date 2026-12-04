import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorFromException, validationError } from "@/lib/apiErrors";
import { passwordSchema } from "@/lib/authValidation";
import { consumeRateLimit, getRequestIp, rateLimitPolicies, rateLimitResponse } from "@/lib/rateLimiter";
import { clearAuthCookie } from "@/lib/cookies";
import { resetPassword } from "@/services/passwordReset";

const schema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/, "This reset link is invalid."),
  password: passwordSchema,
});

export async function POST(request: Request) {
  const limited = await consumeRateLimit(`reset-confirm:ip:${getRequestIp(request)}`, rateLimitPolicies.passwordResetPerIp);
  if (!limited.allowed) return rateLimitResponse(limited);

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return validationError(parsed.error);

  try {
    await resetPassword(parsed.data.token, parsed.data.password);
    // Any session in this browser belonged to the old password.
    await clearAuthCookie();
    return NextResponse.json({ success: true });
  } catch (error) {
    return apiErrorFromException(error, "Your password could not be reset.");
  }
}
