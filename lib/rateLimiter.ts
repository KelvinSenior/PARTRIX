import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export type RateLimitPolicy = {
  /** Maximum requests allowed per window. */
  limit: number;
  /** Window length in seconds. */
  windowSeconds: number;
};

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  retryAfter?: number;
};

const FIFTEEN_MINUTES = 15 * 60;

/** Named policies so limits stay consistent across routes. */
export const rateLimitPolicies = {
  loginPerAccount: { limit: 10, windowSeconds: FIFTEEN_MINUTES },
  loginPerIp: { limit: 50, windowSeconds: FIFTEEN_MINUTES },
  signupPerIp: { limit: 10, windowSeconds: 60 * 60 },
  passwordResetPerIp: { limit: 10, windowSeconds: FIFTEEN_MINUTES },
  passwordResetPerAccount: { limit: 3, windowSeconds: FIFTEEN_MINUTES },
  passwordChangePerUser: { limit: 10, windowSeconds: FIFTEEN_MINUTES },
  accountDeletionPerUser: { limit: 5, windowSeconds: FIFTEEN_MINUTES },
  billingCheckoutPerUser: { limit: 10, windowSeconds: FIFTEEN_MINUTES },
  uploadPerUser: { limit: 60, windowSeconds: 60 * 60 },
} satisfies Record<string, RateLimitPolicy>;

export function getRequestIp(request: Request) {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) return forwardedFor.split(",")[0].trim();

  return "unknown";
}

/**
 * Fixed-window rate limiter backed by Postgres, so limits hold across
 * serverless instances. One atomic upsert per call.
 * Fails open (allows the request) if the database is unavailable, because
 * locking every user out is worse than briefly losing the limit.
 */
export async function consumeRateLimit(key: string, policy: RateLimitPolicy): Promise<RateLimitResult> {
  const now = Date.now();
  const windowEnd = new Date(now + policy.windowSeconds * 1000);

  // Prisma stores DateTime as UTC wall-clock in "timestamp" columns, so convert
  // explicitly to UTC instead of relying on the session time zone.
  const nowUtc = new Date(now).toISOString();
  const windowEndUtc = windowEnd.toISOString();

  try {
    const rows = await prisma.$queryRaw<Array<{ count: number; resetAt: Date }>>`
      INSERT INTO "RateLimitBucket" ("key", "count", "resetAt")
      VALUES (${key}, 1, (${windowEndUtc}::timestamptz AT TIME ZONE 'UTC'))
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "RateLimitBucket"."resetAt" <= (${nowUtc}::timestamptz AT TIME ZONE 'UTC') THEN 1 ELSE "RateLimitBucket"."count" + 1 END,
        "resetAt" = CASE WHEN "RateLimitBucket"."resetAt" <= (${nowUtc}::timestamptz AT TIME ZONE 'UTC') THEN EXCLUDED."resetAt" ELSE "RateLimitBucket"."resetAt" END
      RETURNING "count", "resetAt"`;

    if (Math.random() < 0.01) {
      void prisma.rateLimitBucket.deleteMany({ where: { resetAt: { lt: new Date(now) } } }).catch(() => undefined);
    }

    const row = rows[0];
    const resetAt = new Date(row.resetAt).getTime();
    const count = Number(row.count);
    if (count > policy.limit) {
      return { allowed: false, remaining: 0, resetAt, retryAfter: Math.max(1, Math.ceil((resetAt - now) / 1000)) };
    }
    return { allowed: true, remaining: policy.limit - count, resetAt };
  } catch (error) {
    console.error("[rate-limit] Falling back to allow; rate limit storage failed.", error);
    return { allowed: true, remaining: policy.limit, resetAt: windowEnd.getTime() };
  }
}

/** Consumes every bucket and returns the first one that is exhausted, if any. */
export async function consumeRateLimits(entries: Array<[key: string, policy: RateLimitPolicy]>) {
  const results = await Promise.all(entries.map(([key, policy]) => consumeRateLimit(key, policy)));
  return results.find((result) => !result.allowed) ?? null;
}

export function rateLimitResponse(result: RateLimitResult, message = "Too many attempts. Please try again later.") {
  return NextResponse.json(
    { message },
    { status: 429, headers: { "Retry-After": String(result.retryAfter ?? 60) } },
  );
}
