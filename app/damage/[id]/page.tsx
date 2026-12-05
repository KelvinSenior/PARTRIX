import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { CalendarClock, Hash, Package } from "lucide-react";
import { getCurrentTenantUser } from "@/lib/tenant";
import AppShell from "@/components/layout/AppShell";
import PageHeader from "@/components/layout/PageHeader";
import { getDamageReport } from "@/services/damage";
import { getOrganizationSettings } from "@/services/settings";
import { appCard, appEyebrow, appMuted, appSectionTitle } from "@/lib/appStyles";
import { formatDateTime } from "@/lib/branding";
import { hasPermission } from "@/lib/rolePolicy";
import DamageResolveForm from "@/components/damage/DamageResolveForm";
import StatusBadge from "@/components/ui/StatusBadge";

export default async function DamageDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentTenantUser();
  if (!user) redirect("/login");

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();

  const [d, settings] = await Promise.all([getDamageReport(id), getOrganizationSettings()]);
  if (!d) notFound();

  const facts = [
    { icon: Package, label: "Item", value: d.inventoryItemName ?? "Unknown item" },
    { icon: Hash, label: "Quantity damaged", value: `${d.quantity}` },
    { icon: CalendarClock, label: "Reported", value: formatDateTime(d.reportDate, settings) },
  ];

  return (
    <AppShell user={user}>
      <PageHeader
        back={{ href: "/damage", label: "Damage reports" }}
        title={d.inventoryItemName ?? "Damage report"}
        meta={
          <>
            <StatusBadge status={d.severity} label={`${d.severity.charAt(0)}${d.severity.slice(1).toLowerCase()} damage`} />
            <StatusBadge status={d.resolved ? "RESOLVED" : "OPEN"} label={d.resolved ? "Resolved" : "Open"} />
            {d.bookingId ? (
              <Link href={`/bookings/${d.bookingId}`} className="text-sm font-medium text-cyan-700 hover:underline dark:text-cyan-300">
                View booking
              </Link>
            ) : null}
          </>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className={appCard} aria-labelledby="incident-heading">
          <h2 id="incident-heading" className={appSectionTitle}>Incident</h2>
          <dl className="mt-4 grid gap-5 sm:grid-cols-3">
            {facts.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-300">
                  <Icon className="h-[18px] w-[18px]" aria-hidden />
                </span>
                <div className="min-w-0">
                  <dt className={appEyebrow}>{label}</dt>
                  <dd className="mt-0.5 break-words text-sm font-medium text-slate-900 dark:text-white">{value}</dd>
                </div>
              </div>
            ))}
          </dl>
          <div className="mt-5 border-t border-slate-100 pt-5 dark:border-white/5">
            <p className={appEyebrow}>Notes</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">{d.notes || "No notes were added."}</p>
          </div>
        </section>

        <section className={appCard} aria-labelledby="resolution-heading">
          <h2 id="resolution-heading" className={appSectionTitle}>Resolution</h2>
          {d.resolved ? (
            <p className={`${appMuted} mt-2`}>
              Resolved{d.resolvedAt ? ` on ${formatDateTime(d.resolvedAt, settings)}` : ""}.
            </p>
          ) : hasPermission(user.role, "damage:resolve") ? (
            <div className="mt-4">
              <DamageResolveForm damageReportId={d.id} />
            </div>
          ) : (
            <p className={`${appMuted} mt-2`}>This report is still open. A manager or admin can resolve it.</p>
          )}
        </section>
      </div>
    </AppShell>
  );
}
