"use client";

import { useState } from "react";
import { KeyRound, Loader2 } from "lucide-react";
import { appBtnPrimary, appInput } from "@/lib/appStyles";
import { passwordHint } from "@/components/auth/ResetPasswordForm";

export default function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(false);
    if (newPassword !== confirm) {
      setError("The new passwords do not match.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        const fields = body?.details?.fields ?? {};
        throw new Error(fields.newPassword?.[0] || fields.currentPassword?.[0] || body?.message || "Your password could not be changed.");
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirm("");
      setSuccess(true);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const labelClass = "block text-sm font-medium text-slate-700 dark:text-zinc-300";

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {error ? (
        <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-200">{error}</p>
      ) : null}
      {success ? (
        <p role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-100">
          Password changed. You stay signed in here; other devices were signed out.
        </p>
      ) : null}
      <label className={labelClass}>
        Current password
        <input type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className={`${appInput} mt-2`} />
      </label>
      <label className={labelClass}>
        New password
        <input type="password" autoComplete="new-password" required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className={`${appInput} mt-2`} aria-describedby="new-password-hint" />
        <span id="new-password-hint" className="mt-1.5 block text-xs font-normal text-slate-500 dark:text-zinc-400">{passwordHint}</span>
      </label>
      <label className={labelClass}>
        Confirm new password
        <input type="password" autoComplete="new-password" required value={confirm} onChange={(event) => setConfirm(event.target.value)} className={`${appInput} mt-2`} />
      </label>
      <button type="submit" disabled={saving || !currentPassword || !newPassword} className={appBtnPrimary}>
        {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <KeyRound className="h-4 w-4" aria-hidden />}
        {saving ? "Saving..." : "Change password"}
      </button>
    </form>
  );
}
