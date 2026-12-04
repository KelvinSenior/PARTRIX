"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, MailCheck } from "lucide-react";
import AuthInput from "@/components/auth/AuthInput";
import AuthPrimaryButton from "@/components/auth/AuthPrimaryButton";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ message: string; emailEnabled: boolean; developmentLink?: string } | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        const fieldError = body?.details?.fields?.email?.[0];
        throw new Error(fieldError || body?.message || "We could not start the reset. Please try again.");
      }
      setResult(body);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    return (
      <div className="space-y-5" role="status">
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-300/40 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-100">
          <MailCheck className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <p>{result.message}</p>
        </div>
        {!result.emailEnabled ? (
          <p className="rounded-2xl border border-amber-300/50 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-100">
            Email delivery is not set up for this Partrix installation yet. Ask your workspace admin to create a reset link for you from Settings → Team members.
          </p>
        ) : null}
        {result.developmentLink ? (
          <p className="break-all rounded-2xl border border-cyan-300/40 bg-cyan-50 p-4 text-xs text-cyan-900 dark:border-cyan-400/25 dark:bg-cyan-400/10 dark:text-cyan-100">
            Development only:{" "}
            <Link href={result.developmentLink.replace(/^https?:\/\/[^/]+/, "")} className="font-semibold underline">
              open the reset link
            </Link>
          </p>
        ) : null}
        <Link href="/login" className="block text-center text-sm font-medium text-cyan-700 hover:text-cyan-900 dark:text-cyan-200 dark:hover:text-cyan-100">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {error ? (
        <p role="alert" className="rounded-xl border border-rose-300/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-200">
          {error}
        </p>
      ) : null}
      <AuthInput
        label="Work email"
        icon={Mail}
        name="email"
        type="email"
        required
        autoComplete="email"
        placeholder="you@company.com"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <AuthPrimaryButton isLoading={submitting} label="Send reset link" loadingLabel="Sending..." />
    </form>
  );
}
