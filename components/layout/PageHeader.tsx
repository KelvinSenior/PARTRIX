import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { appEyebrow, appSubtitle, appTitle } from "@/lib/appStyles";

type PageHeaderProps = {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** Optional "back" link shown above the title on detail pages. */
  back?: { href: string; label: string };
  /** Extra content under the title, e.g. status badges. */
  meta?: ReactNode;
};

export default function PageHeader({ eyebrow, title, description, actions, back, meta }: PageHeaderProps) {
  return (
    <div className="space-y-3">
      {back ? (
        <Link
          href={back.href}
          className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
          {back.label}
        </Link>
      ) : null}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          {eyebrow ? <p className={appEyebrow}>{eyebrow}</p> : null}
          <h1 className={`${appTitle} break-words`}>{title}</h1>
          {description ? <p className={`${appSubtitle} max-w-2xl`}>{description}</p> : null}
          {meta ? <div className="flex flex-wrap items-center gap-2 pt-1">{meta}</div> : null}
        </div>
        {actions ? <div className="flex min-w-0 flex-wrap items-center gap-2 sm:justify-end">{actions}</div> : null}
      </div>
    </div>
  );
}
