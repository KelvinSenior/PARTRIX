import { NextResponse } from "next/server";

/**
 * A redirect with a relative Location header ("/dashboard?x=1"). The browser
 * resolves it against the address the user actually used, so it stays on the
 * same site even behind a proxy or in the Android app, where an absolute URL
 * built from request.url can carry an internal host, port or scheme.
 */
export function relativeRedirect(path: string, params?: Record<string, string | null | undefined>, status = 303) {
  if (!path.startsWith("/") || path.startsWith("//")) throw new Error("relativeRedirect needs a same-site path.");
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value) search.set(key, value);
  }
  const query = search.toString();
  return new NextResponse(null, { status, headers: { Location: query ? `${path}?${query}` : path } });
}
