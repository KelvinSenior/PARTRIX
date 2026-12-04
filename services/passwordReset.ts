import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { InvalidOperationError, NotFoundError } from "@/lib/domainErrors";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { escapeHtml } from "@/lib/html";
import { hashPassword, verifyPassword } from "@/services/auth";
import { logActivity } from "@/services/audit";

/** Self-service links are short-lived; links an admin hands over last a day. */
export const SELF_SERVICE_RESET_MINUTES = 30;
export const ADMIN_RESET_HOURS = 24;

export function hashResetToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function resetUrl(baseUrl: string, token: string) {
  return `${baseUrl.replace(/\/$/, "")}/reset-password?${new URLSearchParams({ token }).toString()}`;
}

/** Creates a new token for the user and invalidates any earlier unused ones. */
async function issueResetToken(userId: string, lifetimeMs: number) {
  const token = randomBytes(32).toString("hex");
  const now = new Date();
  await prisma.$transaction([
    prisma.passwordResetToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: now } }),
    prisma.passwordResetToken.create({
      data: { userId, tokenHash: hashResetToken(token), expiresAt: new Date(now.getTime() + lifetimeMs) },
    }),
  ]);
  return token;
}

export type ResetRequestResult = {
  /** Whether an email was actually sent (never revealed to the requester). */
  emailSent: boolean;
  /** Only in development when email is not configured, to make testing possible. */
  developmentLink?: string;
};

/**
 * Starts a self-service reset. The caller must give the same response whether
 * or not the account exists, so this never throws for unknown emails.
 */
export async function requestPasswordReset(email: string, baseUrl: string): Promise<ResetRequestResult> {
  const user = await prisma.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: { id: true, email: true, name: true, status: true },
  });
  if (!user || user.status !== "ACTIVE") return { emailSent: false };

  const token = await issueResetToken(user.id, SELF_SERVICE_RESET_MINUTES * 60 * 1000);
  const link = resetUrl(baseUrl, token);

  if (!isEmailConfigured()) {
    console.warn("[password-reset] Email is not configured; reset link was not sent.");
    return { emailSent: false, ...(process.env.NODE_ENV !== "production" ? { developmentLink: link } : {}) };
  }

  await sendEmail({
    to: user.email,
    subject: "Reset your Partrix password",
    html: `
      <div style="font-family:Arial,sans-serif;color:#111827;line-height:1.5;max-width:520px">
        <h2 style="margin:0 0 12px">Reset your password</h2>
        <p>Hi ${escapeHtml(user.name || "there")},</p>
        <p>Someone asked to reset the password for your Partrix account. Use the button below within ${SELF_SERVICE_RESET_MINUTES} minutes.</p>
        <p><a href="${escapeHtml(link)}" style="display:inline-block;background:#0891b2;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:600">Choose a new password</a></p>
        <p style="color:#6b7280;font-size:13px">If you did not ask for this, you can ignore this email; your password will not change.</p>
      </div>
    `,
  });
  return { emailSent: true };
}

/** Lets an admin produce a reset link for a member to pass on (useful while email is not set up). */
export async function createMemberResetLink(memberId: string, baseUrl: string) {
  const admin = await requirePermission("members:manage");
  const member = await prisma.user.findFirst({
    where: { id: memberId, organizationId: admin.organizationId! },
    select: { id: true, email: true },
  });
  if (!member) throw new NotFoundError("Member not found.");

  const token = await issueResetToken(member.id, ADMIN_RESET_HOURS * 60 * 60 * 1000);
  await logActivity({
    organizationId: admin.organizationId!,
    userId: admin.id,
    action: "Create password reset link",
    entity: "User",
    entityId: member.id,
    details: { email: member.email },
    level: "WARNING",
  });

  return { url: resetUrl(baseUrl, token), expiresInHours: ADMIN_RESET_HOURS };
}

/** Returns true when the token exists, is unused and has not expired. */
export async function isResetTokenValid(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return false;
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashResetToken(token) },
    select: { usedAt: true, expiresAt: true },
  });
  return Boolean(record && !record.usedAt && record.expiresAt > new Date());
}

/**
 * Consumes a reset token and sets the new password. Signs the user out
 * everywhere by bumping their session version.
 */
export async function resetPassword(token: string, newPassword: string) {
  const invalid = new InvalidOperationError("This reset link is invalid or has expired. Request a new one.");
  if (!/^[a-f0-9]{64}$/.test(token)) throw invalid;

  const passwordHash = await hashPassword(newPassword);
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const record = await tx.passwordResetToken.findUnique({
      where: { tokenHash: hashResetToken(token) },
      select: { id: true, userId: true, usedAt: true, expiresAt: true, user: { select: { status: true, organizationId: true } } },
    });
    if (!record || record.usedAt || record.expiresAt <= now || record.user.status !== "ACTIVE") throw invalid;

    // Atomic claim: only one request can consume the token.
    const claimed = await tx.passwordResetToken.updateMany({
      where: { id: record.id, usedAt: null },
      data: { usedAt: now },
    });
    if (claimed.count !== 1) throw invalid;

    await tx.passwordResetToken.updateMany({ where: { userId: record.userId, usedAt: null }, data: { usedAt: now } });
    const user = await tx.user.update({
      where: { id: record.userId },
      data: { password: passwordHash, tokenVersion: { increment: 1 } },
      select: { id: true, email: true, organizationId: true },
    });

    if (user.organizationId) {
      await logActivity({
        tx,
        organizationId: user.organizationId,
        userId: user.id,
        action: "Reset password",
        entity: "User",
        entityId: user.id,
        level: "WARNING",
      });
    }
    return { email: user.email };
  });
}

/**
 * Changes the signed-in user's password after checking the current one.
 * Returns the updated user so the caller can issue a fresh session cookie;
 * every other session is signed out.
 */
export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, password: true, status: true },
  });
  if (!user || user.status !== "ACTIVE") throw new NotFoundError("Account not found.");
  if (!(await verifyPassword(currentPassword, user.password))) {
    throw new InvalidOperationError("Your current password is incorrect.");
  }
  if (await verifyPassword(newPassword, user.password)) {
    throw new InvalidOperationError("Choose a password you have not used for this account.");
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: { password: await hashPassword(newPassword), tokenVersion: { increment: 1 } },
    select: { id: true, email: true, role: true, tokenVersion: true, organizationId: true },
  });
  await prisma.passwordResetToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: new Date() } });

  if (updated.organizationId) {
    await logActivity({
      organizationId: updated.organizationId,
      userId: updated.id,
      action: "Change password",
      entity: "User",
      entityId: updated.id,
      level: "INFO",
    });
  }
  return updated;
}
