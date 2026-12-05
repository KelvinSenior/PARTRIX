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
    <AppShell user={user}>
      <PageHeader
        title="Settings"
        description="Your business details, rental and payment rules, invoices, team and activity history."
      />

      <section className={appCard} aria-labelledby="workspace-settings-heading">
        <h2 id="workspace-settings-heading" className={appSectionTitle}>Workspace</h2>
        <p className={`${appSubtitle} mt-1`}>Business identity, rental terms, deposits, payments, invoices, notifications and regional formats.</p>
        <div className="mt-6">
          {canManageSettings ? (
            <SettingsForm initialSettings={settings} />
          ) : (
            <p className={appAlertInfo}>Workspace settings can only be changed by an administrator.</p>
          )}
        </div>
      </section>

      <section className={appCard} aria-labelledby="team-heading">
        <h2 id="team-heading" className={appSectionTitle}>Team</h2>
        <p className={`${appSubtitle} mt-1`}>Invite people, set their role, and help them back in if they forget their password.</p>
        <TeamMembersPanel canManageMembers={canManageMembers} />
      </section>

      {canReadAudit ? (
        <section className={appCard} aria-labelledby="audit-heading">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="audit-heading" className={appSectionTitle}>Activity log</h2>
              <p className={`${appSubtitle} mt-1`}>Who changed what, newest first.</p>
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
        </section>
      ) : null}
    </AppShell>
  );
}
