import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { ContactLine, LegalSection } from "@/components/legal/LegalPage";
import { siteConfig } from "@/lib/siteConfig";

export const metadata: Metadata = {
  title: "Terms of Service | Partrix",
  description: "The terms that apply when you use Partrix.",
  alternates: { canonical: `${siteConfig.url}/terms` },
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      intro={
        <p>
          These terms apply when you use {siteConfig.name}, operated by {siteConfig.operator}. By creating an account or using Partrix,
          you agree to them. If you use Partrix for a business, you agree on behalf of that business.
        </p>
      }
    >
      <LegalSection title="Your account">
        <ul>
          <li>Give accurate details and keep your password private. You&apos;re responsible for activity in your account.</li>
          <li>The person who creates a workspace is its owner. Owners and administrators decide who joins and what role they have.</li>
          <li>Tell us if you think someone has accessed your account without permission.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Your data">
        <p>
          The information you put into Partrix, including your customers&apos; details, belongs to you or your business. You give us
          permission to store and process it only to provide Partrix to you. You&apos;re responsible for having the right to record your
          customers&apos; information and for using it lawfully. Our <Link href="/privacy">Privacy Policy</Link> explains how we handle it.
        </p>
      </LegalSection>

      <LegalSection title="Acceptable use">
        <p>Please don&apos;t use Partrix to:</p>
        <ul>
          <li>break the law, or store information you have no right to hold;</li>
          <li>try to access other workspaces, or get around security or plan limits;</li>
          <li>overload, disrupt or reverse-engineer the service;</li>
          <li>send spam or harmful content through invoices or emails.</li>
        </ul>
        <p>We may suspend accounts that put the service or other users at risk.</p>
      </LegalSection>

      <LegalSection title="Plans and payment">
        <ul>
          <li>The Free plan costs nothing. It may show Partrix promotions, may show ads in the Android app, and may have usage limits that we publish on our website.</li>
          <li>Pro is paid in advance for the number of months you choose (1, 3, 6 or 12), at the price shown before you pay. Prices are set in US dollars; if you pay in Ghana cedis, the amount is converted at the rate shown at checkout.</li>
          <li>Payments are processed by Paystack by card or mobile money. Pro does not renew automatically: when your paid period ends, your workspace returns to the Free plan and keeps all its data. Paying before then adds the new months to the end of your current period.</li>
          <li>Refunds: if you were charged in error, charged twice, or couldn&apos;t use Pro because of a problem on our side, contact us within 14 days of the payment and we&apos;ll refund it. Otherwise payments for a period that has started are not refundable.</li>
          <li>Upgrades are bought on the Partrix website, not inside the Android app.</li>
          <li>We&apos;ll give you advance notice before changing a plan&apos;s price or limits in a way that affects you.</li>
          <li>Partrix records payments between you and your customers. It does not process those payments or hold money for you.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Availability and changes">
        <p>
          We work to keep Partrix available and your data safe, but we can&apos;t promise the service will always be uninterrupted or
          error-free. We may improve, change or remove features over time. If we ever stop offering Partrix, we&apos;ll give reasonable notice
          so you can export your data.
        </p>
      </LegalSection>

      <LegalSection title="Disclaimer and liability">
        <p>
          Partrix is provided &quot;as is&quot;. You&apos;re responsible for checking the figures, invoices and decisions you make with it. To
          the extent the law allows, {siteConfig.operator} is not liable for indirect or consequential losses, such as lost profits or lost
          bookings, and our total liability is limited to the amount you paid us for Partrix in the 12 months before the claim. Nothing in
          these terms limits rights you have under consumer law that can&apos;t be excluded.
        </p>
      </LegalSection>

      <LegalSection title="Ending your use">
        <p>
          You can stop using Partrix at any time and delete your account or workspace from inside the app (see{" "}
          <Link href="/delete-account">how to delete your account</Link>). We may close accounts that seriously or repeatedly break these
          terms, and we&apos;ll tell you why unless the law prevents it.
        </p>
      </LegalSection>

      <LegalSection title="Changes to these terms">
        <p>
          We may update these terms. If a change is important, we&apos;ll update the date above and tell workspace administrators before it
          takes effect. Continuing to use Partrix after that means you accept the new terms.
        </p>
      </LegalSection>

      <LegalSection title="Governing law">
        <p>These terms are governed by the laws of the Republic of Ghana.</p>
      </LegalSection>

      <LegalSection title="Contact">
        <p>
          Questions about these terms? <ContactLine />.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
