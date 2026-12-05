"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Check, Copy, KeyRound, Link2, Loader2, Mail, UserMinus, UserPlus, X } from "lucide-react";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import StatusBadge from "@/components/ui/StatusBadge";
import { toastError, toastSuccess } from "@/components/ui/Toast";
import { appAlertError, appAlertInfo, appBtnDanger, appBtnGhost, appBtnPrimary, appBtnSecondary, appInput, appLabel, appMuted } from "@/lib/appStyles";
import { formatDate } from "@/lib/branding";
import type { SettingsDTO } from "@/types/settings";

type MemberRole = "ADMIN" | "MANAGER" | "STAFF";
type InviteRole = "MANAGER" | "STAFF";

type TeamMember = {
  id: string;
  name: string | null;
  email: string;
  role: MemberRole;
  status: string;
  createdAt: string;
};

type TeamInvitation = {
  id: string;
  email: string;
  role: InviteRole;
  status: "PENDING" | "EXPIRED" | "REVOKED" | "ACCEPTED" | string;
  createdAt: string;
  expiresAt: string;
};

type SharedLink = { kind: "invite" | "reset"; email: string; url: string; note: string };

const roleLabel: Record<MemberRole, string> = { ADMIN: "Admin", MANAGER: "Manager", STAFF: "Staff" };
const roleHelp = "Managers handle bookings, stock, customers and money. Staff work on bookings, deliveries and returns.";

