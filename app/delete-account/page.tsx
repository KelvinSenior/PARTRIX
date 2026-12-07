import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { ContactLine, LegalSection } from "@/components/legal/LegalPage";
import { siteConfig } from "@/lib/siteConfig";

export const metadata: Metadata = {
  title: "Delete your Partrix account | Partrix",
  description: "How to delete your Partrix account or workspace, and what happens to your data.",
  alternates: { canonical: `${siteConfig.url}/delete-account` },
};

export default function DeleteAccountPage() {
  return (
    <LegalPage
      title="Delete your Partrix account"
      intro={<p>You can delete your Partrix account at any time, from the website or the Android app. Here&apos;s how, and what happens to your data.</p>}
    >
      <LegalSection title="If you're a team member">
        <ol className="list-decimal space-y-1.5 pl-5">
          <li><Link href="/login">Sign in</Link> to Partrix.</li>
          <li>Open your profile: tap your initials at the top right, or <strong>More → Profile</strong> on a phone.</li>
          <li>Under <strong>Delete account</strong>, enter your password and confirm.</li>
        </ol>
        <p>
          Your login is removed straight away and you&apos;re signed out. Records you created for the business, such as bookings and
          payments, stay in the business&apos;s workspace because they belong to the business. They will no longer show your name.
        </p>
      </LegalSection>

      <LegalSection title="If you own the workspace">
        <p>
          Owners delete the whole workspace instead, because a business can&apos;t be left without an owner. This permanently removes the
          workspace and everything in it:
        </p>
        <ul>
          <li>all team member accounts and invitations;</li>
          <li>customers, bookings, inventory and item photos;</li>
          <li>payments, deposits, expenses, deliveries and damage reports;</li>
          <li>settings, logo, notifications and the activity log.</li>
        </ul>
        <ol className="list-decimal space-y-1.5 pl-5">
          <li><Link href="/login">Sign in</Link> and go to <strong>Settings</strong>.</li>
          <li>Scroll to <strong>Delete workspace</strong>.</li>
          <li>Type the workspace name and your password, then confirm.</li>
        </ol>
        <p>
          Download any invoices and export your payments and expenses first if you want to keep them. Deletion can&apos;t be undone.
        </p>
      </LegalSection>

      <LegalSection title="When your data is deleted">
        <p>
          Deleted data is removed from the live service immediately. Copies held in our providers&apos; backups are deleted on their normal
          schedule. We may keep limited records where the law requires it.
        </p>
      </LegalSection>

      <LegalSection title="Can't sign in?">
        <p>
          Reset your password from the <Link href="/forgot-password">sign-in page</Link>, or ask your workspace administrator. If you still
          can&apos;t get in and want your account deleted, <ContactLine /> from the email address on your account.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
