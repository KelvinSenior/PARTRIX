/**
 * Base URL for links we send to people (password reset, invitations).
 * Prefer the configured APP_URL so a spoofed Host header can never redirect
 * a reset link to another domain; fall back to the request origin (dev).
 */
export function getAppBaseUrl(request: Request) {
  const configured = process.env.APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  return new URL(request.url).origin;
}
