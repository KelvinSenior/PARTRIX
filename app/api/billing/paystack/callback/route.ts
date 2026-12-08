import { relativeRedirect } from "@/lib/redirect";
import { confirmPlanPaymentByReference } from "@/services/billing";

/**
 * Paystack sends the customer here after checkout. The reference is checked
 * with Paystack's API (never trusted from the URL alone), applied once, and the
 * customer lands back on Settings → Plan with the outcome.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const reference = url.searchParams.get("reference") ?? url.searchParams.get("trxref") ?? "";

  try {
    const result = await confirmPlanPaymentByReference(reference);
    const outcome = result === "activated" || result === "already-applied" ? "success" : result === "not-paid" ? "cancelled" : "error";
    return relativeRedirect("/settings#plan", { billing: outcome });
  } catch (error) {
    console.error("[billing] Checkout callback failed", (error as Error).message);
    // The webhook may still confirm it; tell the customer to check back shortly.
    return relativeRedirect("/settings#plan", { billing: "pending" });
  }
}
