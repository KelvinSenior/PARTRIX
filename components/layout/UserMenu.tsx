"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, LogOut, Settings, UserRound } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import type { SessionUser } from "@/types/auth";

export function initialsFor(user: Pick<SessionUser, "name" | "email">) {
  const source = user.name?.trim() || user.email;
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "U";
}

/** Avatar button with profile, settings and log out. */
export default function UserMenu({ user }: { user: SessionUser }) {
  const { logout } = useAuth();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const role = user.role.charAt(0) + user.role.slice(1).toLowerCase();
  const itemClass = "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10";

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="flex items-center gap-2 rounded-xl p-1 pr-1.5 transition hover:bg-slate-100 dark:hover:bg-white/10"
      >
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 text-xs font-semibold text-white">
          {initialsFor(user)}
        </span>
        <span className="hidden min-w-0 text-left md:block">
          <span className="block max-w-36 truncate text-sm font-medium leading-tight text-slate-900 dark:text-white">{user.name || user.email}</span>
          <span className="block text-xs leading-tight text-slate-500 dark:text-slate-400">{role}</span>
        </span>
        <ChevronDown className="hidden h-4 w-4 text-slate-400 md:block" aria-hidden />
      </button>

      {open ? (
        <div role="menu" className="animate-rise absolute right-0 top-12 z-50 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg [animation-duration:150ms] dark:border-white/10 dark:bg-slate-900">
          <div className="border-b border-slate-100 px-3 pb-2.5 pt-1.5 dark:border-white/10">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{user.name || "Your account"}</p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">{user.email}</p>
          </div>
          <div className="py-1">
            <Link href="/profile" role="menuitem" className={itemClass} onClick={() => setOpen(false)}>
              <UserRound className="h-4 w-4 text-slate-400" aria-hidden /> Profile
            </Link>
            <Link href="/settings" role="menuitem" className={itemClass} onClick={() => setOpen(false)}>
              <Settings className="h-4 w-4 text-slate-400" aria-hidden /> Settings
            </Link>
          </div>
          <div className="border-t border-slate-100 pt-1 dark:border-white/10">
            <button type="button" role="menuitem" className={`${itemClass} text-rose-700 dark:text-rose-300`} onClick={() => { setOpen(false); void logout(); }}>
              <LogOut className="h-4 w-4" aria-hidden /> Log out
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
