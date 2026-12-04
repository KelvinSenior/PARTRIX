import type { NextResponse } from "next/server";
import { AUTH_COOKIE_OPTIONS } from "@/lib/cookies";
import { signToken } from "@/lib/jwt";
import type { UserRole } from "@/types/auth";

/** Issues a signed session token and sets it on the response. */
export function attachSessionCookie(
  response: NextResponse,
  user: { id: string; email: string; role: UserRole | string; tokenVersion?: number | null },
  options: { remember?: boolean } = {},
) {
  const token = signToken({
    sub: user.id,
    email: user.email,
    role: user.role as UserRole,
    tv: user.tokenVersion ?? 0,
  });
  const { maxAge, ...cookie } = AUTH_COOKIE_OPTIONS;
  // Without "remember me" the cookie ends with the browser session; the token itself still expires.
  response.cookies.set({ ...cookie, ...(options.remember === false ? {} : { maxAge }), value: token });
  return response;
}
