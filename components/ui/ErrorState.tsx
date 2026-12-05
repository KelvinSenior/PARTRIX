import Link from "next/link";
import type { ReactNode } from "react";
import { AlertTriangle, SearchX } from "lucide-react";
import { appBtnPrimary, appBtnSecondary } from "@/lib/appStyles";

/** Full-page message for errors and missing pages, consistent in light and dark mode. */
export default function ErrorState({
  title,
  description,
  code,
  onRetry,
  variant = "error",
  extra,
}: {
  title: string;
  description: string;
  code?: string;
  onRetry?: () => void;
  variant?: "error" | "not-found";
  extra?: ReactNode;
}) {
  const Icon = variant === "not-found" ? SearchX : AlertTriangle;
  return (
    <main className="-mx-4 flex min-h-[100dvh] items-center justify-center bg-[var(--app-bg)] px-4 py-16 md:-mx-6 lg:-mx-8">
      <div className="w-full max-w-md text-center">
        <span className={`mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full ${variant === "not-found" ? "bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-300" : "bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300"}`}>
          <Icon className="h-7 w-7" aria-hidden />
        </span>
        {code ? <p className="mt-6 text-sm font-semibold text-cyan-700 dark:text-cyan-300">{code}</p> : null}
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{title}</h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{description}</p>
        {extra}
        <div className="mt-8 flex flex-col-reverse justify-center gap-2 sm:flex-row">
          <Link href="/dashboard" className={appBtnSecondary}>Go to overview</Link>
          {onRetry ? (
            <button type="button" onClick={onRetry} className={appBtnPrimary}>Try again</button>
          ) : null}
        </div>
      </div>
    </main>
  );
}
