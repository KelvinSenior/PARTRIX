"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import type { SessionUser } from "@/types/auth";
import NotificationBell from "@/components/notifications/NotificationBell";
import UserMenu from "@/components/layout/UserMenu";
import PartrixLogo from "@/components/brand/PartrixLogo";
import { appBtnPrimary } from "@/lib/appStyles";
import { getSectionTitle } from "@/lib/navConfig";
import { hasPermission } from "@/lib/rolePolicy";

/** Slim sticky top bar: section name, quick create, notifications and account. */
export default function TopNav({ user, businessName }: { user: SessionUser; businessName?: string }) {
  const pathname = usePathname() || "/";
  const canCreateBooking = hasPermission(user.role, "bookings:create");

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md supports-[backdrop-filter]:bg-white/70 dark:border-white/10 dark:bg-slate-950/80">
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center gap-3 px-4 sm:h-16 sm:px-6 lg:px-8">
        <Link href="/dashboard" className="flex min-w-0 items-center gap-2.5 lg:hidden" aria-label="Go to overview">
          <PartrixLogo size={32} showWordmark={false} />
          <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">{businessName || "Partrix"}</span>
        </Link>
        <p className="hidden min-w-0 truncate text-sm font-medium text-slate-500 lg:block dark:text-slate-400">
          {businessName ? <span className="text-slate-900 dark:text-white">{businessName}</span> : null}
          {businessName ? <span className="mx-2 text-slate-300 dark:text-slate-600">/</span> : null}
          {getSectionTitle(pathname)}
        </p>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          {canCreateBooking && !pathname.startsWith("/bookings/new") ? (
            <Link href="/bookings/new" className={`${appBtnPrimary} hidden sm:inline-flex`}>
              <Plus className="h-4 w-4" aria-hidden />
              New booking
            </Link>
          ) : null}
          <NotificationBell />
          <UserMenu user={user} />
        </div>
      </div>
    </header>
  );
}
