import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, apiErrorFromException, validationError } from "@/lib/apiErrors";
import { getAuthenticatedUser } from "@/lib/apiAuth";
import { env } from "@/lib/env";
import { isBillingMonths } from "@/lib/billing";
import { isNativeAppUserAgent } from "@/lib/nativeApp";
import { PaystackError } from "@/lib/paystack";
import { consumeRateLimit, rateLimitPolicies, rateLimitResponse } from "@/lib/rateLimiter";
import { startProCheckout } from "@/services/billing";

const schema = z.object({
  months: z.number().int().refine(isBillingMonths, "Choose 1, 3, 6 or 12 months."),
});

/** The public address Paystack should send the customer back to. */
function appOrigin(request: Request) {
  if (env.APP_URL) return env.APP_URL.replace(/\/+$/, "");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? (env.NODE_ENV === "production" ? "https" : "http");
  return `${proto}://${host}`;
}

/**
 * Starts a Pro payment. The page opens Paystack's checkout as a pop-up with the access code
 * (staying inside Partrix, which matters for home-screen apps), or goes to the checkout URL as a fallback.
 */
export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return apiError("Authentication required.", 401);
  // Google Play requires Play Billing for upgrades bought inside the Android app.
  if (isNativeAppUserAgent(request.headers.get("user-agent"))) {
    return apiError("Upgrades are available on the Partrix website.", 403);
  }

  const limited = await consumeRateLimit(`billing-checkout:user:${user.id}`, rateLimitPolicies.billingCheckoutPerUser);
  if (!limited.allowed) return rateLimitResponse(limited);

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return validationError(parsed.error);

  try {
    const checkout = await startProCheckout(parsed.data.months as 1 | 3 | 6 | 12, `${appOrigin(request)}/api/billing/paystack/callback`);
    return NextResponse.json({ authorizationUrl: checkout.authorizationUrl, accessCode: checkout.accessCode, reference: checkout.reference });
  } catch (error) {
    if (error instanceof PaystackError) {
      console.error("[billing] Paystack checkout failed", error.message);
      return apiError("Paystack couldn't start the payment. Please try again in a moment.", 502);
    }
    return apiErrorFromException(error, "The payment could not be started.");
  }
}
