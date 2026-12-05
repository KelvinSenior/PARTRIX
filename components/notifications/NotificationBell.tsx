"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useVisibleInterval } from "@/hooks/useVisibleInterval";
import { NOTIFICATIONS_UNREAD_EVENT } from "@/lib/appEvents";
import { Bell, CheckCheck } from "lucide-react";
import { toast } from "react-hot-toast";
import type { NotificationDTO } from "@/types/notification";

const importantPriorities = new Set(["SUCCESS", "WARNING", "CRITICAL"]);

function formatTime(value: string) {
  const date = new Date(value);
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "Now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationDTO[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const seenLatestId = useRef<string | null>(null);
  const initialized = useRef(false);

  async function loadNotifications() {
    const response = await fetch("/api/notifications?status=unread&pageSize=6", { cache: "no-store" });
    if (!response.ok) return;

    const data = await response.json();
    const nextNotifications = data.notifications ?? [];
    setNotifications(nextNotifications);
    setUnreadCount(data.unreadCount ?? 0);
    window.dispatchEvent(new CustomEvent(NOTIFICATIONS_UNREAD_EVENT, { detail: data.unreadCount ?? 0 }));

    const newest = nextNotifications[0];
    if (newest && initialized.current && newest.id !== seenLatestId.current && importantPriorities.has(newest.priority)) {
      toast(newest.title, {
        icon: newest.priority === "CRITICAL" ? "!" : "✓",
        style: { borderRadius: "1rem", background: "#0f172a", color: "#f8fafc" },
      });
    }
    if (newest) seenLatestId.current = newest.id;
    initialized.current = true;
  }

  useVisibleInterval(loadNotifications, 60_000);

  const badge = useMemo(() => (unreadCount > 99 ? "99+" : String(unreadCount)), [unreadCount]);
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

  async function markAllRead() {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "markAllRead" }),
    });
    await loadNotifications();
  }

  async function markRead(id: string) {
    await fetch(`/api/notifications/${id}`, { method: "PATCH" });
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        <Bell className="h-5 w-5" aria-hidden />
        {unreadCount > 0 ? (
          <span className="absolute right-1 top-1 min-w-[18px] rounded-full bg-rose-500 px-1 text-center text-[10px] font-bold leading-[18px] text-white ring-2 ring-white dark:ring-slate-950">
            {badge}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="animate-rise fixed inset-x-3 top-[calc(env(safe-area-inset-top)+3.75rem)] z-50 flex max-h-[calc(100dvh-env(safe-area-inset-top)-5rem)] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl [animation-duration:150ms] dark:border-white/10 dark:bg-slate-900 sm:absolute sm:left-auto sm:right-0 sm:top-12 sm:max-h-none sm:w-[380px]">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-white/10">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Notifications</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{unreadCount} unread</p>
            </div>
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-cyan-700 hover:bg-cyan-50 dark:text-cyan-200 dark:hover:bg-cyan-400/10"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-2 sm:max-h-[360px] sm:flex-none">
            {notifications.length === 0 ? (
              <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500 dark:bg-white/[0.04] dark:text-zinc-400">
                No unread notifications.
              </div>
            ) : (
              notifications.map((notification) => (
                <Link
                  key={notification.id}
                  href={notification.href}
                  onClick={() => {
                    markRead(notification.id);
                    setOpen(false);
                  }}
                  className="block rounded-xl p-3 transition hover:bg-slate-50 dark:hover:bg-white/[0.05]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{notification.title}</p>
                    <span className="text-xs text-slate-500 dark:text-zinc-500">{formatTime(notification.createdAt)}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-600 dark:text-zinc-400">
                    {notification.message}
                  </p>
                </Link>
              ))
            )}
          </div>
          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="block border-t border-slate-200 px-4 py-3 text-center text-sm font-semibold text-cyan-700 hover:bg-cyan-50 dark:border-white/10 dark:text-cyan-200 dark:hover:bg-cyan-400/10"
          >
            View notification center
          </Link>
        </div>
      ) : null}
    </div>
  );
}
