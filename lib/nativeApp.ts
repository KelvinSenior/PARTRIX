/**
 * Recognises the Partrix Android app. Its WebView appends this marker to the
 * user agent (mobile/capacitor.config.ts → appendUserAgent).
 *
 * Inside the app, web-only upgrade prompts are hidden: Google Play requires
 * digital upgrades bought in an app to use Play Billing, so v1 of the app shows
 * no prices or "upgrade" links. Free workspaces see AdMob ads there instead.
 */
export const NATIVE_APP_UA_MARKER = "PartrixAndroid";

export function isNativeAppUserAgent(userAgent: string | null | undefined) {
  return Boolean(userAgent && userAgent.includes(NATIVE_APP_UA_MARKER));
}
