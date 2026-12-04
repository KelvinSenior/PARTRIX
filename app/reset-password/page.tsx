import type { Metadata } from "next";
import Link from "next/link";
import AuthShell from "@/components/auth/AuthShell";
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";
import { isResetTokenValid } from "@/services/passwordReset";

export const metadata: Metadata = { title: "Choose a new password | Partrix", robots: { index: false }, referrer: "no-referrer" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const valid = await isResetTokenValid(token);

  return (
    <AuthShell
      title="Choose a new password"
      subtitle="You will be signed out of every other device."
      cardTitle={valid ? "New password" : "Link expired"}
      cardSubtitle={valid ? "Pick something you have not used before." : "This reset link is invalid, already used, or has expired."}
      footer={
        <Link href="/login" className="font-medium text-cyan-700 hover:text-cyan-900 dark:text-cyan-200 dark:hover:text-cyan-100">
          Back to sign in
        </Link>
      }
    >
      {valid ? (
        <ResetPasswordForm token={token} />
      ) : (
        <Link
          href="/forgot-password"
          className="inline-flex h-14 w-full items-center justify-center rounded-2xl bg-[#22D3EE] px-5 text-base font-semibold text-[#050816] transition hover:bg-cyan-300"
        >
          Request a new link
        </Link>
      )}
    </AuthShell>
  );
}
