import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, apiErrorFromException, validationError } from "@/lib/apiErrors";
import { getAuthenticatedUser } from "@/lib/apiAuth";
import { PaystackError } from "@/lib/paystack";
import { consumeRateLimit, rateLimitPolicies, rateLimitResponse } from "@/lib/rateLimiter";
import { confirmPlanPaymentByReference } from "@/services/billing";

const schema = z.object({ reference: z.string().min(1).max(64) });

/**
 * Called by the checkout pop-up once Paystack reports success. The reference is
 * checked with Paystack's API, so the browser's word alone never activates Pro.
 */
export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return apiError("Authentication required.", 401);

  const limited = await consumeRateLimit(`billing-confirm:user:${user.id}`, rateLimitPolicies.billingCheckoutPerUser);
  if (!limited.allowed) return rateLimitResponse(limited);

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return validationError(parsed.error);

  try {
    const result = await confirmPlanPaymentByReference(parsed.data.reference);
    const billing = result === "activated" || result === "already-applied" ? "success" : result === "not-paid" ? "cancelled" : "error";
    return NextResponse.json({ billing });
  } catch (error) {
    if (error instanceof PaystackError) return NextResponse.json({ billing: "pending" });
    return apiErrorFromException(error, "The payment could not be confirmed.");
  }
}
