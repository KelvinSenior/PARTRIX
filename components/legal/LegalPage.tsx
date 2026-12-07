import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import PartrixLogo from "@/components/brand/PartrixLogo";
import { siteConfig } from "@/lib/siteConfig";

/** Shared shell for public legal and help pages: light theme, readable measure, simple header and footer. */
export default function LegalPage({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <div className="-mx-4 min-h-screen bg-[#F7F8FA] text-slate-800 md:-mx-6 lg:-mx-8">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/" aria-label="Partrix home">
            <PartrixLogo size={32} textClassName="!text-slate-900 dark:!text-slate-900 !text-base !font-bold !tracking-normal" className="[&_span:first-child]:shadow-none" />
          </Link>
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-950">
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Home
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 py-12 sm:px-8 sm:py-16">
        <h1 className="text-3xl font-semibold tracking-[-0.03em] text-[#0B1020] sm:text-4xl">{title}</h1>
        <p className="mt-3 text-sm text-slate-500">Last updated {siteConfig.legalUpdated}</p>
        {intro ? <div className="mt-6 text-base leading-7 text-slate-700">{intro}</div> : null}
        <div className="legal-prose mt-10 space-y-10">{children}</div>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-slate-500 sm:px-8">
          <p>© {new Date().getFullYear()} {siteConfig.operator}. All rights reserved.</p>
          <nav aria-label="Legal" className="flex gap-5">
            <Link className="hover:text-slate-900" href="/privacy">Privacy</Link>
            <Link className="hover:text-slate-900" href="/terms">Terms</Link>
            <Link className="hover:text-slate-900" href="/delete-account">Delete account</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

export function LegalSection({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20">
      <h2 className="text-xl font-semibold text-[#0B1020]">{title}</h2>
      <div className="mt-3 space-y-3 text-[15px] leading-7 text-slate-700 [&_a]:font-medium [&_a]:text-cyan-800 [&_a]:underline [&_a]:underline-offset-2 [&_li]:pl-1 [&_strong]:text-slate-900 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
        {children}
      </div>
    </section>
  );
}

export function ContactLine() {
  return siteConfig.supportEmail ? (
    <>
      email us at <a href={`mailto:${siteConfig.supportEmail}`}>{siteConfig.supportEmail}</a>
    </>
  ) : (
    <>contact us through the details on the Partrix website</>
  );
}
