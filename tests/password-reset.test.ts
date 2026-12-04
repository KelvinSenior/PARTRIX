import { beforeEach, describe, expect, it, vi } from "vitest";

const { prisma, tx, requirePermission, sendEmail, isEmailConfigured } = vi.hoisted(() => {
  const tx = {
    passwordResetToken: { findUnique: vi.fn(), updateMany: vi.fn() },
    user: { update: vi.fn() },
  };
  return {
    tx,
    prisma: {
      $transaction: vi.fn(),
      user: { findUnique: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
      passwordResetToken: { updateMany: vi.fn(), create: vi.fn(), findUnique: vi.fn() },
    },
    requirePermission: vi.fn(),
    sendEmail: vi.fn(),
    isEmailConfigured: vi.fn(),
  };
});

vi.mock("@/lib/prisma", () => ({ prisma }));
vi.mock("@/lib/permissions", () => ({ requirePermission }));
vi.mock("@/lib/email", () => ({ sendEmail, isEmailConfigured }));
vi.mock("@/services/audit", () => ({ logActivity: vi.fn() }));
vi.mock("@/services/auth", () => ({
  hashPassword: vi.fn(async (value: string) => `hashed:${value}`),
  verifyPassword: vi.fn(async (value: string, hash: string) => hash === `hashed:${value}`),
}));

import {
  changePassword,
  createMemberResetLink,
  hashResetToken,
  isResetTokenValid,
  requestPasswordReset,
  resetPassword,
} from "@/services/passwordReset";

const TOKEN = "a".repeat(64);

describe("password reset", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prisma.$transaction.mockImplementation(async (input: unknown) =>
      typeof input === "function" ? (input as (client: typeof tx) => unknown)(tx) : Promise.all(input as Promise<unknown>[]),
    );
    prisma.passwordResetToken.updateMany.mockResolvedValue({ count: 0 });
    prisma.passwordResetToken.create.mockResolvedValue({});
  });

  it("gives no hint when the account does not exist", async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(requestPasswordReset("nobody@example.com", "https://app.test")).resolves.toEqual({ emailSent: false });
    expect(prisma.passwordResetToken.create).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("stores only a hash of the token and emails the link", async () => {
    prisma.user.findUnique.mockResolvedValue({ id: "u1", email: "a@example.com", name: "Ama", status: "ACTIVE" });
    isEmailConfigured.mockReturnValue(true);

    await expect(requestPasswordReset("A@Example.com ", "https://app.test/")).resolves.toEqual({ emailSent: true });

    const stored = prisma.passwordResetToken.create.mock.calls[0][0].data;
    expect(stored.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    const html = sendEmail.mock.calls[0][0].html as string;
    const token = /token=([a-f0-9]{64})/.exec(html)?.[1];
    expect(token).toBeDefined();
    expect(hashResetToken(token!)).toBe(stored.tokenHash);
    expect(html).toContain("https://app.test/reset-password?token=");
    expect(prisma.user.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { email: "a@example.com" } }));
  });

  it("returns a development link only when email is not configured outside production", async () => {
    prisma.user.findUnique.mockResolvedValue({ id: "u1", email: "a@example.com", name: null, status: "ACTIVE" });
    isEmailConfigured.mockReturnValue(false);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);

    const result = await requestPasswordReset("a@example.com", "http://localhost:3001");
    expect(result.emailSent).toBe(false);
    expect(result.developmentLink).toMatch(/^http:\/\/localhost:3001\/reset-password\?token=[a-f0-9]{64}$/);
  });

  it("rejects expired, used and malformed tokens", async () => {
    await expect(resetPassword("short", "NewPassw0rd!x")).rejects.toThrow("invalid or has expired");

    tx.passwordResetToken.findUnique.mockResolvedValue({
      id: "t1", userId: "u1", usedAt: null, expiresAt: new Date(Date.now() - 1000), user: { status: "ACTIVE", organizationId: "org" },
    });
    await expect(resetPassword(TOKEN, "NewPassw0rd!x")).rejects.toThrow("invalid or has expired");

    tx.passwordResetToken.findUnique.mockResolvedValue({
      id: "t1", userId: "u1", usedAt: new Date(), expiresAt: new Date(Date.now() + 60_000), user: { status: "ACTIVE", organizationId: "org" },
    });
    await expect(resetPassword(TOKEN, "NewPassw0rd!x")).rejects.toThrow("invalid or has expired");
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it("consumes a valid token once and signs the user out everywhere", async () => {
    tx.passwordResetToken.findUnique.mockResolvedValue({
      id: "t1", userId: "u1", usedAt: null, expiresAt: new Date(Date.now() + 60_000), user: { status: "ACTIVE", organizationId: "org" },
    });
    tx.passwordResetToken.updateMany.mockResolvedValue({ count: 1 });
    tx.user.update.mockResolvedValue({ id: "u1", email: "a@example.com", organizationId: "org" });

    await resetPassword(TOKEN, "NewPassw0rd!x");

    expect(tx.passwordResetToken.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { tokenHash: hashResetToken(TOKEN) } }));
    expect(tx.user.update).toHaveBeenCalledWith(expect.objectContaining({
      data: { password: "hashed:NewPassw0rd!x", tokenVersion: { increment: 1 } },
    }));
  });

  it("fails when a concurrent request already claimed the token", async () => {
    tx.passwordResetToken.findUnique.mockResolvedValue({
      id: "t1", userId: "u1", usedAt: null, expiresAt: new Date(Date.now() + 60_000), user: { status: "ACTIVE", organizationId: "org" },
    });
    tx.passwordResetToken.updateMany.mockResolvedValue({ count: 0 });
    await expect(resetPassword(TOKEN, "NewPassw0rd!x")).rejects.toThrow("invalid or has expired");
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it("validates tokens for the reset page", async () => {
    await expect(isResetTokenValid("nope")).resolves.toBe(false);
    prisma.passwordResetToken.findUnique.mockResolvedValue({ usedAt: null, expiresAt: new Date(Date.now() + 60_000) });
    await expect(isResetTokenValid(TOKEN)).resolves.toBe(true);
  });

  it("only lets admins create links for members of their own workspace", async () => {
    requirePermission.mockResolvedValue({ id: "admin", organizationId: "org-a" });
    prisma.user.findFirst.mockResolvedValue(null);
    await expect(createMemberResetLink("other-user", "https://app.test")).rejects.toThrow("Member not found.");
    expect(prisma.user.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "other-user", organizationId: "org-a" } }));
  });
});

