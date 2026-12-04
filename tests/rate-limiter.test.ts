import { beforeEach, describe, expect, it, vi } from "vitest";

const { prisma } = vi.hoisted(() => ({
  prisma: {
    $queryRaw: vi.fn(),
    rateLimitBucket: { deleteMany: vi.fn() },
  },
}));
vi.mock("@/lib/prisma", () => ({ prisma }));

import { consumeRateLimit, consumeRateLimits, getRequestIp } from "@/lib/rateLimiter";

const policy = { limit: 3, windowSeconds: 60 };

describe("postgres rate limiter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prisma.rateLimitBucket.deleteMany.mockResolvedValue({ count: 0 });
  });

  it("allows requests up to the limit", async () => {
    prisma.$queryRaw.mockResolvedValue([{ count: 3, resetAt: new Date(Date.now() + 30_000) }]);
    await expect(consumeRateLimit("k", policy)).resolves.toMatchObject({ allowed: true, remaining: 0 });
  });

  it("blocks requests over the limit with a retry hint", async () => {
    prisma.$queryRaw.mockResolvedValue([{ count: 4, resetAt: new Date(Date.now() + 30_000) }]);
    const result = await consumeRateLimit("k", policy);
    expect(result.allowed).toBe(false);
    expect(result.retryAfter).toBeGreaterThan(0);
    expect(result.retryAfter).toBeLessThanOrEqual(30);
  });

  it("fails open when storage is unavailable", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    prisma.$queryRaw.mockRejectedValue(new Error("db down"));
    await expect(consumeRateLimit("k", policy)).resolves.toMatchObject({ allowed: true });
  });

  it("returns the first exhausted bucket across several keys", async () => {
    prisma.$queryRaw
      .mockResolvedValueOnce([{ count: 1, resetAt: new Date(Date.now() + 30_000) }])
      .mockResolvedValueOnce([{ count: 9, resetAt: new Date(Date.now() + 30_000) }]);
    const limited = await consumeRateLimits([["a", policy], ["b", policy]]);
    expect(limited?.allowed).toBe(false);
  });

  it("prefers the platform-provided client IP", () => {
    const request = new Request("http://x", { headers: { "x-real-ip": "1.1.1.1", "x-forwarded-for": "9.9.9.9, 1.1.1.1" } });
    expect(getRequestIp(request)).toBe("1.1.1.1");
    expect(getRequestIp(new Request("http://x", { headers: { "x-forwarded-for": "2.2.2.2, 3.3.3.3" } }))).toBe("2.2.2.2");
  });
});
