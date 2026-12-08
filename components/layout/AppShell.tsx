import type { ReactNode } from "react";
import type { SessionUser } from "@/types/auth";
import Sidebar from "@/components/dashboard/Sidebar";
import BottomNav from "@/components/dashboard/BottomNav";
import TopNav from "@/components/dashboard/TopNav";
import { appShell } from "@/lib/appStyles";
import { getLogoSrc } from "@/lib/branding";
import { getOrganizationSettings } from "@/services/settings";
import { getWorkspacePlan } from "@/services/plans";
import { isNativeAppRequest } from "@/lib/nativeAppServer";
import NativeAdsStarter from "@/components/native/NativeAdsStarter";
import RenewProBanner, { daysUntilProEnds } from "@/components/plans/RenewProBanner";
import { billingConfig } from "@/lib/billing";
import { hasPermission } from "@/lib/rolePolicy";

type AppShellProps = {
  user: SessionUser;
  children: ReactNode;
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

/**
 * Whether the workspace is on Free (promotions on the web, ads in the app) and when Pro ends.
 * Fails closed (no promotions, no reminder) if the plan can't be read.
 */
async function getPlanState(organizationId: string | null | undefined) {
  if (!organizationId) return { isFree: false, proEndsAt: null };
  try {
    const plan = await getWorkspacePlan(organizationId);
    return { isFree: plan.features.showPromotions, proEndsAt: plan.plan === "PRO" ? plan.expiresAt : null };
  } catch {
    return { isFree: false, proEndsAt: null };
  }
}

export default async function AppShell({ user, children }: AppShellProps) {
  const [{ businessName, logoSrc }, { isFree, proEndsAt }, native] = await Promise.all([
    getWorkspaceIdentity(),
    getPlanState(user.organizationId),
    isNativeAppRequest(),
  ]);
  // The Android app shows no web upgrade prompts (Play Billing rules); Free workspaces see ads there instead.
  const showPromo = isFree && !native;
  const renewInDays =
    !native && billingConfig().enabled && hasPermission(user.role, "settings:manage") ? daysUntilProEnds(proEndsAt) : null;

  return (
    // The root layout pads every page; the app shell is full-bleed, so cancel that padding.
    <div className={`${appShell} -mx-4 overflow-x-clip md:-mx-6 lg:-mx-8 lg:pl-64`}>
      <Sidebar role={user.role} businessName={businessName} logoSrc={logoSrc} showPromo={showPromo} />
      <div className="flex min-h-[100dvh] min-w-0 flex-col">
        <TopNav user={user} businessName={businessName} />
        <main
          id="main"
          className="mx-auto w-full min-w-0 max-w-7xl flex-1 space-y-6 px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-6 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8"
        >
          {renewInDays ? <RenewProBanner daysLeft={renewInDays} /> : null}
          {children}
        </main>
      </div>
      <BottomNav role={user.role} />
      <NativeAdsStarter enabled={isFree && native} />
    </div>
  );
}
