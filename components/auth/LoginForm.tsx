"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Lock, Mail } from "lucide-react";
import AuthInput from "@/components/auth/AuthInput";
import AuthPrimaryButton from "@/components/auth/AuthPrimaryButton";
import { isInstalledApp } from "@/lib/native";

export default function LoginForm({ initialError, notice }: { initialError?: string; notice?: string }) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [remember, setRemember] = useState(false);

  // Phones close installed apps (home screen, Android app) in the background, which ends a
  // browser-session sign-in. There, stay signed in unless the person opts out.
  useEffect(() => {
    if (isInstalledApp()) setRemember(true);
  }, []);

  return (
    <form
      action="/api/auth/login"
      method="post"
      onSubmit={() => {
        setError(null);
        setIsSubmitting(true);
      }}
      className="space-y-5"
    >
      {error ? (
        <p role="alert" className="rounded-xl border border-rose-300/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-200">
          {error}
        </p>
      ) : notice ? (
        <p role="status" className="rounded-xl border border-emerald-300/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-100">
          {notice}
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
      />

      <AuthInput
        label="Password"
        icon={Lock}
        name="password"
        type="password"
        required
        autoComplete="current-password"
        placeholder="Enter password"
      />

      <div className="flex items-center justify-between gap-3 text-sm">
        <label className="inline-flex items-center gap-2 text-slate-600 dark:text-zinc-300">
          <input
            type="checkbox"
            name="remember"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
            className="h-4 w-4 rounded border-slate-300 accent-cyan-600"
          />
          Remember me
        </label>
        <Link href="/forgot-password" className="text-cyan-700 transition hover:text-cyan-900 dark:text-cyan-200 dark:hover:text-cyan-100">
          Forgot password?
        </Link>
      </div>

      <AuthPrimaryButton isLoading={isSubmitting} label="Continue" loadingLabel="Signing in..." />
    </form>
  );
}
