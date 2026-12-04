"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { X } from "lucide-react";
import { getNavItemsForRole, isNavActive } from "@/lib/navConfig";
import type { UserRole } from "@/types/auth";

export default function MobileSidebar({ open, onClose, role }: { open: boolean; onClose: () => void; role: UserRole }) {
  const pathname = usePathname() || "/";
  const navItems = getNavItemsForRole(role);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  // Kept mounted so the slide-out animation can play; hidden from assistive tech when closed.
  return (
        <div className={`fixed inset-0 z-120 lg:hidden ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
          <button
            type="button"
            aria-label="Close menu overlay"
            tabIndex={open ? 0 : -1}
            className={`absolute inset-0 bg-slate-950/80 backdrop-blur-xl transition-opacity duration-200 ${open ? "opacity-100" : "opacity-0"}`}
            onClick={onClose}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            inert={!open}
            className={`transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${open ? "translate-x-0" : "translate-x-full"} fixed right-0 top-0 z-130 flex h-screen w-[min(100%,288px)] max-w-[88vw] flex-col overflow-hidden border-l border-slate-300/80 bg-white/98 p-4 shadow-[0_24px_90px_rgba(15,23,42,0.28)] backdrop-blur-xl dark:border-white/10 dark:bg-[#060b1a]/95 dark:shadow-[0_20px_80px_rgba(2,8,23,0.85)] sm:w-[min(100%,320px)]`}
          >
            <div className="mb-6 rounded-2xl border border-slate-200 bg-white/90 p-4 shadow-sm dark:border-cyan-400/15 dark:bg-cyan-400/10 dark:shadow-none">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.32em] text-cyan-800 dark:text-cyan-200/75">Partrix</p>
                  <h3 className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">Navigation</h3>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 transition hover:bg-slate-100 dark:border-cyan-200/15 dark:bg-white/10 dark:text-zinc-200 dark:hover:bg-white/15"
                  aria-label="Close menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <nav className="flex flex-col gap-1 overflow-y-auto pb-4 overscroll-contain">
              {navItems.map((item) => {
                const active = isNavActive(pathname, item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClose}
                    className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-medium transition ${
                      active
                        ? "border-cyan-300/80 bg-cyan-50 text-cyan-800 shadow-sm dark:border-cyan-400/20 dark:bg-cyan-400/15 dark:text-cyan-100"
                        : "border-transparent text-slate-700 hover:border-slate-300 hover:bg-slate-100 dark:text-zinc-300 dark:hover:border-white/10 dark:hover:bg-white/5"
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${active ? "text-cyan-700 dark:text-cyan-300" : "text-slate-600 dark:text-zinc-400"}`} aria-hidden />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
  );
}
