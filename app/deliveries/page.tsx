import Link from "next/link";
import { getCurrentTenantUser } from "@/lib/tenant";
import AppShell from "@/components/layout/AppShell";
import PageHeader from "@/components/layout/PageHeader";
import DeliveryCard from "@/components/delivery/DeliveryCard";
import { listDeliveries } from "@/services/delivery";
import { getOrganizationSettings } from "@/services/settings";
import { Truck } from "lucide-react";
import { redirect } from "next/navigation";
import { appBtnPrimary } from "@/lib/appStyles";
import { Plus } from "lucide-react";
import { EmptyState } from "@/components/ui";
import Pagination from "@/components/ui/Pagination";
import { parsePageParams } from "@/lib/pagination";

export default async function DeliveriesPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const user = await getCurrentTenantUser();
  if (!user) redirect("/login");
  const [result, settings] = await Promise.all([
    listDeliveries(parsePageParams(await searchParams, { defaultPageSize: 24 })),
    getOrganizationSettings(),
  ]);
  const deliveries = result.items;

  return (
    <AppShell user={user}>
      <PageHeader
        title="Deliveries"
        description="Drop-offs and pickups for your bookings, newest schedule first."
        actions={
          <Link href="/deliveries/add" className={appBtnPrimary}>
            <Plus className="h-4 w-4" aria-hidden />
            New delivery
          </Link>
        }
      />

      {deliveries.length === 0 ? (
        <EmptyState
          icon={Truck}
          title="No deliveries scheduled"
          description="Schedule a delivery for a confirmed booking and track it from dispatch to pickup."
          action={
            <Link href="/deliveries/add" className={appBtnPrimary}>
              New delivery
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {deliveries.map((d) => (
            <DeliveryCard key={d.id} delivery={d} settings={settings} />
          ))}
        </div>
      )}
      <Pagination currentPage={result.page} totalPages={result.pageCount} totalItems={result.total} basePath="/deliveries" label="Deliveries pages" />
    </AppShell>
  );
}

