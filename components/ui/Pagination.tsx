import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { pageHref } from "@/lib/pagination";

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  /** Path without query, e.g. "/bookings". A legacy path with a query string is also accepted. */
  basePath: string;
  /** Other query parameters to keep on every page link. */
  params?: Record<string, string | undefined>;
  /** Query key for the page number (lets one screen paginate several lists). */
  pageKey?: string;
  totalItems?: number;
  label?: string;
  /** Section to scroll to after navigating, without the "#". */
  hash?: string;
}

function pageWindow(current: number, total: number): Array<number | "gap"> {
  const pages = new Set([1, total, current - 1, current, current + 1].filter((page) => page >= 1 && page <= total));
  const sorted = [...pages].sort((a, b) => a - b);
  const result: Array<number | "gap"> = [];
  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) result.push("gap");
    result.push(page);
  });
  return result;
}

const itemClass = "inline-flex h-10 min-w-10 items-center justify-center rounded-xl px-3 text-sm font-medium transition";

export default function Pagination({ currentPage, totalPages, basePath, params, pageKey = "page", totalItems, label = "Pagination", hash }: PaginationProps) {
  if (totalPages <= 1) return null;

  const [path, legacyQuery] = basePath.split("?");
  const keep = { ...Object.fromEntries(new URLSearchParams(legacyQuery ?? "")), ...params };
  const href = (page: number) => `${pageHref(path, keep, page, pageKey)}${hash ? `#${hash}` : ""}`;
  const page = Math.min(Math.max(currentPage, 1), totalPages);

  return (
    <nav aria-label={label} className="flex flex-col items-center justify-between gap-3 sm:flex-row">
      <p className="text-sm text-slate-500 dark:text-zinc-400">
        Page {page} of {totalPages}
        {typeof totalItems === "number" ? ` · ${totalItems.toLocaleString()} total` : ""}
      </p>
      <div className="flex items-center gap-1.5">
        {page > 1 ? (
          <Link href={href(page - 1)} className={`${itemClass} border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:text-zinc-200 dark:hover:bg-white/10`} aria-label="Previous page">
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </Link>
        ) : (
          <span className={`${itemClass} border border-slate-200 text-slate-300 dark:border-white/5 dark:text-zinc-600`} aria-hidden>
            <ChevronLeft className="h-4 w-4" />
          </span>
        )}
        {pageWindow(page, totalPages).map((entry, index) =>
          entry === "gap" ? (
            <span key={`gap-${index}`} className="px-1 text-slate-400" aria-hidden>…</span>
          ) : (
            <Link
              key={entry}
              href={href(entry)}
              aria-current={entry === page ? "page" : undefined}
              className={`${itemClass} hidden sm:inline-flex ${
                entry === page
                  ? "bg-cyan-600 text-white dark:bg-cyan-400 dark:text-slate-950"
                  : "text-slate-700 hover:bg-slate-100 dark:text-zinc-200 dark:hover:bg-white/10"
              }`}
            >
              {entry}
            </Link>
          ),
        )}
        {page < totalPages ? (
          <Link href={href(page + 1)} className={`${itemClass} border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:text-zinc-200 dark:hover:bg-white/10`} aria-label="Next page">
            <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        ) : (
          <span className={`${itemClass} border border-slate-200 text-slate-300 dark:border-white/5 dark:text-zinc-600`} aria-hidden>
            <ChevronRight className="h-4 w-4" />
          </span>
        )}
      </div>
    </nav>
  );
}
