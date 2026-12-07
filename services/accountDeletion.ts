import { prisma } from "@/lib/prisma";
import { ForbiddenError, InvalidOperationError, NotFoundError } from "@/lib/domainErrors";
import { verifyPassword } from "@/services/auth";

type DeletionContext = {
  user: { id: string; role: string; organizationId: string | null; password: string };
  organization: { id: string; name: string; ownerId: string | null } | null;
  /** True when this user must delete the workspace rather than just their account. */
  ownsWorkspace: boolean;
};

/**
 * The workspace owner is Organization.ownerId. Older workspaces may have no
 * owner recorded; there, the last remaining admin is treated as the owner.
 */
async function loadContext(userId: string): Promise<DeletionContext> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, organizationId: true, password: true },
  });
  if (!user) throw new NotFoundError("Account not found.");

  const organization = user.organizationId
    ? await prisma.organization.findUnique({ where: { id: user.organizationId }, select: { id: true, name: true, ownerId: true } })
    : null;

  let ownsWorkspace = false;
  if (organization) {
    if (organization.ownerId) {
      ownsWorkspace = organization.ownerId === user.id;
    } else if (user.role === "ADMIN") {
      const otherAdmins = await prisma.user.count({ where: { organizationId: organization.id, role: "ADMIN", id: { not: user.id } } });
      ownsWorkspace = otherAdmins === 0;
    }
  }
  return { user, organization, ownsWorkspace };
}

async function checkPassword(password: string, hash: string) {
  if (!(await verifyPassword(password, hash))) {
    throw new InvalidOperationError("That password is incorrect.");
  }
}

/** What the signed-in user is allowed to delete, for the UI. */
export async function getDeletionOptions(userId: string) {
  const { organization, ownsWorkspace } = await loadContext(userId);
  return {
    canDeleteAccount: !ownsWorkspace,
    canDeleteWorkspace: ownsWorkspace,
    workspaceName: organization?.name ?? null,
  };
}

/**
 * Deletes the user's own login. Business records they created stay with the
 * workspace (their links are cleared by the database's ON DELETE SET NULL).
 */
export async function deleteOwnAccount(userId: string, password: string) {
  const { user, ownsWorkspace } = await loadContext(userId);
  if (ownsWorkspace) {
    throw new ForbiddenError("You own this workspace. Delete the workspace from Settings instead.");
  }
  await checkPassword(password, user.password);

  await prisma.user.delete({ where: { id: user.id } });
  console.info(`[account] User ${user.id} deleted their account.`);
}

/**
 * Permanently deletes the workspace and every record in it, including all
 * member accounts. Only the owner can do this, after confirming the name and password.
 */
export async function deleteWorkspace(userId: string, password: string, confirmName: string) {
  const { user, organization, ownsWorkspace } = await loadContext(userId);
  if (!organization) throw new NotFoundError("Workspace not found.");
  if (!ownsWorkspace) throw new ForbiddenError("Only the workspace owner can delete the workspace.");
  if (confirmName.trim() !== organization.name.trim()) {
    throw new InvalidOperationError("The workspace name doesn't match. Type it exactly as shown.");
  }
  await checkPassword(password, user.password);

  const organizationId = organization.id;
  await prisma.$transaction([
    // These reference inventory items with ON DELETE RESTRICT, so they go first.
    prisma.damageReport.deleteMany({ where: { organizationId } }),
    prisma.bookingItem.deleteMany({ where: { organizationId } }),
    // Users only lose their workspace link on cascade; delete the accounts themselves.
    prisma.user.deleteMany({ where: { organizationId } }),
    // Everything else belongs to the organization and cascades.
    prisma.organization.delete({ where: { id: organizationId } }),
  ]);
  console.info(`[account] Workspace ${organizationId} deleted by its owner ${user.id}.`);
}