describe("change password", () => {
  beforeEach(() => vi.clearAllMocks());

  it("requires the current password", async () => {
    prisma.user.findUnique.mockResolvedValue({ id: "u1", password: "hashed:OldPassw0rd!x", status: "ACTIVE" });
    await expect(changePassword("u1", "wrong", "NewPassw0rd!x")).rejects.toThrow("current password is incorrect");
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it("rejects reusing the same password", async () => {
    prisma.user.findUnique.mockResolvedValue({ id: "u1", password: "hashed:OldPassw0rd!x", status: "ACTIVE" });
    await expect(changePassword("u1", "OldPassw0rd!x", "OldPassw0rd!x")).rejects.toThrow("have not used");
  });

  it("updates the hash and bumps the session version", async () => {
    prisma.user.findUnique.mockResolvedValue({ id: "u1", password: "hashed:OldPassw0rd!x", status: "ACTIVE" });
    prisma.user.update.mockResolvedValue({ id: "u1", email: "a@example.com", role: "ADMIN", tokenVersion: 3, organizationId: null });
    prisma.passwordResetToken.updateMany.mockResolvedValue({ count: 0 });

    const updated = await changePassword("u1", "OldPassw0rd!x", "NewPassw0rd!x");
    expect(updated.tokenVersion).toBe(3);
    expect(prisma.user.update).toHaveBeenCalledWith(expect.objectContaining({
      data: { password: "hashed:NewPassw0rd!x", tokenVersion: { increment: 1 } },
    }));
  });
});
