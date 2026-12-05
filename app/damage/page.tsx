import Link from "next/link";
import { getCurrentTenantUser } from "@/lib/tenant";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import PageHeader from "@/components/layout/PageHeader";
import { listDamageReports } from "@/services/damage";
import { getOrganizationSettings } from "@/services/settings";
import { ShieldCheck } from "lucide-react";
import { hasPermission } from "@/lib/rolePolicy";
import DamageCard from "@/components/damage/DamageCard";
import { EmptyState } from "@/components/ui";
import Pagination from "@/components/ui/Pagination";
import { parsePageParams } from "@/lib/pagination";
import { appBtnPrimary } from "@/lib/appStyles";

export default async function DamagePage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const user = await getCurrentTenantUser();
  if (!user) redirect("/login");

  const [result, settings] = await Promise.all([
    listDamageReports(parsePageParams(await searchParams, { defaultPageSize: 20 })),
    getOrganizationSettings(),
  ]);
  const items = result.items;

  return (
    <AppShell user={user}>
      <PageHeader
        title="Damage reports"
        description="Damaged or lost items, open reports first. Resolving a report updates stock counts."
        actions={
          hasPermission(user.role, "damage:report") ? (
            <Link href="/damage/add" className={appBtnPrimary}>
              <Plus className="h-4 w-4" aria-hidden />
              Report damage
            </Link>
          ) : null
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No damage reported"
          description="Damage recorded during returns, or reported here, will be listed for follow-up."
          action={
            <Link href="/damage/add" className={appBtnPrimary}>
              Add report
            </Link>
          }
        />
      ) : (
        <div className="grid gap-3">
          {items.map((item) => (
            <DamageCard key={item.id} d={item} settings={settings} />
          ))}
        </div>
      )}
      <Pagination currentPage={result.page} totalPages={result.pageCount} totalItems={result.total} basePath="/damage" label="Damage report pages" />
    </AppShell>
  );
}
