import type { Metadata } from "next";
import Link from "next/link";
import AuthShell from "@/components/auth/AuthShell";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";

export const metadata: Metadata = { title: "Reset password | Partrix", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Forgot your password?"
      subtitle="We will send you a link to choose a new one."
      cardTitle="Reset password"
      cardSubtitle="Enter the email you use to sign in."
      footer={
        <Link href="/login" className="font-medium text-cyan-700 hover:text-cyan-900 dark:text-cyan-200 dark:hover:text-cyan-100">
          Remembered it? Sign in
        </Link>
      }
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
