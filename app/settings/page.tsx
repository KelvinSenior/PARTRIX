import { redirect } from "next/navigation";
import { getCurrentTenantUser } from "@/lib/tenant";
import AppShell from "@/components/layout/AppShell";
import PageHeader from "@/components/layout/PageHeader";
import { getOrganizationSettings } from "@/services/settings";
import { listActivityLogs } from "@/services/audit";
import { appCard, appBtnSecondary } from "@/lib/appStyles";
import SettingsForm from "@/components/settings/SettingsForm";
import TeamMembersPanel from "@/components/settings/TeamMembersPanel";
import LogoutButton from "@/components/auth/LogoutButton";
import SettingsRefreshButton from "@/components/settings/SettingsRefreshButton";
import AuditLogPanel from "@/components/settings/AuditLogPanel";
import Pagination from "@/components/ui/Pagination";
import { parsePageParams } from "@/lib/pagination";
import { hasPermission } from "@/lib/rolePolicy";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ auditPage?: string }> }) {
  const user = await getCurrentTenantUser();

  if (!user) {
    redirect("/login");
  }

  const settings = await getOrganizationSettings();
  const canManageSettings = hasPermission(user.role, "settings:manage");
  const canManageMembers = hasPermission(user.role, "members:manage");
  const canReadAudit = hasPermission(user.role, "audit:read");
  const auditPage = canReadAudit
    ? await listActivityLogs(parsePageParams(await searchParams, { pageKey: "auditPage", defaultPageSize: 50 }))
    : null;

  return (
    <AppShell user={user} showFab={false}>
      <PageHeader
        eyebrow="Settings"
        title="Workspace configuration"
        description="Manage your business settings, payment preferences, deposit policy, invoice branding, and audit history."
      />

      <div className="mx-auto w-full max-w-[1500px]">
        <div className="grid w-full items-stretch gap-5 xl:grid-cols-[1.4fr_0.6fr]">
          <section className={`${appCard} h-full w-full`}>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Workspace settings</h2>
            <p className="mt-2 text-sm text-zinc-400">
              Update business, rental, payment, invoice, notification, and appearance preferences for your organization.
            </p>
            <div className="mt-6">
              {canManageSettings ? (
                <SettingsForm initialSettings={settings} />
              ) : (
                <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-zinc-300">
                  Workspace settings can only be changed by an administrator.
                </p>
              )}
            </div>

            <TeamMembersPanel canManageMembers={canManageMembers} />

            <div className="mt-6 rounded-2xl border border-rose-400/15 bg-rose-500/8 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">Sign out</p>
                  <p className="mt-1 text-sm text-zinc-400">End your current session from this workspace.</p>
                </div>
                <LogoutButton className={`${appBtnSecondary} border-rose-400/20 bg-rose-500/10 text-rose-100 hover:bg-rose-500/15`} label="Log out" />
              </div>
            </div>
          </section>

          {canReadAudit ? <section className={`${appCard} h-full w-full`}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.22em] text-cyan-200/75">Audit log</p>
                <h3 className="mt-2 text-lg font-semibold text-slate-900 dark:text-white">Recent activity</h3>
              </div>
              <SettingsRefreshButton />
            </div>

            <div className="mt-5">
              <AuditLogPanel logs={auditPage?.items ?? []} />
              {auditPage ? (
                <div className="mt-4">
                  <Pagination currentPage={auditPage.page} totalPages={auditPage.pageCount} totalItems={auditPage.total} basePath="/settings" pageKey="auditPage" label="Audit log pages" />
                </div>
              ) : null}
            </div>
          </section> : null}
        </div>
      </div>
    </AppShell>
  );
}
