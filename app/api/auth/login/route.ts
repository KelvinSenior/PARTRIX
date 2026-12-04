import { NextResponse } from "next/server";
import { authenticateUser } from "@/services/auth";
import { loginPayloadSchema } from "@/lib/authValidation";
import { consumeRateLimits, getRequestIp, rateLimitPolicies } from "@/lib/rateLimiter";
import { DomainError } from "@/lib/domainErrors";
import { attachSessionCookie } from "@/lib/session";

function redirectWithError(request: Request, message: string) {
  const url = new URL("/login", request.url);
  url.searchParams.set("error", message);
  return NextResponse.redirect(url, { status: 303 });
}

export async function POST(request: Request) {
  const formData = await request.formData().catch(() => null);
  if (!formData) return redirectWithError(request, "Email and password are required.");

  const parsed = loginPayloadSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    remember: formData.get("remember") ?? false,
  });

  if (!parsed.success) {
    return redirectWithError(request, parsed.error.issues[0]?.message ?? "Email and password are required.");
  }

  const ip = getRequestIp(request);
  const limited = await consumeRateLimits([
    [`login:account:${parsed.data.email}`, rateLimitPolicies.loginPerAccount],
    [`login:ip:${ip}`, rateLimitPolicies.loginPerIp],
  ]);
  if (limited) {
    const minutes = Math.max(1, Math.ceil((limited.retryAfter ?? 60) / 60));
    return redirectWithError(request, `Too many sign-in attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`);
  }

  try {
    const user = await authenticateUser(parsed.data.email, parsed.data.password);
    const response = NextResponse.redirect(new URL("/dashboard", request.url), { status: 303 });
    return attachSessionCookie(response, user, { remember: parsed.data.remember });
  } catch (error) {
    if (!(error instanceof DomainError)) console.error("[auth] Login failed unexpectedly", error);
    return redirectWithError(request, error instanceof DomainError ? error.message : "Sign-in failed. Please try again.");
  }
}
