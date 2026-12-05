import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { Pencil } from "lucide-react";
import { getCurrentTenantUser } from "@/lib/tenant";
import AppShell from "@/components/layout/AppShell";
import PageHeader from "@/components/layout/PageHeader";
import StatsCard from "@/components/dashboard/StatsCard";
import { getCustomerDetail, getCustomerBookings, getCustomerAnalytics } from "@/services/customer";
import { getOrganizationSettings } from "@/services/settings";
import { formatAmount, formatDate } from "@/lib/branding";
import { hasPermission } from "@/lib/rolePolicy";
import { appBtnPrimary, appCard, appTable, appTd, appTh, appTr } from "@/lib/appStyles";
import StatusBadge from "@/components/ui/StatusBadge";

export default async function CustomerDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentTenantUser();
  if (!user) redirect("/login");

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();

  const canReadFinance = hasPermission(user.role, "finance:read");
  const canEdit = hasPermission(user.role, "customers:write");
  const [customer, bookings, analytics, settings] = await Promise.all([
    getCustomerDetail(id),
    getCustomerBookings(id),
    canReadFinance ? getCustomerAnalytics(id) : Promise.resolve(null),
    getOrganizationSettings(),
  ]);
  if (!customer) notFound();

  return (
    <AppShell user={user}>
      <PageHeader
        back={{ href: "/customers", label: "Customers" }}
        title={`${customer.firstName} ${customer.lastName ?? ""}`.trim()}
        description={customer.company ?? undefined}
        actions={canEdit ? (
          <Link href={`/customers/${customer.id}/edit`} className={appBtnPrimary}>
            <Pencil className="h-4 w-4" aria-hidden /> Edit
          </Link>
        ) : undefined}
      />

      <div className={`grid gap-4 sm:grid-cols-2 ${canReadFinance ? "lg:grid-cols-4" : "lg:grid-cols-1"}`}>
        <StatsCard icon="package" label="Total bookings" value={customer.bookingCount.toString()} />
        {analytics ? <>
          <StatsCard icon="dollarSign" label="Total spent" value={formatAmount(analytics.totalRevenue, settings)} highlight />
          <StatsCard icon="wallet" label="Total paid" value={formatAmount(analytics.totalPaid, settings)} />
          <StatsCard icon="receipt" label="Outstanding" value={formatAmount(analytics.totalOutstanding, settings)} />
        </> : null}
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <div className={appCard}>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">Contact information</h3>
          <dl className="mt-4 space-y-3 text-sm">
            {[
              ["Email", customer.email],
              ["Phone", customer.phone],
              ["Address", customer.address],
            ].filter(([, value]) => value).map(([label, value]) => (
              <div key={label}>
                <dt className="text-slate-500 dark:text-zinc-400">{label}</dt>
                <dd className="break-words font-medium text-slate-900 dark:text-white">{value}</dd>
              </div>
            ))}
            {!customer.email && !customer.phone && !customer.address ? (
              <p className="text-slate-500 dark:text-zinc-400">No contact details saved.</p>
            ) : null}
          </dl>
        </div>

        {analytics ? (
          <div className={appCard}>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">Analytics</h3>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-slate-500 dark:text-zinc-400">Average order value</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">{formatAmount(analytics.avgOrderValue, settings)}</dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-zinc-400">Last booking</dt>
                <dd className="font-medium text-slate-900 dark:text-white">
                  {customer.lastBookingDate ? formatDate(customer.lastBookingDate, settings) : "No bookings yet"}
                </dd>
              </div>
            </dl>
          </div>
        ) : null}
      </div>

      <div className={appCard}>
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">Booking history</h3>
        <div className="mt-4 overflow-x-auto">
          {bookings.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-zinc-400">No bookings yet</p>
          ) : (
            <table className={`${appTable} !min-w-[560px]`}>
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10">
                  <th className={appTh}>Booking</th>
                  <th className={appTh}>Event</th>
                  <th className={appTh}>Items</th>
                  {canReadFinance ? <>
                    <th className={`${appTh} text-right`}>Total</th>
                    <th className={`${appTh} text-right`}>Balance</th>
                  </> : null}
                  <th className={appTh}>Status</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((b) => (
                  <tr key={b.id} className={appTr}>
                    <td className={appTd}>
                      <Link href={`/bookings/${b.id}`} className="font-mono text-cyan-700 hover:underline dark:text-cyan-300">
                        {b.bookingNumber}
                      </Link>
                    </td>
                    <td className={appTd}>{formatDate(b.eventDate, settings)}</td>
                    <td className={appTd}>{b.itemCount}</td>
                    {canReadFinance ? <>
                      <td className={`${appTd} text-right`}>{formatAmount(b.totalAmount ?? 0, settings)}</td>
                      <td className={`${appTd} text-right ${(b.balanceDue ?? 0) > 0 ? "font-medium text-amber-700 dark:text-amber-300" : ""}`}>{formatAmount(b.balanceDue ?? 0, settings)}</td>
                    </> : null}
                    <td className={appTd}>
                      <StatusBadge status={b.status} size="sm" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </AppShell>
  );
}