function initials(name: string | null, email: string) {
  const source = (name || email).trim();
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

function Avatar({ name, email }: { name: string | null; email: string }) {
  return (
    <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-200">
      {initials(name, email)}
    </span>
  );
}

function SectionHeading({ title, count }: { title: string; count?: number }) {
  return (
    <div className="flex items-center gap-2">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
      {typeof count === "number" ? (
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-white/10 dark:text-slate-300">{count}</span>
      ) : null}
    </div>
  );
}

function RowSkeleton() {
  return (
    <div className="flex items-center gap-3 py-3" aria-hidden>
      <span className="h-9 w-9 animate-pulse rounded-full bg-slate-200 dark:bg-white/10" />
      <div className="flex-1 space-y-2">
        <span className="block h-3 w-40 animate-pulse rounded bg-slate-200 dark:bg-white/10" />
        <span className="block h-3 w-56 animate-pulse rounded bg-slate-100 dark:bg-white/5" />
      </div>
    </div>
  );
}

export default function TeamMembersPanel({
  canManageMembers,
  currentUserId,
  settings,
}: {
  canManageMembers: boolean;
  currentUserId: string;
  settings: SettingsDTO;
}) {
  const confirmDialog = useConfirm();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [invitations, setInvitations] = useState<TeamInvitation[]>([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<InviteRole>("STAFF");
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [sharedLink, setSharedLink] = useState<SharedLink | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [actionBusy, setActionBusy] = useState<string | null>(null);

  const loadTeamData = useCallback(async () => {
    setLoadError(null);
    try {
      const [membersResponse, invitationsResponse] = await Promise.all([
        fetch("/api/organization/members", { cache: "no-store" }),
        fetch("/api/organization/invitations", { cache: "no-store" }),
      ]);
      const membersPayload = await membersResponse.json().catch(() => null);
      const invitationsPayload = await invitationsResponse.json().catch(() => null);
      if (!membersResponse.ok || !invitationsResponse.ok) {
        throw new Error(membersPayload?.message || invitationsPayload?.message || "The team could not be loaded.");
      }
      setMembers(Array.isArray(membersPayload?.members) ? membersPayload.members : []);
      setInvitations(Array.isArray(invitationsPayload?.invitations) ? invitationsPayload.invitations : []);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "The team could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!canManageMembers) {
      setLoading(false);
      return;
    }
    void loadTeamData();
  }, [canManageMembers, loadTeamData]);

  // The API returns every invitation ever sent; only unanswered ones are "open".
  const openInvitations = useMemo(
    () => invitations.filter((invitation) => invitation.status === "PENDING" || invitation.status === "EXPIRED"),
    [invitations],
  );
  const pastInvitations = useMemo(
    () => invitations.filter((invitation) => invitation.status === "ACCEPTED" || invitation.status === "REVOKED").slice(0, 20),
    [invitations],
  );

  function showLink(link: SharedLink) {
    setSharedLink(link);
    setCopied(false);
  }

  async function copyLink() {
    if (!sharedLink) return;
    try {
      await navigator.clipboard.writeText(sharedLink.url);
      setCopied(true);
    } catch {
      toastError("Couldn't copy automatically. Select the link and copy it.");
    }
  }

  async function createInvite(email: string, role: InviteRole) {
    const response = await fetch("/api/organization/invitations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, role }),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const fieldMessage = payload?.details?.fields?.email?.[0];
      throw new Error(fieldMessage || payload?.message || "The invitation could not be created.");
    }
    return payload?.invitation?.inviteUrl ? `${window.location.origin}${payload.invitation.inviteUrl}` : null;
  }

  async function submitInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = inviteEmail.trim();
    setInviteError(null);
    if (!email) {
      setInviteError("Enter your teammate's email address.");
      return;
    }

    setSending(true);
    try {
      const url = await createInvite(email, inviteRole);
      setInviteEmail("");
      setInviteRole("STAFF");
      if (url) showLink({ kind: "invite", email, url, note: "Send this link to your teammate. It works once and expires in 7 days." });
      toastSuccess("Invitation created.");
      await loadTeamData();
    } catch (error) {
      setInviteError(error instanceof Error ? error.message : "The invitation could not be created.");
    } finally {
      setSending(false);
    }
  }

  async function regenerateInvite(invitation: TeamInvitation) {
    setActionBusy(`renew:${invitation.id}`);
    try {
      // Creating a new invitation for the same email replaces (revokes) the old link.
      const url = await createInvite(invitation.email, invitation.role);
      if (url) showLink({ kind: "invite", email: invitation.email, url, note: "The previous link no longer works. This one expires in 7 days." });
      toastSuccess("New invite link created.");
      await loadTeamData();
    } catch (error) {
      toastError(error instanceof Error ? error.message : "A new link could not be created.");
    } finally {
      setActionBusy(null);
    }
  }

  async function revokeInvitation(invitation: TeamInvitation) {
    const ok = await confirmDialog({
      title: "Revoke this invitation?",
      description: `${invitation.email} won't be able to join with the link they were sent.`,
      confirmLabel: "Revoke invitation",
      tone: "danger",
    });
    if (!ok) return;

    setActionBusy(`revoke:${invitation.id}`);
    try {
      const response = await fetch(`/api/organization/invitations/${invitation.id}`, { method: "DELETE" });
      const payload = await response.json().catch(() => null);
      // 404 means it was already revoked or accepted elsewhere; refresh to show the real state.
      if (!response.ok && response.status !== 404) throw new Error(payload?.message || "The invitation could not be revoked.");
      setInvitations((current) => current.map((item) => (item.id === invitation.id ? { ...item, status: "REVOKED" } : item)));
      if (sharedLink?.kind === "invite" && sharedLink.email === invitation.email) setSharedLink(null);
      toastSuccess("Invitation revoked.");
      await loadTeamData();
    } catch (error) {
      toastError(error instanceof Error ? error.message : "The invitation could not be revoked.");
    } finally {
      setActionBusy(null);
    }
  }

  async function updateRole(member: TeamMember, role: MemberRole) {
    if (role === member.role) return;
    setActionBusy(`role:${member.id}`);
    try {
      const response = await fetch(`/api/organization/members/${member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.message || "The role could not be changed.");
      setMembers((current) => current.map((item) => (item.id === member.id ? { ...item, role } : item)));
      toastSuccess(`${member.name || member.email} is now ${roleLabel[role].toLowerCase()}.`);
    } catch (error) {
      toastError(error instanceof Error ? error.message : "The role could not be changed.");
    } finally {
      setActionBusy(null);
    }
  }

  async function removeMember(member: TeamMember) {
    const ok = await confirmDialog({
      title: `Remove ${member.name || member.email}?`,
      description: "They lose access to this workspace immediately. Their past activity stays in the log.",
      confirmLabel: "Remove member",
      tone: "danger",
    });
    if (!ok) return;

    setActionBusy(`remove:${member.id}`);
    try {
      const response = await fetch(`/api/organization/members/${member.id}`, { method: "DELETE" });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.message || "The member could not be removed.");
      setMembers((current) => current.filter((item) => item.id !== member.id));
      toastSuccess("Member removed.");
    } catch (error) {
      toastError(error instanceof Error ? error.message : "The member could not be removed.");
    } finally {
      setActionBusy(null);
    }
  }

  async function createResetLink(member: TeamMember) {
    setActionBusy(`reset:${member.id}`);
    try {
      const response = await fetch(`/api/organization/members/${member.id}/reset-link`, { method: "POST" });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.url) throw new Error(payload?.message || "A reset link could not be created.");
      showLink({
        kind: "reset",
        email: member.email,
        url: payload.url,
        note: `Share it privately. It works once and expires in ${payload.expiresInHours ?? 24} hours.`,
      });
    } catch (error) {
      toastError(error instanceof Error ? error.message : "A reset link could not be created.");
    } finally {
      setActionBusy(null);
    }
  }

  if (!canManageMembers) {
    return <p className={`${appAlertInfo} mt-5`}>Only workspace administrators can manage the team.</p>;
  }

  const busy = actionBusy !== null;

  return (
    <div className="mt-5 space-y-6">
      {/* Invite */}
      <form onSubmit={submitInvite} noValidate className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/[0.03]">
        <div className="flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Invite a teammate</h3>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_160px_auto] sm:items-end">
          <div>
            <label htmlFor="invite-email" className={`${appLabel} mb-1.5`}>Email</label>
            <input
              id="invite-email"
              type="email"
              autoComplete="off"
              value={inviteEmail}
              onChange={(event) => {
                setInviteEmail(event.target.value);
                if (inviteError) setInviteError(null);
              }}
              placeholder="teammate@company.com"
              className={`${appInput} ${inviteError ? "border-rose-400 dark:border-rose-400/60" : ""}`}
              aria-invalid={inviteError ? true : undefined}
              aria-describedby={inviteError ? "invite-error" : "invite-help"}
            />
          </div>
          <div>
            <label htmlFor="invite-role" className={`${appLabel} mb-1.5`}>Role</label>
            <select id="invite-role" value={inviteRole} onChange={(event) => setInviteRole(event.target.value as InviteRole)} className={appInput}>
              <option value="STAFF">Staff</option>
              <option value="MANAGER">Manager</option>
            </select>
          </div>
          <button type="submit" disabled={sending} className={appBtnPrimary}>
            {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Mail className="h-4 w-4" aria-hidden />}
            {sending ? "Creating…" : "Create invite"}
          </button>
        </div>
        {inviteError ? (
          <p id="invite-error" role="alert" className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-300">{inviteError}</p>
        ) : (
          <p id="invite-help" className="mt-2 text-xs text-slate-500 dark:text-slate-400">{roleHelp} You&apos;ll get a link to send them.</p>
        )}
      </form>

      {/* Link to share (invite or password reset) */}
      {sharedLink ? (
        <div
          role="status"
          className={`rounded-xl border p-4 ${
            sharedLink.kind === "invite"
              ? "border-cyan-200 bg-cyan-50 dark:border-cyan-400/30 dark:bg-cyan-500/10"
              : "border-amber-200 bg-amber-50 dark:border-amber-400/30 dark:bg-amber-500/10"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {sharedLink.kind === "invite" ? `Invite link for ${sharedLink.email}` : `Password reset link for ${sharedLink.email}`}
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{sharedLink.note}</p>
            </div>
            <button type="button" onClick={() => setSharedLink(null)} className={`${appBtnGhost} -mr-2 -mt-2 px-2`} aria-label="Dismiss link">
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              readOnly
              value={sharedLink.url}
              onFocus={(event) => event.currentTarget.select()}
              className={`${appInput} font-mono text-xs`}
              aria-label={sharedLink.kind === "invite" ? "Invite link" : "Reset link"}
            />
            <button type="button" onClick={() => void copyLink()} className={`${appBtnSecondary} shrink-0`}>
              {copied ? <Check className="h-4 w-4 text-emerald-600" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
              {copied ? "Copied" : "Copy link"}
            </button>
          </div>
        </div>
      ) : null}

      {loadError ? (
        <div role="alert" className={`${appAlertError} flex flex-wrap items-center justify-between gap-3`}>
          <span>{loadError}</span>
          <button type="button" onClick={() => { setLoading(true); void loadTeamData(); }} className={appBtnSecondary}>Try again</button>
        </div>
      ) : null}

      {/* Members */}
      <div>
        <SectionHeading title="Members" count={loading ? undefined : members.length} />
        <ul className="mt-2 divide-y divide-slate-100 dark:divide-white/5">
          {loading ? (
            <>
              <li><RowSkeleton /></li>
              <li><RowSkeleton /></li>
            </>
          ) : members.length === 0 ? (
            <li className={`${appMuted} py-3`}>No members yet.</li>
          ) : (
            members.map((member) => {
              const isSelf = member.id === currentUserId;
              const isAdmin = member.role === "ADMIN";
              return (
                <li key={member.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={member.name} email={member.email} />
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900 dark:text-white">
                        <span className="truncate">{member.name || member.email}</span>
                        {isSelf ? <span className="text-xs font-normal text-slate-500 dark:text-slate-400">(you)</span> : null}
                        {member.status && member.status !== "ACTIVE" ? <StatusBadge status={member.status} size="sm" /> : null}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {member.name ? `${member.email} · ` : ""}Joined {formatDate(member.createdAt, settings)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pl-12 sm:pl-0">
                    {isAdmin || isSelf ? (
                      <StatusBadge status={member.role} label={roleLabel[member.role]} tone={isAdmin ? "accent" : "neutral"} />
                    ) : (
                      <select
                        value={member.role}
                        onChange={(event) => void updateRole(member, event.target.value as MemberRole)}
                        className={`${appInput} !h-10 !w-32`}
                        aria-label={`Role for ${member.name || member.email}`}
                        disabled={busy}
                      >
                        <option value="MANAGER">Manager</option>
                        <option value="STAFF">Staff</option>
                      </select>
                    )}
                    {!isAdmin && !isSelf ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void createResetLink(member)}
                          className={appBtnSecondary}
                          disabled={busy}
                          title="Create a one-time link they can use to set a new password"
                        >
                          {actionBusy === `reset:${member.id}` ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <KeyRound className="h-4 w-4" aria-hidden />}
                          <span className="hidden md:inline">Reset password</span>
                          <span className="md:hidden">Reset</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeMember(member)}
                          className={`${appBtnDanger} px-3`}
                          disabled={busy}
                          aria-label={`Remove ${member.name || member.email}`}
                          title="Remove from workspace"
                        >
                          {actionBusy === `remove:${member.id}` ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <UserMinus className="h-4 w-4" aria-hidden />}
                        </button>
                      </>
                    ) : null}
                  </div>
                </li>
              );
            })
          )}
        </ul>
      </div>

      {/* Open invitations */}
      <div>
        <SectionHeading title="Pending invitations" count={loading ? undefined : openInvitations.length} />
        <ul className="mt-2 divide-y divide-slate-100 dark:divide-white/5">
          {loading ? (
            <li><RowSkeleton /></li>
          ) : openInvitations.length === 0 ? (
            <li className={`${appMuted} py-3`}>No pending invitations.</li>
          ) : (
            openInvitations.map((invitation) => {
              const expired = invitation.status === "EXPIRED";
              return (
                <li key={invitation.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={null} email={invitation.email} />
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900 dark:text-white">
                        <span className="truncate">{invitation.email}</span>
                        <StatusBadge status={invitation.status} size="sm" />
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {roleLabel[invitation.role]} · Sent {formatDate(invitation.createdAt, settings)} ·{" "}
                        {expired ? `Expired ${formatDate(invitation.expiresAt, settings)}` : `Expires ${formatDate(invitation.expiresAt, settings)}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 pl-12 sm:pl-0">
                    <button type="button" onClick={() => void regenerateInvite(invitation)} className={appBtnSecondary} disabled={busy} title="Replace the link with a fresh one">
                      {actionBusy === `renew:${invitation.id}` ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Link2 className="h-4 w-4" aria-hidden />}
                      New link
                    </button>
                    <button type="button" onClick={() => void revokeInvitation(invitation)} className={appBtnDanger} disabled={busy}>
                      {actionBusy === `revoke:${invitation.id}` ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
                      Revoke
                    </button>
                  </div>
                </li>
              );
            })
          )}
        </ul>
      </div>

      {/* History */}
      {!loading && pastInvitations.length > 0 ? (
        <details className="group rounded-xl border border-slate-200 dark:border-white/10">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 [&::-webkit-details-marker]:hidden">
            Past invitations ({pastInvitations.length})
            <span className="text-xs text-slate-500 group-open:hidden dark:text-slate-400">Show</span>
            <span className="hidden text-xs text-slate-500 group-open:inline dark:text-slate-400">Hide</span>
          </summary>
          <ul className="divide-y divide-slate-100 border-t border-slate-100 px-4 dark:divide-white/5 dark:border-white/5">
            {pastInvitations.map((invitation) => (
              <li key={invitation.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="min-w-0 truncate text-slate-700 dark:text-slate-300">
                  {invitation.email}
                  <span className="text-xs text-slate-500 dark:text-slate-400"> · {roleLabel[invitation.role]} · {formatDate(invitation.createdAt, settings)}</span>
                </span>
                <StatusBadge status={invitation.status} size="sm" />
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
