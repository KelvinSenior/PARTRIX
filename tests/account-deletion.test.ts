import { beforeEach, describe, expect, it, vi } from "vitest";

const { prisma, verifyPassword } = vi.hoisted(() => ({
  prisma: {
    $transaction: vi.fn(),
    user: { findUnique: vi.fn(), count: vi.fn(), delete: vi.fn(), deleteMany: vi.fn() },
    organization: { findUnique: vi.fn(), delete: vi.fn() },
    damageReport: { deleteMany: vi.fn() },
    bookingItem: { deleteMany: vi.fn() },
  },
  verifyPassword: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ prisma }));
vi.mock("@/services/auth", () => ({ verifyPassword }));

import { deleteOwnAccount, deleteWorkspace, getDeletionOptions } from "@/services/accountDeletion";

const member = { id: "user-staff", role: "STAFF", organizationId: "org-a", password: "hash" };
const owner = { id: "user-owner", role: "ADMIN", organizationId: "org-a", password: "hash" };
const workspace = { id: "org-a", name: "Harbor Event Rentals", ownerId: "user-owner" };

describe("account deletion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prisma.organization.findUnique.mockResolvedValue(workspace);
    verifyPassword.mockResolvedValue(true);
    prisma.$transaction.mockResolvedValue([]);
  });

  it("lets a member delete their own account after confirming the password", async () => {
    prisma.user.findUnique.mockResolvedValue(member);
    await deleteOwnAccount(member.id, "secret");
    expect(verifyPassword).toHaveBeenCalledWith("secret", "hash");
    expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: member.id } });
  });

  it("refuses a wrong password", async () => {
    prisma.user.findUnique.mockResolvedValue(member);
    verifyPassword.mockResolvedValue(false);
    await expect(deleteOwnAccount(member.id, "nope")).rejects.toThrow("That password is incorrect.");
    expect(prisma.user.delete).not.toHaveBeenCalled();
  });

  it("sends the owner to workspace deletion instead", async () => {
    prisma.user.findUnique.mockResolvedValue(owner);
    await expect(deleteOwnAccount(owner.id, "secret")).rejects.toThrow("Delete the workspace from Settings instead.");
    expect(await getDeletionOptions(owner.id)).toEqual({ canDeleteAccount: false, canDeleteWorkspace: true, workspaceName: workspace.name });
  });

  it("treats the last admin as owner when no owner is recorded", async () => {
    prisma.organization.findUnique.mockResolvedValue({ ...workspace, ownerId: null });
    prisma.user.findUnique.mockResolvedValue(owner);
    prisma.user.count.mockResolvedValue(0);
    expect((await getDeletionOptions(owner.id)).canDeleteWorkspace).toBe(true);

    prisma.user.count.mockResolvedValue(1);
    expect((await getDeletionOptions(owner.id)).canDeleteWorkspace).toBe(false);
  });
});

describe("workspace deletion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prisma.organization.findUnique.mockResolvedValue(workspace);
    verifyPassword.mockResolvedValue(true);
    prisma.$transaction.mockResolvedValue([]);
  });

  it("only the owner can delete the workspace", async () => {
    prisma.user.findUnique.mockResolvedValue(member);
    await expect(deleteWorkspace(member.id, "secret", workspace.name)).rejects.toThrow("Only the workspace owner");
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("requires the exact workspace name", async () => {
    prisma.user.findUnique.mockResolvedValue(owner);
    await expect(deleteWorkspace(owner.id, "secret", "Harbor")).rejects.toThrow("doesn't match");
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("deletes restricted rows, users and then the organization in one transaction", async () => {
    prisma.user.findUnique.mockResolvedValue(owner);
    prisma.damageReport.deleteMany.mockReturnValue("damage");
    prisma.bookingItem.deleteMany.mockReturnValue("items");
    prisma.user.deleteMany.mockReturnValue("users");
    prisma.organization.delete.mockReturnValue("org");

    await deleteWorkspace(owner.id, "secret", "  Harbor Event Rentals ");

    expect(prisma.$transaction).toHaveBeenCalledWith(["damage", "items", "users", "org"]);
    expect(prisma.user.deleteMany).toHaveBeenCalledWith({ where: { organizationId: "org-a" } });
    expect(prisma.organization.delete).toHaveBeenCalledWith({ where: { id: "org-a" } });
  });
});
