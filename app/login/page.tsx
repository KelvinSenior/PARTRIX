import LoginForm from "@/components/auth/LoginForm";
import AuthShell from "@/components/auth/AuthShell";
import Link from "next/link";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; reset?: string }>;
}) {
  const params = await searchParams;

  return (
    <AuthShell
      title="Welcome to Partrix"
      subtitle="The Operating System for Rental Businesses"
      cardTitle="Welcome back"
      cardSubtitle="Continue to your operational dashboard."
      footer={
        <div className="space-y-3">
          <div className="flex items-center gap-3 text-slate-400 dark:text-slate-500">
            <span className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
            <span className="text-xs font-medium">New to Partrix?</span>
            <span className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
          </div>
          <Link href="/signup" className="inline-flex w-full justify-center rounded-xl border border-slate-300 bg-white px-4 py-3 font-medium text-slate-800 transition hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-white dark:hover:bg-white/10">
            Create account
          </Link>
        </div>
      }
    >
        <LoginForm initialError={params.error} notice={params.reset ? "Your password was changed. Sign in with your new password." : undefined} />
    </AuthShell>
  );
}
