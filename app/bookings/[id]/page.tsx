import { z } from "zod";
import { notFound, redirect } from "next/navigation";
import { getCurrentTenantUser } from "@/lib/tenant";
import Link from "next/link";
import { getBooking } from "@/services/booking";
import AppShell from "@/components/layout/AppShell";
import BookingPaymentForm from "@/components/bookings/BookingPaymentForm";
import BookingReturnForm from "@/components/bookings/BookingReturnForm";
import BookingStatusControls from "@/components/bookings/BookingStatusControls";
import InvoiceActions from "@/components/bookings/InvoiceActions";
import BookingItemEditor from "@/components/bookings/BookingItemEditor";
import { appCard, appEyebrow, appMuted, appSectionTitle, appTable, appTableWrap, appTd, appTh, appTr } from "@/lib/appStyles";
import PageHeader from "@/components/layout/PageHeader";
import StatusBadge, { humanizeStatus } from "@/components/ui/StatusBadge";
import { CreditCard } from "lucide-react";
import { listPayments } from "@/services/finance";
import { hasPermission } from "@/lib/rolePolicy";
import { getOrganizationSettings } from "@/services/settings";
import { formatAmount, formatDate } from "@/lib/branding";
import { getWorkspacePlan } from "@/services/plans";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function BookingDetailPage({ params }: PageProps) {
  const user = await getCurrentTenantUser();

  if (!user) {
    redirect("/login");
  }

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    notFound();
  }

  // Staff can view bookings without finance access; only load payments when allowed.
  const canReadFinance = hasPermission(user.role, "finance:read");
  const [booking, bookingPayments, settings, plan] = await Promise.all([
    getBooking(id),
    canReadFinance ? listPayments(undefined, undefined, { bookingId: id }) : Promise.resolve([]),
    getOrganizationSettings(),
    getWorkspacePlan(user.organizationId!),
  ]);

  if (!booking) {
    notFound();
  }

  const fullName = `${booking.customer.firstName} ${booking.customer.lastName ?? ""}`.trim();
  const itemsSubtotal = booking.bookingItems.reduce((sum, item) => sum + item.totalPrice, 0);
  const summaryRows: Array<{ label: string; value: number; tone?: string }> = [
    { label: "Items", value: itemsSubtotal },
    { label: "Delivery fee", value: booking.deliveryFee },
    { label: "Setup fee", value: booking.setupFee },
    { label: "Discount", value: -booking.discount },
  ];
  const depositRows = [
    { label: "Required", value: booking.depositAmount },
    { label: "Paid", value: booking.depositPaid },
    { label: "Refunded", value: booking.depositRefunded },
    { label: "Still to collect", value: booking.depositOutstanding },
  ];
  const keyDates = [
    { label: "Event", value: formatDate(booking.eventDate, settings) },
    { label: "Delivery", value: booking.deliveryDate ? formatDate(booking.deliveryDate, settings) : "Not set" },
    { label: "Return", value: booking.returnDate ? formatDate(booking.returnDate, settings) : "Open" },
  ];

  return (
    <AppShell user={user}>
      <PageHeader
        back={{ href: "/bookings", label: "Bookings" }}
        title={<span className="font-mono">{booking.bookingNumber}</span>}
        meta={
          <>
            <StatusBadge status={booking.status} />
            <StatusBadge status={booking.depositStatus} label={`Deposit ${humanizeStatus(booking.depositStatus).toLowerCase()}`} />
            {booking.refundStatus !== "NONE" ? <StatusBadge status={booking.refundStatus} label={`Refund ${humanizeStatus(booking.refundStatus).toLowerCase()}`} /> : null}
          </>
        }
      />

      {/* Key facts */}
      <section className={`${appCard} grid gap-5 sm:grid-cols-2 lg:grid-cols-[1.4fr_repeat(3,minmax(0,1fr))_1fr]`} aria-label="Booking summary">
        <div className="min-w-0">
          <p className={appEyebrow}>Customer</p>
          <Link href={`/customers/${booking.customer.id}`} className="mt-1 block truncate text-base font-semibold text-slate-900 hover:text-cyan-700 hover:underline dark:text-white dark:hover:text-cyan-300">
            {fullName || "Customer"}
          </Link>
          <p className="truncate text-sm text-slate-500 dark:text-slate-400">
            {[booking.customer.phone, booking.customer.email].filter(Boolean).join(" · ") || booking.customer.company || "No contact details"}
          </p>
        </div>
        {keyDates.map((entry) => (
          <div key={entry.label}>
            <p className={appEyebrow}>{entry.label}</p>
            <p className="mt-1 text-base font-semibold text-slate-900 dark:text-white">{entry.value}</p>
          </div>
        ))}
        <div className="sm:col-span-2 lg:col-span-1 lg:text-right">
          <p className={appEyebrow}>Balance due</p>
          <p className={`mt-1 text-xl font-semibold tabular-nums ${booking.balanceDue > 0 ? "text-amber-700 dark:text-amber-300" : "text-emerald-700 dark:text-emerald-300"}`}>
            {formatAmount(booking.balanceDue, settings)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">of {formatAmount(booking.totalAmount, settings)} total</p>
        </div>
        {booking.notes ? (
          <div className="border-t border-slate-100 pt-4 sm:col-span-2 lg:col-span-5 dark:border-white/5">
            <p className={appEyebrow}>Notes</p>
            <p className="mt-1 whitespace-pre-line text-sm text-slate-700 dark:text-slate-300">{booking.notes}</p>
          </div>
        ) : null}
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <BookingItemEditor key={booking.updatedAt} booking={booking} settings={settings} />

          {canReadFinance ? (
            <section className={appCard} aria-labelledby="payment-history-heading">
              <div className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-slate-400" aria-hidden />
                <h2 id="payment-history-heading" className={appSectionTitle}>Payment history</h2>
              </div>
              {bookingPayments.length === 0 ? (
                <p className={`${appMuted} mt-3`}>No payments recorded yet.</p>
              ) : (
                <div className={`${appTableWrap} mt-3`}>
                  <table className={`${appTable} !min-w-[520px]`}>
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-white/10">
                        <th className={appTh}>Date</th>
                        <th className={appTh}>Type</th>
                        <th className={appTh}>Method</th>
                        <th className={appTh}>Status</th>
                        <th className={`${appTh} text-right`}>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bookingPayments.map((p) => (
                        <tr key={p.id} className={appTr}>
                          <td className={`${appTd} whitespace-nowrap`}>{formatDate(p.processedAt ?? p.createdAt, settings)}</td>
                          <td className={appTd}>{humanizeStatus(p.type)}</td>
                          <td className={appTd}>
                            {humanizeStatus(p.method)}
                            {p.transactionReference ? <span className="block text-xs text-slate-500 dark:text-slate-400">Ref {p.transactionReference}</span> : null}
                          </td>
                          <td className={appTd}><StatusBadge status={p.status} size="sm" /></td>
                          <td className={`${appTd} whitespace-nowrap text-right font-semibold ${p.type === "REFUND" ? "text-rose-700 dark:text-rose-300" : "text-slate-900 dark:text-white"}`}>
                            {p.type === "REFUND" ? "−" : ""}{formatAmount(p.amount, settings)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ) : null}

          {/* Returns only make sense once items can be out with the customer. */}
          {["CONFIRMED", "IN_PROGRESS"].includes(booking.status) && (
            <BookingReturnForm booking={booking} />
          )}
        </div>

        <div className="space-y-6 xl:sticky xl:top-24">
          {hasPermission(user.role, "bookings:status") || hasPermission(user.role, "bookings:cancel") ? (
            <BookingStatusControls booking={booking} />
          ) : null}

          <section className={appCard} aria-labelledby="money-heading">
            <h2 id="money-heading" className={appSectionTitle}>Charges</h2>
            <dl className="mt-3 space-y-2 text-sm">
              {summaryRows.map(({ label, value }) => (
                <div key={label} className="flex justify-between gap-3">
                  <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
                  <dd className={`tabular-nums ${value < 0 ? "text-rose-700 dark:text-rose-300" : "text-slate-900 dark:text-slate-100"}`}>
                    {value < 0 ? `−${formatAmount(Math.abs(value), settings)}` : formatAmount(value, settings)}
                  </dd>
                </div>
              ))}
              <div className="flex justify-between gap-3 border-t border-slate-100 pt-2 font-semibold dark:border-white/10">
                <dt className="text-slate-900 dark:text-white">Total</dt>
                <dd className="tabular-nums text-slate-900 dark:text-white">{formatAmount(booking.totalAmount, settings)}</dd>
              </div>
            </dl>

            <h3 className="mt-5 text-sm font-semibold text-slate-900 dark:text-white">Refundable deposit</h3>
            <dl className="mt-2 space-y-2 text-sm">
              {depositRows.map(({ label, value }) => (
                <div key={label} className="flex justify-between gap-3">
                  <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
                  <dd className="tabular-nums text-slate-900 dark:text-slate-100">{formatAmount(value, settings)}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-white/[0.04]">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Balance due</span>
              <span className={`text-base font-semibold tabular-nums ${booking.balanceDue > 0 ? "text-amber-700 dark:text-amber-300" : "text-emerald-700 dark:text-emerald-300"}`}>
                {formatAmount(booking.balanceDue, settings)}
              </span>
            </div>
          </section>

          {hasPermission(user.role, "finance:record") ? <BookingPaymentForm bookingId={booking.id} settings={settings} /> : null}

          {canReadFinance ? <InvoiceActions bookingId={booking.id} customerEmail={booking.customer.email} showPromo={plan.features.showPromotions} /> : null}
        </div>
      </div>
    </AppShell>
  );
}
