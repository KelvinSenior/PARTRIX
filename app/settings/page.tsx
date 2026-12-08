import { redirect } from "next/navigation";
import { getCurrentTenantUser } from "@/lib/tenant";
import AppShell from "@/components/layout/AppShell";
import PageHeader from "@/components/layout/PageHeader";
import { getOrganizationSettings } from "@/services/settings";
import { listActivityLogs } from "@/services/audit";
import { appAlertInfo, appCard, appSectionTitle, appSubtitle } from "@/lib/appStyles";
import SettingsForm from "@/components/settings/SettingsForm";
import TeamMembersPanel from "@/components/settings/TeamMembersPanel";
import SettingsRefreshButton from "@/components/settings/SettingsRefreshButton";
import SettingsNav, { type SettingsNavItem } from "@/components/settings/SettingsNav";
import AuditLogPanel from "@/components/settings/AuditLogPanel";
import Pagination from "@/components/ui/Pagination";
import { parsePageParams } from "@/lib/pagination";
import { hasPermission } from "@/lib/rolePolicy";
import PlanPanel from "@/components/settings/PlanPanel";
import DeleteWorkspaceCard from "@/components/account/DeleteWorkspaceCard";
import { getDeletionOptions } from "@/services/accountDeletion";
import { getPlanUsage, getWorkspacePlan } from "@/services/plans";
import { isNativeAppRequest } from "@/lib/nativeAppServer";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ auditPage?: string }> }) {
  const user = await getCurrentTenantUser();

  if (!user) {
    redirect("/login");
  }

  const settings = await getOrganizationSettings();
  const canManageSettings = hasPermission(user.role, "settings:manage");
  const canManageMembers = hasPermission(user.role, "members:manage");
  const canReadAudit = hasPermission(user.role, "audit:read");
  const [plan, usage, deletion, native] = await Promise.all([
    getWorkspacePlan(user.organizationId!),
    getPlanUsage(user.organizationId!, settings.localization.timeZone),
    getDeletionOptions(user.id),
    isNativeAppRequest(),
  ]);
  const auditPage = canReadAudit
    ? await listActivityLogs(parsePageParams(await searchParams, { pageKey: "auditPage", defaultPageSize: 50 }))
    : null;

  const navItems: SettingsNavItem[] = [
    ...(canManageSettings
      ? [
          { id: "business", label: "Business profile" },
          { id: "regional", label: "Currency & region" },
          { id: "rentals", label: "Rentals & deposits" },
          { id: "payments", label: "Payments & invoices" },
          { id: "notifications", label: "Notifications" },
        ]
      : [{ id: "workspace", label: "Workspace" }]),
    { id: "plan", label: "Plan & usage" },
    { id: "team", label: "Team" },
    ...(canReadAudit ? [{ id: "activity", label: "Activity log" }] : []),
    ...(deletion.canDeleteWorkspace ? [{ id: "danger", label: "Delete workspace" }] : []),
  ];

  return (
    <AppShell user={user}>
      <PageHeader title="Settings" description="Your business details, money and rental rules, team and activity history." />

      <div className="grid gap-6 lg:grid-cols-[200px_minmax(0,1fr)] lg:items-start">
        <SettingsNav items={navItems} />

        <div className="min-w-0 space-y-6">
          {canManageSettings ? (
            <SettingsForm initialSettings={settings} />
          ) : (
            <section id="workspace" aria-labelledby="workspace-heading" className={`${appCard} scroll-mt-24`}>
              <h2 id="workspace-heading" className={appSectionTitle}>Workspace</h2>
              <p className={`${appAlertInfo} mt-4`}>Only an administrator can change workspace settings.</p>
            </section>
          )}

          <PlanPanel plan={plan} usage={usage} settings={settings} native={native} />

          <section id="team" aria-labelledby="team-heading" className={`${appCard} scroll-mt-24`}>
            <h2 id="team-heading" className={appSectionTitle}>Team</h2>
            <p className={`${appSubtitle} mt-1`}>Invite people, choose what they can do, and help them back in if they forget their password.</p>
            <TeamMembersPanel canManageMembers={canManageMembers} currentUserId={user.id} settings={settings} />
          </section>

          {canReadAudit && auditPage ? (
            <section id="activity" aria-labelledby="activity-heading" className={`${appCard} scroll-mt-24`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 id="activity-heading" className={appSectionTitle}>Activity log</h2>
                  <p className={`${appSubtitle} mt-1`}>Who changed what, newest first. {auditPage.total.toLocaleString()} entries in total.</p>
                </div>
                <SettingsRefreshButton />
              </div>
              <div className="mt-5">
                <AuditLogPanel logs={auditPage.items} settings={settings} />
                {auditPage.pageCount > 1 ? (
                  <div className="mt-4">
                    <Pagination currentPage={auditPage.page} totalPages={auditPage.pageCount} totalItems={auditPage.total} basePath="/settings" pageKey="auditPage" hash="activity" label="Activity log pages" />
                  </div>
                ) : null}
              </div>
            </section>
          ) : null}

          {deletion.canDeleteWorkspace && deletion.workspaceName ? <DeleteWorkspaceCard workspaceName={deletion.workspaceName} /> : null}
        </div>
      </div>
    </AppShell>
  );
}
