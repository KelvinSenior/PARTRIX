import type { ReactNode } from "react";
import type { SessionUser } from "@/types/auth";
import Sidebar from "@/components/dashboard/Sidebar";
import BottomNav from "@/components/dashboard/BottomNav";
import TopNav from "@/components/dashboard/TopNav";
import FloatingActionButton from "@/components/layout/FloatingActionButton";
import { appShell } from "@/lib/appStyles";

type AppShellProps = {
  user: SessionUser;
  children: ReactNode;
  showFab?: boolean;
  fabHref?: string;
  fabLabel?: string;
  fabAction?: "add-inventory";
};

export default function AppShell({
  user,
  children,
  showFab = true,
  fabHref,
  fabLabel,
  fabAction,
}: AppShellProps) {
  return (
    <main className={`${appShell} overflow-x-clip`}>
      <div className="app-shell-grid mx-auto grid min-h-[100dvh] w-full max-w-[1800px] gap-5 px-0 py-5 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-6 lg:py-6">
        <Sidebar role={user.role} />
        <section className="min-w-0 overflow-x-clip space-y-5 pb-[calc(7rem+env(safe-area-inset-bottom))] lg:pb-6">
          <TopNav user={user} />
          {children}
        </section>
      </div>
      {showFab ? (
        <FloatingActionButton
          href={fabHref}
          label={fabLabel}
          action={fabAction}
        />
      ) : null}
      <BottomNav role={user.role} />
    </main>
  );
}
