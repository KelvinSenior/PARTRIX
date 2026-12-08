import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Minimal Paystack API client (https://paystack.com/docs/api/).
 * Server-side only: it uses the secret key.
 */
const API = "https://api.paystack.co";

export type PaystackTransaction = {
  id: number | string;
  reference: string;
  /** "success", "failed", "abandoned", "ongoing", "pending", "reversed"… */
  status: string;
  /** Subunits (pesewas or cents). */
  amount: number;
  currency: string;
  channel?: string | null;
  paid_at?: string | null;
};

export class PaystackError extends Error {}

function secretKey() {
  const key = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!key) throw new PaystackError("Paystack is not configured.");
  return key;
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${secretKey()}`, "Content-Type": "application/json", ...init.headers },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    if (error instanceof PaystackError) throw error;
    throw new PaystackError("Couldn't reach Paystack. Please try again.");
  }
  const body = (await response.json().catch(() => null)) as { status?: boolean; message?: string; data?: T } | null;
  if (!response.ok || !body?.status || body.data === undefined) {
    throw new PaystackError(body?.message || `Paystack request failed (${response.status}).`);
  }
  return body.data;
}

export function initializeTransaction(input: {
  email: string;
  amount: number;
  currency: string;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
}) {
  return call<{ authorization_url: string; access_code: string; reference: string }>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: input.email,
      amount: input.amount,
      currency: input.currency,
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: input.metadata,
    }),
  });
}

export function verifyTransaction(reference: string) {
  return call<PaystackTransaction>(`/transaction/verify/${encodeURIComponent(reference)}`);
}

/** Checks the x-paystack-signature header: HMAC-SHA512 of the raw request body with the secret key. */
export function isValidWebhookSignature(rawBody: string, signature: string | null, secret = process.env.PAYSTACK_SECRET_KEY?.trim()) {
  if (!secret || !signature || !/^[0-9a-f]+$/i.test(signature)) return false;
  const expected = createHmac("sha512", secret).update(rawBody, "utf8").digest();
  const given = Buffer.from(signature, "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}
