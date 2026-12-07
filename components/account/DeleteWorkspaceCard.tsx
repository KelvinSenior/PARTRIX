"use client";

import { useState, type FormEvent } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { appBtnDangerSolid, appCard, appInput, appLabel } from "@/lib/appStyles";
import { useConfirm } from "@/components/ui/ConfirmDialog";

export default function DeleteWorkspaceCard({ workspaceName }: { workspaceName: string }) {
  const confirmDialog = useConfirm();
  const [confirmName, setConfirmName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const nameMatches = confirmName.trim() === workspaceName.trim();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!nameMatches) {
      setError("Type the workspace name exactly as shown.");
      return;
    }
    if (!password) {
      setError("Enter your password to confirm.");
      return;
    }
    const ok = await confirmDialog({
      title: `Delete ${workspaceName} for good?`,
      description: "Every booking, customer, item, payment and team member account will be permanently deleted. This can't be undone.",
      confirmLabel: "Delete workspace",
      tone: "danger",
    });
    if (!ok) return;

    setBusy(true);
    try {
      const response = await fetch("/api/organization/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, confirmName }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.message || "The workspace could not be deleted.");
      window.location.assign("/");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "The workspace could not be deleted.");
      setBusy(false);
    }
  }

  return (
    <section id="danger" aria-labelledby="danger-heading" className={`${appCard} scroll-mt-24 border-rose-200 dark:border-rose-400/20`}>
      <h2 id="danger-heading" className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
        <AlertTriangle className="h-5 w-5 text-rose-600 dark:text-rose-400" aria-hidden />
        Delete workspace
      </h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Permanently delete <strong>{workspaceName}</strong>, every record in it and every team member&apos;s account, including yours.
        Download invoices and export payments and expenses first if you need them.
      </p>

      <form onSubmit={submit} noValidate className="mt-5 grid max-w-2xl gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="delete-workspace-name" className={`${appLabel} mb-1.5`}>
            Type <span className="font-semibold text-slate-900 dark:text-white">{workspaceName}</span> to confirm
          </label>
          <input
            id="delete-workspace-name"
            value={confirmName}
            onChange={(event) => {
              setConfirmName(event.target.value);
              if (error) setError(null);
            }}
            autoComplete="off"
            spellCheck={false}
            className={appInput}
          />
        </div>
        <div>
          <label htmlFor="delete-workspace-password" className={`${appLabel} mb-1.5`}>Your password</label>
          <input
            id="delete-workspace-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              if (error) setError(null);
            }}
            className={appInput}
          />
        </div>
        <div className="sm:col-span-2">
          <button type="submit" disabled={busy || !nameMatches || !password} className={appBtnDangerSolid}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            {busy ? "Deleting…" : "Delete this workspace"}
          </button>
          {error ? <p role="alert" className="mt-2 text-sm font-medium text-rose-600 dark:text-rose-300">{error}</p> : null}
        </div>
      </form>
    </section>
  );
}
