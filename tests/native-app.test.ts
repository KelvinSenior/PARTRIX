import { describe, expect, it } from "vitest";
import { isNativeAppUserAgent, NATIVE_APP_UA_MARKER } from "@/lib/nativeApp";
import { relativeRedirect } from "@/lib/redirect";
import { PRO_PRICE, PRO_SAVING_PERCENT, formatProPrice } from "@/lib/plans";

describe("isNativeAppUserAgent", () => {
  it("recognises the Android app's user agent marker", () => {
    expect(isNativeAppUserAgent(`Mozilla/5.0 (Linux; Android 16) Chrome/140 Mobile Safari/537.36 ${NATIVE_APP_UA_MARKER}/1`)).toBe(true);
  });

  it("treats ordinary browsers and missing headers as the web", () => {
    expect(isNativeAppUserAgent("Mozilla/5.0 (Linux; Android 16) Chrome/140 Mobile Safari/537.36")).toBe(false);
    expect(isNativeAppUserAgent(null)).toBe(false);
    expect(isNativeAppUserAgent(undefined)).toBe(false);
  });
});

describe("relativeRedirect", () => {
  it("sends a relative Location so the browser keeps its own host and scheme", () => {
    const response = relativeRedirect("/dashboard");
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/dashboard");
  });

  it("encodes query parameters and skips empty ones", () => {
    const response = relativeRedirect("/signup", { error: "Email & password required", invite: null });
    expect(response.headers.get("location")).toBe("/signup?error=Email+%26+password+required");
  });

  it("keeps a #hash after the query", () => {
    expect(relativeRedirect("/settings#plan", { billing: "success" }).headers.get("location")).toBe("/settings?billing=success#plan");
  });

  it("refuses absolute and protocol-relative targets", () => {
    expect(() => relativeRedirect("https://evil.example/")).toThrow();
    expect(() => relativeRedirect("//evil.example/")).toThrow();
  });
});

describe("Pro price", () => {
  it("shows a launch price below the regular price", () => {
    expect(PRO_PRICE.launch).toBeLessThan(PRO_PRICE.regular);
    expect(formatProPrice(PRO_PRICE.launch)).toBe("$37");
    expect(formatProPrice(PRO_PRICE.regular)).toBe("$59");
    expect(PRO_SAVING_PERCENT).toBe(37);
  });
});
