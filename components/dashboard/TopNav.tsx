"use client";

import Link from "next/link";
import { SessionUser } from "@/types/auth";
import { useState } from "react";
import { Menu, Plus } from "lucide-react";
import MobileSidebar from "./MobileSidebar";
import { appBtnPrimary, appBtnSecondary } from "@/lib/appStyles";
import NotificationBell from "@/components/notifications/NotificationBell";

export default function TopNav({ user }: { user: SessionUser | null }) {
  const [open, setOpen] = useState(false);

  const greeting = user?.name?.split(" ")[0] ?? user?.email ?? "Operator";

  return (
    <header className="sticky top-0 z-30 rounded-[28px] border border-slate-200/80 bg-white/95 p-4 shadow-[0_8px_24px_rgba(15,23,42,0.07)] backdrop-blur-xl sm:p-5 dark:border-cyan-200/10 dark:bg-[#050816]/90 dark:shadow-[0_8px_32px_rgba(2,6,23,0.38)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-xs uppercase tracking-[0.24em] text-cyan-700 dark:text-cyan-200/70">Welcome back</p>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-xl font-semibold text-slate-900 sm:text-2xl dark:text-white">
              {user ? `Hi, ${greeting}` : "Partrix"}
            </h1>
            {user ? (
              <span className="inline-flex rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-200">
                {user.role}
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <NotificationBell />
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white/80 text-slate-700 transition hover:bg-slate-50 dark:border-cyan-200/15 dark:bg-white/5 dark:text-zinc-200 dark:hover:bg-white/10 lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Link href="/profile" className={`${appBtnSecondary} w-full sm:w-auto`}>
          Profile
        </Link>
        <Link href="/bookings#new-booking" className={`${appBtnPrimary} w-full sm:w-auto`}>
          <Plus className="h-4 w-4" aria-hidden />
          New booking
        </Link>
      </div>

      <MobileSidebar open={open} onClose={() => setOpen(false)} role={user?.role ?? "STAFF"} />
    </header>
  );
}
