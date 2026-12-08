import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { ContactLine, LegalSection } from "@/components/legal/LegalPage";
import { siteConfig } from "@/lib/siteConfig";

export const metadata: Metadata = {
  title: "Privacy Policy | Partrix",
  description: "How Partrix collects, uses and protects your information and your customers' information.",
  alternates: { canonical: `${siteConfig.url}/privacy` },
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro={
        <p>
          This policy explains what information {siteConfig.name} (operated by {siteConfig.operator}) collects when you use the Partrix
          website, web app and Android app, how we use it, and the choices you have. We keep it short and plain on purpose.
        </p>
      }
    >
      <LegalSection title="Who this applies to">
        <p>
          Partrix is software for rental businesses. Two kinds of people have information in Partrix:
        </p>
        <ul>
          <li><strong>Users</strong>: business owners and their team members who sign in to a workspace.</li>
          <li><strong>Your customers</strong>: people whose details a business records in Partrix, such as names and phone numbers on bookings.</li>
        </ul>
        <p>
          For your customers&apos; information, the rental business is in charge of it and decides what to record. Partrix stores and
          processes it on the business&apos;s behalf.
        </p>
      </LegalSection>

      <LegalSection title="Information we collect">
        <ul>
          <li><strong>Account details</strong>: your name, email address and password. Passwords are stored only as secure hashes, never in plain text.</li>
          <li><strong>Workspace details</strong>: business name, contact details, address, tax ID, logo and settings such as currency and time zone.</li>
          <li><strong>Business records you enter</strong>: customers (names, phone numbers, emails, addresses, notes), bookings, inventory and item photos, payments, deposits, expenses, deliveries, damage reports and invoices.</li>
          <li><strong>Activity records</strong>: an activity log of changes made in your workspace, and in-app notifications.</li>
          <li><strong>Technical information</strong>: your IP address and the email address used to sign in, kept briefly to limit repeated sign-in attempts, and standard server logs used to keep the service secure and working.</li>
        </ul>
        <p>
          Partrix records payments you tell it about; it does not take payments from your customers. When you pay for Pro, Paystack
          processes the payment. We receive the payment status, amount, method (card or mobile money) and a reference, never your full
          card number or mobile money PIN.
        </p>
      </LegalSection>

      <LegalSection title="How we use information">
        <ul>
          <li>To provide Partrix: running your workspace, showing your data to the people you invite, and creating invoices and reports.</li>
          <li>To keep accounts secure: signing you in, preventing abuse and investigating problems.</li>
          <li>To send service emails you ask for, such as password resets and invoices you choose to email.</li>
          <li>To improve Partrix, using information about how the service is performing.</li>
        </ul>
        <p>We do not sell personal information, and we do not use your customers&apos; information for our own marketing.</p>
      </LegalSection>

      <LegalSection title="Cookies and local storage">
        <p>
          Partrix uses one essential cookie to keep you signed in. It also saves a few display preferences in your browser&apos;s local
          storage, such as whether you closed a tip. We don&apos;t use advertising or tracking cookies on the website or web app.
        </p>
      </LegalSection>

      <LegalSection title="Ads in the Android app">
        <p>
          On the Free plan, the Partrix Android app may show ads from Google AdMob. AdMob may use your device&apos;s advertising ID and
          similar information to show and measure ads, as described in{" "}
          <a href="https://policies.google.com/technologies/ads" target="_blank" rel="noopener noreferrer">Google&apos;s advertising policies</a>.
          Where the law requires it, we ask for your consent first. You can reset or limit your advertising ID in your device settings.
          Pro workspaces don&apos;t see ads. Ads never appear on invoices or other documents you send to customers.
        </p>
      </LegalSection>

      <LegalSection title="Who we share information with">
        <p>We share information only with service providers that help us run Partrix, under agreements that protect it:</p>
        <ul>
          <li>Cloud hosting and database providers that store and serve the app.</li>
          <li>An email delivery provider, when you send invoices or reset a password.</li>
          <li>Paystack, to process Pro payments.</li>
          <li>Google, for ads in the Android app on the Free plan.</li>
        </ul>
        <p>We may also disclose information if the law requires it, or to protect the rights and safety of our users and the public.</p>
      </LegalSection>

      <LegalSection title="How long we keep it">
        <p>
          We keep your information for as long as your account or workspace exists. When you delete your account or workspace, we
          remove it from the live service straight away. Copies in our providers&apos; backups are deleted on their normal schedule.
        </p>
      </LegalSection>

      <LegalSection title="Security">
        <p>
          Connections to Partrix are encrypted, each workspace&apos;s data is kept separate, passwords are hashed, and access within a
          workspace follows the roles you assign. No system is perfectly secure, so please use a strong password and remove team
          members who no longer need access.
        </p>
      </LegalSection>

      <LegalSection title="Your choices and rights">
        <ul>
          <li>View and update your account and workspace details in the app at any time.</li>
          <li>Export payments and expenses to CSV, and download invoices as PDF.</li>
          <li>
            Delete your account or your whole workspace from inside the app. See <Link href="/delete-account">how to delete your account</Link>.
          </li>
          <li>Ask us about the information we hold about you, or ask us to correct or delete it.</li>
        </ul>
        <p>
          If you&apos;re a customer of a business that uses Partrix, please contact that business first; they control your information
          in their workspace.
        </p>
      </LegalSection>

      <LegalSection title="Children">
        <p>Partrix is a business tool and is not intended for children. We don&apos;t knowingly collect information from children.</p>
      </LegalSection>

      <LegalSection title="Changes to this policy">
        <p>
          If we make important changes, we&apos;ll update the date at the top of this page and let workspace administrators know in the app
          or by email.
        </p>
      </LegalSection>

      <LegalSection title="Contact">
        <p>
          For privacy questions or requests, <ContactLine />.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
