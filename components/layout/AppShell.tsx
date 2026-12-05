import type { ReactNode } from "react";
import type { SessionUser } from "@/types/auth";
import Sidebar from "@/components/dashboard/Sidebar";
import BottomNav from "@/components/dashboard/BottomNav";
import TopNav from "@/components/dashboard/TopNav";
import FloatingActionButton from "@/components/layout/FloatingActionButton";
import { appShell } from "@/lib/appStyles";
import { getLogoSrc } from "@/lib/branding";
import { getOrganizationSettings } from "@/services/settings";

type AppShellProps = {
  user: SessionUser;
  children: ReactNode;
  showFab?: boolean;
  fabHref?: string;
  fabLabel?: string;
  fabAction?: "add-inventory";
};

/** Workspace name and logo for the shell. Settings are memoised per request, so this is free on most pages. */
async function getWorkspaceIdentity() {
  try {
    const settings = await getOrganizationSettings();
    return { businessName: settings.business.name, logoSrc: getLogoSrc(settings.business) || undefined };
  } catch {
    return { businessName: undefined, logoSrc: undefined };
  }
}

export default async function AppShell({
  user,
  children,
  showFab = false,
  fabHref,
  fabLabel,
  fabAction,
}: AppShellProps) {
  const { businessName, logoSrc } = await getWorkspaceIdentity();

  return (
    // The root layout pads every page; the app shell is full-bleed, so cancel that padding.
    <div className={`${appShell} -mx-4 overflow-x-clip md:-mx-6 lg:-mx-8 lg:pl-64`}>
      <Sidebar role={user.role} businessName={businessName} logoSrc={logoSrc} />
      <div className="flex min-h-[100dvh] min-w-0 flex-col">
        <TopNav user={user} businessName={businessName} />
        <main
          id="main"
          className="mx-auto w-full min-w-0 max-w-7xl flex-1 space-y-6 px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-6 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8"
        >
          {children}
        </main>
      </div>
      {showFab ? <FloatingActionButton href={fabHref} label={fabLabel} action={fabAction} /> : null}
      <BottomNav role={user.role} />
    </div>
  );
}
