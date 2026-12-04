"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { LogOut, MoreHorizontal, Plus } from "lucide-react";
import BottomSheet from "@/components/ui/BottomSheet";
import { useAuth } from "@/hooks/useAuth";
import { INVENTORY_ADD_EVENT, NOTIFICATIONS_UNREAD_EVENT } from "@/lib/appEvents";
import {
  filterByRole,
  isNavActive,
  mobileMoreItems,
  mobileTabsLeft,
  mobileTabsRight,
  quickActions,
  type NavItem,
} from "@/lib/navConfig";
import type { UserRole } from "@/types/auth";

function Tab({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`group relative flex min-h-12 flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-1 pt-2 pb-1.5 text-center transition-colors ${
        active ? "text-cyan-700 dark:text-cyan-200" : "text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-100"
      }`}
    >
      <span
        aria-hidden
        className={`absolute top-0 h-1 w-8 rounded-full bg-cyan-500 transition-opacity dark:bg-cyan-300 ${active ? "opacity-100" : "opacity-0"}`}
      />
      <Icon className="h-[22px] w-[22px]" aria-hidden />
      <span className="text-[11px] font-semibold leading-none">{item.label}</span>
    </Link>
  );
}

/**
 * Phone navigation: Home, Bookings, a raised "+" for quick create, Stock, and
 * More (everything else). Rendered by AppShell with the server-known role, so
 * there is no session fetch and no tabs appearing late.
 */
export default function BottomNav({ role }: { role: UserRole }) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const { logout } = useAuth();
  const [sheet, setSheet] = useState<"create" | "more" | null>(null);
  const [unread, setUnread] = useState(0);

  const left = filterByRole(mobileTabsLeft, role);
  const right = filterByRole(mobileTabsRight, role);
  const more = filterByRole(mobileMoreItems, role);
  const actions = filterByRole(quickActions, role);
  const moreActive = more.some((item) => isNavActive(pathname, item.href));

  const close = useCallback(() => setSheet(null), []);

  // Close any open sheet after navigating.
  useEffect(() => {
    setSheet(null);
  }, [pathname]);

  useEffect(() => {
    const onUnread = (event: Event) => setUnread(Number((event as CustomEvent<number>).detail) || 0);
    window.addEventListener(NOTIFICATIONS_UNREAD_EVENT, onUnread);
    return () => window.removeEventListener(NOTIFICATIONS_UNREAD_EVENT, onUnread);
  }, []);

  function runQuickAction(action: (typeof actions)[number]) {
    if (action.action === "add-inventory" && pathname === "/inventory") {
      setSheet(null);
      window.dispatchEvent(new Event(INVENTORY_ADD_EVENT));
      return;
    }
    setSheet(null);
    router.push(action.href);
  }

  return (
    <>
      <nav className="bottom-nav" aria-label="Main navigation">
        <div className="mx-auto max-w-lg px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <div className="relative flex items-stretch gap-1 rounded-[26px] border border-slate-200 bg-white/95 p-1.5 shadow-[0_-8px_32px_rgba(15,23,42,0.12)] backdrop-blur-xl dark:border-cyan-200/15 dark:bg-[#0c1528]/95 dark:shadow-[0_-8px_32px_rgba(2,6,23,0.6)]">
            {left.map((item) => (
              <Tab key={item.href} item={item} active={isNavActive(pathname, item.href)} />
            ))}

            <div className="flex flex-1 items-start justify-center">
              <button
                type="button"
                onClick={() => setSheet("create")}
                aria-haspopup="dialog"
                aria-expanded={sheet === "create"}
                aria-label="Create new"
                disabled={actions.length === 0}
                className="-mt-6 inline-flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400 via-sky-500 to-blue-600 text-white shadow-[0_10px_26px_rgba(14,165,233,0.5)] ring-4 ring-white transition active:scale-95 disabled:opacity-40 dark:ring-[#0c1528]"
              >
                <Plus className={`h-7 w-7 transition-transform duration-200 ${sheet === "create" ? "rotate-45" : ""}`} aria-hidden />
              </button>
            </div>

            {right.map((item) => (
              <Tab key={item.href} item={item} active={isNavActive(pathname, item.href)} />
            ))}

            <button
              type="button"
              onClick={() => setSheet("more")}
              aria-haspopup="dialog"
              aria-expanded={sheet === "more"}
              className={`relative flex min-h-12 flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-1 pt-2 pb-1.5 transition-colors ${
                moreActive ? "text-cyan-700 dark:text-cyan-200" : "text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-100"
              }`}
            >
              <span aria-hidden className={`absolute top-0 h-1 w-8 rounded-full bg-cyan-500 dark:bg-cyan-300 ${moreActive ? "opacity-100" : "opacity-0"}`} />
              <span className="relative">
                <MoreHorizontal className="h-[22px] w-[22px]" aria-hidden />
                {unread > 0 ? (
                  <span className="absolute -right-2 -top-1.5 min-w-4 rounded-full bg-rose-500 px-1 text-center text-[10px] font-bold leading-4 text-white">
                    {unread > 9 ? "9+" : unread}
                  </span>
                ) : null}
              </span>
              <span className="text-[11px] font-semibold leading-none">More</span>
            </button>
          </div>
        </div>
      </nav>

      <BottomSheet open={sheet === "create"} onClose={close} title="Create">
        <div className="grid gap-2">
          {actions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.label}
                type="button"
                onClick={() => runQuickAction(action)}
                className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-left transition active:scale-[0.99] hover:border-cyan-300 hover:bg-cyan-50 dark:border-white/10 dark:bg-white/5 dark:hover:border-cyan-400/30 dark:hover:bg-cyan-400/10"
              >
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-100 text-cyan-700 dark:bg-cyan-400/15 dark:text-cyan-200">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-900 dark:text-white">{action.label}</span>
                  <span className="block text-xs text-slate-500 dark:text-zinc-400">{action.description}</span>
                </span>
              </button>
            );
          })}
        </div>
      </BottomSheet>

      <BottomSheet open={sheet === "more"} onClose={close} title="More">
        <div className="grid grid-cols-3 gap-2">
          {more.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(pathname, item.href);
            const showBadge = item.href === "/notifications" && unread > 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-[84px] flex-col items-center justify-center gap-2 rounded-2xl border px-2 py-3 text-center text-xs font-semibold transition ${
                  active
                    ? "border-cyan-300 bg-cyan-50 text-cyan-800 dark:border-cyan-400/30 dark:bg-cyan-400/10 dark:text-cyan-100"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200"
                }`}
              >
                <Icon className="h-6 w-6" aria-hidden />
                {item.label}
                {showBadge ? (
                  <span className="absolute right-2 top-2 min-w-5 rounded-full bg-rose-500 px-1.5 text-[10px] font-bold leading-5 text-white">
                    {unread > 99 ? "99+" : unread}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => {
            setSheet(null);
            void logout();
          }}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-200 px-4 py-3 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 dark:border-rose-400/25 dark:text-rose-200 dark:hover:bg-rose-400/10"
        >
          <LogOut className="h-4 w-4" aria-hidden />
          Log out
        </button>
      </BottomSheet>
    </>
  );
}
