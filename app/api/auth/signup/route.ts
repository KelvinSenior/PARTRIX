import { NextResponse } from "next/server";
import { registerUser } from "@/services/auth";
import { signupPayloadSchema } from "@/lib/authValidation";
import { consumeRateLimit, getRequestIp, rateLimitPolicies } from "@/lib/rateLimiter";
import { DomainError } from "@/lib/domainErrors";
import { attachSessionCookie } from "@/lib/session";

function redirectWithError(request: Request, message: string, invitationToken?: string | null) {
  const url = new URL("/signup", request.url);
  url.searchParams.set("error", message);
  if (invitationToken) url.searchParams.set("invite", invitationToken);
  return NextResponse.redirect(url, { status: 303 });
}

export async function POST(request: Request) {
  const formData = await request.formData().catch(() => null);
  if (!formData) return redirectWithError(request, "Signup failed.");
  const invitationToken = typeof formData.get("invitationToken") === "string" ? String(formData.get("invitationToken")) : null;

  const limited = await consumeRateLimit(`signup:ip:${getRequestIp(request)}`, rateLimitPolicies.signupPerIp);
  if (!limited.allowed) {
    return redirectWithError(request, "Too many signup attempts. Please try again later.", invitationToken);
  }

  const parsed = signupPayloadSchema.safeParse({
    organizationName: formData.get("organizationName"),
    invitationToken: formData.get("invitationToken"),
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return redirectWithError(request, parsed.error.issues[0]?.message ?? "Signup failed.", invitationToken);
  }

  try {
    const user = await registerUser(parsed.data);
    const response = NextResponse.redirect(new URL("/dashboard", request.url), { status: 303 });
    return attachSessionCookie(response, user);
  } catch (error) {
    if (!(error instanceof DomainError)) console.error("[auth] Signup failed unexpectedly", error);
    return redirectWithError(request, error instanceof DomainError ? error.message : "Signup failed. Please try again.", invitationToken);
  }
}
