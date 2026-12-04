import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorFromException, validationError } from "@/lib/apiErrors";
import { consumeRateLimits, getRequestIp, rateLimitPolicies, rateLimitResponse } from "@/lib/rateLimiter";
import { getAppBaseUrl } from "@/lib/appUrl";
import { isEmailConfigured } from "@/lib/email";
import { requestPasswordReset } from "@/services/passwordReset";

const schema = z.object({ email: z.string().trim().email("Enter a valid email address.").max(254).toLowerCase() });

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return validationError(parsed.error);

  const limited = await consumeRateLimits([
    [`reset:ip:${getRequestIp(request)}`, rateLimitPolicies.passwordResetPerIp],
    [`reset:account:${parsed.data.email}`, rateLimitPolicies.passwordResetPerAccount],
  ]);
  if (limited) return rateLimitResponse(limited, "Too many reset requests. Please try again later.");

  try {
    const result = await requestPasswordReset(parsed.data.email, getAppBaseUrl(request));
    // Same answer whether or not the account exists, so emails cannot be enumerated.
    return NextResponse.json({
      message: "If an account exists for that email, a reset link is on its way.",
      emailEnabled: isEmailConfigured(),
      ...(result.developmentLink ? { developmentLink: result.developmentLink } : {}),
    });
  } catch (error) {
    return apiErrorFromException(error, "Password reset could not be started.");
  }
}
