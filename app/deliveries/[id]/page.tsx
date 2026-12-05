import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { CalendarClock, FileText, MapPin, Truck, User } from "lucide-react";
import { getCurrentTenantUser } from "@/lib/tenant";
import AppShell from "@/components/layout/AppShell";
import PageHeader from "@/components/layout/PageHeader";
import { getDelivery } from "@/services/delivery";
import { getOrganizationSettings } from "@/services/settings";
import { appCard, appEyebrow, appSectionTitle } from "@/lib/appStyles";
import { formatDateTime } from "@/lib/branding";
import DeliveryStatusControls from "@/components/delivery/DeliveryStatusControls";
import StatusBadge from "@/components/ui/StatusBadge";

export default async function DeliveryDetails({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentTenantUser();
  if (!user) redirect("/login");

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();

  const [d, settings] = await Promise.all([getDelivery(id), getOrganizationSettings()]);
  if (!d) notFound();

  const facts = [
    { icon: CalendarClock, label: "Scheduled for", value: formatDateTime(d.scheduledAt, settings) },
    { icon: MapPin, label: "Address", value: d.address },
    { icon: User, label: "Driver", value: d.driver || "Not assigned" },
    { icon: Truck, label: "Vehicle", value: d.vehicle || "Not assigned" },
  ];
  const timeline = [
    { label: "Created", value: d.createdAt },
    { label: "Delivered", value: d.deliveredAt },
    { label: "Picked up", value: d.pickupAt },
  ].filter((entry) => entry.value);

  return (
    <AppShell user={user}>
      <PageHeader
        back={{ href: "/deliveries", label: "Deliveries" }}
        title={d.customerName ? `Delivery for ${d.customerName}` : "Delivery"}
        meta={
          <>
            <StatusBadge status={d.status} />
            {d.bookingId ? (
              <Link href={`/bookings/${d.bookingId}`} className="font-mono text-sm text-cyan-700 hover:underline dark:text-cyan-300">
                {d.bookingNumber ?? "View booking"}
              </Link>
            ) : null}
          </>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <section className={appCard} aria-labelledby="delivery-info-heading">
            <h2 id="delivery-info-heading" className={appSectionTitle}>Delivery details</h2>
            <dl className="mt-4 grid gap-5 sm:grid-cols-2">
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
            <div className="mt-5 flex items-start gap-3 border-t border-slate-100 pt-5 dark:border-white/5">
              <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-300">
                <FileText className="h-[18px] w-[18px]" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className={appEyebrow}>Instructions</p>
                <p className="mt-0.5 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">{d.instructions || "No special instructions."}</p>
              </div>
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className={appCard} aria-labelledby="delivery-status-heading">
            <h2 id="delivery-status-heading" className={appSectionTitle}>Status</h2>
            <div className="mt-4">
              <DeliveryStatusControls delivery={d} />
            </div>
          </section>

          <section className={appCard} aria-labelledby="delivery-timeline-heading">
            <h2 id="delivery-timeline-heading" className={appSectionTitle}>Timeline</h2>
            <ol className="mt-4 space-y-3 border-l border-slate-200 pl-4 dark:border-white/10">
              {timeline.map((entry) => (
                <li key={entry.label} className="relative">
                  <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-cyan-500 dark:border-slate-900" aria-hidden />
                  <p className="text-sm font-medium text-slate-900 dark:text-white">{entry.label}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{formatDateTime(entry.value, settings)}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
