import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentTenantUser } from "@/lib/tenant";
import AppShell from "@/components/layout/AppShell";
import PageHeader from "@/components/layout/PageHeader";
import StatsCard from "@/components/dashboard/StatsCard";
import RevenueChart from "@/components/dashboard/RevenueChart";
import BookingChart from "@/components/dashboard/BookingChart";
import RecentBookings from "@/components/dashboard/RecentBookings";
import InventoryAlerts from "@/components/dashboard/InventoryAlerts";
import QuickActions from "@/components/dashboard/QuickActions";
import { getDashboardData } from "@/services/dashboard";
import { getOrganizationSettings } from "@/services/settings";
import { getCalendarDateStart } from "@/services/inventoryAvailability";
import { formatAmount } from "@/lib/branding";
import { appBtnSecondary } from "@/lib/appStyles";
import { CalendarRange } from "lucide-react";

function greetingFor(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default async function DashboardPage() {
  const user = await getCurrentTenantUser();

  if (!user) {
    redirect("/login");
  }

  const [data, settings] = await Promise.all([getDashboardData(), getOrganizationSettings()]);
  const timeZone = settings.localization.timeZone || "UTC";
  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" }).format(now));
  const todayLabel = new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "long", day: "numeric", month: "long" }).format(now);
  const currentMonth = getCalendarDateStart(now, timeZone).toISOString().slice(0, 7);
  const firstName = user.name?.trim().split(/\s+/)[0];
  const finance = data.financeSummary;

  return (
    <AppShell user={user}>
      <PageHeader
        eyebrow={todayLabel}
        title={`${greetingFor(hour)}${firstName ? `, ${firstName}` : ""}`}
        description="Here is what needs your attention across bookings, stock and deliveries."
        actions={
          <Link href="/calendar" className={appBtnSecondary}>
            <CalendarRange className="h-4 w-4" aria-hidden /> Open calendar
          </Link>
        }
      />

      <div className={`grid gap-4 sm:grid-cols-2 ${finance ? "xl:grid-cols-4" : "xl:grid-cols-3"}`}>
        <StatsCard icon="briefcase" label="Active bookings" value={data.activeBookings.toLocaleString()} hint="Pending, confirmed and on rent" href="/bookings" highlight />
        {finance ? (
          <StatsCard
            icon="wallet"
            label="Outstanding balance"
            value={formatAmount(finance.totals.outstanding, settings)}
            hint={`Revenue to date ${formatAmount(finance.totals.revenue, settings)}`}
            href="/finance"
            tone={finance.totals.outstanding > 0 ? "warning" : "default"}
          />
        ) : null}
        <StatsCard
          icon="package"
          label="Stock alerts"
          value={data.stockAlertCount.toLocaleString()}
          hint={data.stockAlertCount > 0 ? "Items at or below their minimum today" : "All items above minimum"}
          href="/inventory"
          tone={data.stockAlertCount > 0 ? "danger" : "default"}
        />
        <StatsCard icon="truck" label="Open deliveries" value={data.pendingDeliveries.toLocaleString()} hint="Scheduled or on the road" href="/deliveries" />
      </div>

      <div className={`grid items-start gap-6 ${finance ? "xl:grid-cols-[minmax(0,1fr)_340px]" : "lg:grid-cols-[minmax(0,1fr)_340px]"}`}>
        <div className="min-w-0 space-y-6">
          {finance ? <RevenueChart financeSummary={finance} settings={settings} endMonth={currentMonth} months={6} /> : null}
          <RecentBookings bookings={data.recentBookings} settings={settings} />
        </div>
        <div className="space-y-6">
          <QuickActions role={user.role} />
          <InventoryAlerts items={data.stockAlerts} total={data.stockAlertCount} />
          <BookingChart weekdayCounts={data.weekdayCounts} totalBookings={data.totalBookings} />
        </div>
      </div>
    </AppShell>
  );
}
