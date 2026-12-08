import { redirect } from "next/navigation";
import { getCurrentTenantUser } from "@/lib/tenant";
import AppShell from "@/components/layout/AppShell";
import PageHeader from "@/components/layout/PageHeader";
import ChangePasswordForm from "@/components/auth/ChangePasswordForm";
import LogoutButton from "@/components/auth/LogoutButton";
import { appBtnSecondary, appCard } from "@/lib/appStyles";
import DeleteAccountCard from "@/components/account/DeleteAccountCard";
import { getDeletionOptions } from "@/services/accountDeletion";
import { getWorkspacePlan } from "@/services/plans";
import { isNativeAppRequest } from "@/lib/nativeAppServer";
import AdPrivacyChoices from "@/components/native/AdPrivacyChoices";

/** Free workspaces in the Android app see ads, so they get an ad-consent entry point. Fails closed. */
async function getAdsEnabled(organizationId: string | null | undefined) {
  if (!organizationId || !(await isNativeAppRequest())) return false;
  try {
    return (await getWorkspacePlan(organizationId)).features.showPromotions;
  } catch {
    return false;
  }
}

export default async function ProfilePage() {
  const user = await getCurrentTenantUser();

  if (!user) {
    redirect("/login");
  }

  const [deletion, adsEnabled] = await Promise.all([getDeletionOptions(user.id), getAdsEnabled(user.organizationId)]);

  return (
    <AppShell user={user}>
      <PageHeader eyebrow="Account" title="Profile" description="Your account details and sign-in security." />

      <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <section className={appCard}>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Account</h2>
          <dl className="mt-4 space-y-4 text-sm">
            <div>
              <dt className="text-xs uppercase tracking-wider text-slate-500 dark:text-zinc-500">Name</dt>
              <dd className="mt-1 text-base font-semibold text-slate-900 dark:text-white">{user.name ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-slate-500 dark:text-zinc-500">Email</dt>
              <dd className="mt-1 break-all text-base font-semibold text-slate-900 dark:text-white">{user.email}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-slate-500 dark:text-zinc-500">Role</dt>
              <dd className="mt-1 text-base font-semibold capitalize text-slate-900 dark:text-white">{user.role.toLowerCase()}</dd>
            </div>
          </dl>
          <LogoutButton className={`${appBtnSecondary} mt-6`} label="Log out" />
        </section>

        <section className={appCard}>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Change password</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Changing your password signs you out of every other device.</p>
          <div className="mt-5 max-w-md">
            <ChangePasswordForm />
          </div>
        </section>
      </div>

      <AdPrivacyChoices adsEnabled={adsEnabled} />

      <DeleteAccountCard canDeleteAccount={deletion.canDeleteAccount} workspaceName={deletion.workspaceName} />
    </AppShell>
  );
}
