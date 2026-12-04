import { redirect } from "next/navigation";
import { getCurrentTenantUser } from "@/lib/tenant";
import AppShell from "@/components/layout/AppShell";
import StatsCard from "@/components/dashboard/StatsCard";
import RevenueChart from "@/components/dashboard/RevenueChart";
import BookingChart from "@/components/dashboard/BookingChart";
import RecentBookings from "@/components/dashboard/RecentBookings";
import InventoryAlerts from "@/components/dashboard/InventoryAlerts";
import QuickActions from "@/components/dashboard/QuickActions";
import { getDashboardData } from "@/services/dashboard";
import { getOrganizationSettings } from "@/services/settings";
import { formatAmount } from "@/lib/branding";

export default async function DashboardPage() {
  const user = await getCurrentTenantUser();

  if (!user) {
    redirect("/login");
  }

  const [data, settings] = await Promise.all([getDashboardData(), getOrganizationSettings()]);
  const canReadFinance = data.financeSummary !== null;

  return (
    <AppShell user={user}>
      <div className={`grid auto-rows-fr gap-4 md:grid-cols-2 ${canReadFinance ? "xl:grid-cols-4" : "xl:grid-cols-3"}`}>
        <StatsCard icon="briefcase" label="Active bookings" value={data.activeBookings.toString()} />
        {data.financeSummary ? (
          <StatsCard icon="wallet" label="Revenue" value={formatAmount(data.financeSummary.totals.revenue, settings)} highlight />
        ) : null}
        <StatsCard icon="package" label="Inventory alerts" value={data.stockAlertCount.toString()} />
        <StatsCard icon="truck" label="Pending deliveries" value={data.pendingDeliveries.toString()} />
      </div>

      <div className={canReadFinance ? "grid gap-5 lg:grid-cols-[1.3fr_0.7fr]" : ""}>
        {data.financeSummary ? <RevenueChart financeSummary={data.financeSummary} settings={settings} /> : null}
        <QuickActions />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <BookingChart weekdayCounts={data.weekdayCounts} totalBookings={data.totalBookings} />
        <InventoryAlerts items={data.stockAlerts} total={data.stockAlertCount} />
      </div>

      <RecentBookings bookings={data.recentBookings} settings={settings} />
    </AppShell>
  );
}
