"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertTriangle, Loader2 } from "lucide-react";
import { appBtnDangerSolid, appCard, appInput, appLabel } from "@/lib/appStyles";
import { useConfirm } from "@/components/ui/ConfirmDialog";

export default function DeleteAccountCard({ canDeleteAccount, workspaceName }: { canDeleteAccount: boolean; workspaceName: string | null }) {
  const confirmDialog = useConfirm();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!password) {
      setError("Enter your password to confirm.");
      return;
    }
    const ok = await confirmDialog({
      title: "Delete your account?",
      description: "You'll be signed out and won't be able to sign in again. Records you created stay with the business.",
      confirmLabel: "Delete my account",
      tone: "danger",
    });
    if (!ok) return;

    setBusy(true);
    try {
      const response = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.details?.fields?.password?.[0] || body?.message || "Your account could not be deleted.");
      window.location.assign("/");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Your account could not be deleted.");
      setBusy(false);
    }
  }

  return (
    <section id="delete-account" aria-labelledby="delete-account-heading" className={`${appCard} scroll-mt-24 border-rose-200 dark:border-rose-400/20`}>
      <h2 id="delete-account-heading" className="flex items-center gap-2 text-lg font-semibold text-slate-900 dark:text-white">
        <AlertTriangle className="h-5 w-5 text-rose-600 dark:text-rose-400" aria-hidden />
        Delete account
      </h2>

      {canDeleteAccount ? (
        <>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Permanently remove your login. Bookings, payments and other records you created stay in {workspaceName ? <strong>{workspaceName}</strong> : "the workspace"}.
          </p>
          <form onSubmit={submit} noValidate className="mt-5 flex max-w-md flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor="delete-account-password" className={`${appLabel} mb-1.5`}>Password</label>
              <input
                id="delete-account-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (error) setError(null);
                }}
                className={appInput}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "delete-account-error" : undefined}
              />
            </div>
            <button type="submit" disabled={busy} className={appBtnDangerSolid}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              {busy ? "Deleting…" : "Delete account"}
            </button>
          </form>
          {error ? <p id="delete-account-error" role="alert" className="mt-2 text-sm font-medium text-rose-600 dark:text-rose-300">{error}</p> : null}
        </>
      ) : (
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          You own {workspaceName ? <strong>{workspaceName}</strong> : "this workspace"}, so your account can only be removed together with the
          workspace. You can do that in <Link href="/settings#danger" className="font-medium text-cyan-700 hover:underline dark:text-cyan-300">Settings → Delete workspace</Link>.
        </p>
      )}
    </section>
  );
}
