import { NextResponse } from "next/server";
import { isValidWebhookSignature, type PaystackTransaction } from "@/lib/paystack";
import { confirmPlanPayment } from "@/services/billing";

/**
 * Paystack webhook (Paystack dashboard → Settings → API Keys & Webhooks).
 * Only signed requests are accepted. charge.success activates Pro; other
 * events are acknowledged and ignored.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  if (!isValidWebhookSignature(rawBody, request.headers.get("x-paystack-signature"))) {
    return NextResponse.json({ message: "Invalid signature." }, { status: 401 });
  }

  let event: { event?: string; data?: PaystackTransaction } | null = null;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ message: "Invalid payload." }, { status: 400 });
  }

  if (event?.event === "charge.success" && event.data?.reference) {
    try {
      const result = await confirmPlanPayment(event.data);
      if (result === "mismatch") console.error("[billing] Webhook amount mismatch", event.data.reference);
    } catch (error) {
      console.error("[billing] Webhook processing failed", (error as Error).message);
      // A non-2xx response makes Paystack retry later.
      return NextResponse.json({ message: "Try again." }, { status: 500 });
    }
  }

  return NextResponse.json({ received: true });
}
