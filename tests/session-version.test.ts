import { beforeEach, describe, expect, it, vi } from "vitest";

const { prisma, verifyToken } = vi.hoisted(() => ({
  prisma: { user: { findUnique: vi.fn() } },
  verifyToken: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ prisma }));
vi.mock("@/lib/jwt", () => ({ verifyToken }));

import { getCurrentUserFromToken } from "@/services/auth";

const user = {
  id: "user-a",
  email: "a@example.com",
  name: "A",
  role: "ADMIN",
  status: "ACTIVE",
  organizationId: "org-a",
  tokenVersion: 2,
};

describe("session versions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prisma.user.findUnique.mockResolvedValue(user);
  });

  it("accepts a token with the current version", async () => {
    verifyToken.mockReturnValue({ sub: "user-a", tv: 2 });
    await expect(getCurrentUserFromToken("t")).resolves.toMatchObject({ id: "user-a", organizationId: "org-a" });
  });

  it("rejects a token issued before the last password change", async () => {
    verifyToken.mockReturnValue({ sub: "user-a", tv: 1 });
    await expect(getCurrentUserFromToken("t")).resolves.toBeNull();
  });

  it("treats legacy tokens without a version as version 0", async () => {
    prisma.user.findUnique.mockResolvedValue({ ...user, tokenVersion: 0 });
    verifyToken.mockReturnValue({ sub: "user-a" });
    await expect(getCurrentUserFromToken("t")).resolves.not.toBeNull();
  });
});
