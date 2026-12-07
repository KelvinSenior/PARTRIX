"use client";

import { useState } from "react";
import Link from "next/link";
import { Building2, Lock, Mail, Phone, User } from "lucide-react";
import AuthInput from "@/components/auth/AuthInput";
import AuthPrimaryButton from "@/components/auth/AuthPrimaryButton";

export default function SignupForm({ initialError, invitationToken }: { initialError?: string; invitationToken?: string }) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [step, setStep] = useState(1);
  const [businessName, setBusinessName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const progress = (step / 4) * 100;

  function goNextStep() {
    setError(null);

    if (step === 1 && ((!invitationToken && !businessName.trim()) || !ownerName.trim())) {
      setError(invitationToken ? "Your name is required." : "Business name and owner name are required.");
      return;
    }

    if (step === 2) {
      if (!email.trim()) {
        setError("Email is required.");
        return;
      }
      const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      if (!isEmailValid) {
        setError("Enter a valid email address.");
        return;
      }
      if (!phone.trim()) {
        setError("Phone number is required.");
        return;
      }
    }

    if (step === 3 && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setStep((current) => Math.min(current + 1, 4));
  }

  function goBackStep() {
    setError(null);
    setStep((current) => Math.max(current - 1, 1));
  }

  return (
    <form
      action="/api/auth/signup"
      method="post"
      onSubmit={() => {
        setError(null);
        setIsSubmitting(true);
      }}
      className="space-y-5"
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
          <span>Step {step} of 4</span>
          <span>{Math.round(progress)}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-300 via-sky-400 to-blue-500 transition-[width] duration-300 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl border border-rose-300/50 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-200">
          {error}
        </p>
      ) : null}

      <input type="hidden" name="name" value={ownerName} />
      <input type="hidden" name="organizationName" value={invitationToken ? "" : businessName} />
      <input type="hidden" name="invitationToken" value={invitationToken ?? ""} />
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="password" value={password} />

      <div key={step} className="animate-step-in space-y-4">
          {step === 1 ? (
            <>
              {invitationToken ? null : (
                <AuthInput
                  label="Business name"
                  icon={Building2}
                  type="text"
                  placeholder="Aurora Event Rentals"
                  value={businessName}
                  onChange={(event) => setBusinessName(event.target.value)}
                  required
                />
              )}
              <AuthInput
                label={invitationToken ? "Your name" : "Owner name"}
                icon={User}
                type="text"
                placeholder="Alex Morgan"
                value={ownerName}
                onChange={(event) => setOwnerName(event.target.value)}
                required
              />
            </>
          ) : null}

          {step === 2 ? (
            <>
              <AuthInput
                label="Work email"
                icon={Mail}
                type="email"
                placeholder="owner@auroraevents.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
              <AuthInput
                label="Phone number"
                icon={Phone}
                type="tel"
                placeholder="+1 555 123 9876"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                required
              />
            </>
          ) : null}

          {step === 3 ? (
            <>
              <AuthInput
                label="Create password"
                icon={Lock}
                type="password"
                placeholder="Enter a strong password"
                hint="Minimum 12 chars, upper/lower, number, special character."
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={12}
                required
              />
              <AuthInput
                label="Confirm password"
                icon={Lock}
                type="password"
                placeholder="Repeat your password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                minLength={12}
                required
              />
            </>
          ) : null}

          {step === 4 ? (
            <div className="rounded-2xl border border-cyan-200/30 bg-cyan-50 p-5 text-center dark:border-cyan-200/20 dark:bg-cyan-400/10">
              <div className="animate-pop mx-auto h-14 w-14 rounded-full bg-gradient-to-br from-cyan-600 to-blue-600 dark:from-cyan-300 dark:to-blue-500" />
              <h3 className="mt-4 text-xl font-semibold text-cyan-700 dark:text-cyan-100">Account details ready</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-zinc-300">
                {invitationToken ? "Your invited account is ready to activate." : "You are one tap away from activating your Partrix workspace."}
              </p>
            </div>
          ) : null}
      </div>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={goBackStep}
          disabled={step === 1 || isSubmitting}
          className="inline-flex h-12 flex-1 items-center justify-center rounded-2xl border border-slate-300 bg-white text-sm font-medium text-slate-700 transition disabled:cursor-not-allowed disabled:opacity-50 dark:border-cyan-200/20 dark:bg-white/5 dark:text-zinc-200"
        >
          Back
        </button>
        {step < 4 ? (
          <button
            type="button"
            onClick={goNextStep}
            className="inline-flex h-12 flex-[1.4] items-center justify-center rounded-2xl border border-cyan-200/40 bg-cyan-50 text-sm font-semibold text-cyan-700 transition hover:bg-cyan-100 dark:border-cyan-200/20 dark:bg-white/10 dark:text-cyan-100 dark:hover:bg-white/15"
          >
            Continue
          </button>
        ) : (
          <div className="flex-[1.4]">
            <AuthPrimaryButton isLoading={isSubmitting} label="Continue" loadingLabel="Creating account..." />
          </div>
        )}
      </div>
      <p className="text-center text-xs leading-5 text-slate-500 dark:text-zinc-400">
        By creating an account you agree to the{" "}
        <Link href="/terms" target="_blank" className="font-medium text-cyan-700 underline-offset-2 hover:underline dark:text-cyan-300">Terms of Service</Link>{" "}
        and{" "}
        <Link href="/privacy" target="_blank" className="font-medium text-cyan-700 underline-offset-2 hover:underline dark:text-cyan-300">Privacy Policy</Link>.
      </p>
    </form>
  );
}
