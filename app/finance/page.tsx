import { redirect } from "next/navigation";
import { getCurrentTenantUser } from "@/lib/tenant";
import Link from "next/link";
import AppShell from "@/components/layout/AppShell";
import PageHeader from "@/components/layout/PageHeader";
import FinanceCards from "@/components/dashboard/FinanceCards";
import RevenueChart from "@/components/dashboard/RevenueChart";
import StatusBadge, { humanizeStatus } from "@/components/ui/StatusBadge";
import { FileDown, FileText } from "lucide-react";
import { getCalendarDateStart } from "@/services/inventoryAvailability";
import DateFilter from "@/components/dashboard/DateFilter";
import PaymentForm from "@/components/dashboard/PaymentForm";
import ExpenseForm from "@/components/dashboard/ExpenseForm";
import { getFinanceSummary, listPaymentsPage, listExpensesPage, getCustomerDebts } from "@/services/finance";
import Pagination from "@/components/ui/Pagination";
import FileDownloadLink from "@/components/ui/FileDownloadLink";
import { parsePageParams, toPaginated } from "@/lib/pagination";
import { getOrganizationSettings } from "@/services/settings";
import { appBtnSecondary, appCard, appMuted, appSectionTitle, appTable, appTableWrap, appTd, appTh, appTr } from "@/lib/appStyles";
import { formatAmount, formatDate } from "@/lib/branding";
import { hasPermission } from "@/lib/rolePolicy";
import { parseFinanceDateRange } from "@/lib/financeValidation";

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ start?: string; end?: string; paymentsPage?: string; expensesPage?: string }> }) {
  const user = await getCurrentTenantUser();
  if (!user) redirect("/login");

  const filters = await searchParams;
  const range = parseFinanceDateRange(filters.start, filters.end);
  if (!range.success) redirect("/finance");
  const { start, end } = range;

  const canReadFinance = hasPermission(user.role, "finance:read");
  const canReadExpenses = hasPermission(user.role, "expenses:read");
  const canRecordFinance = hasPermission(user.role, "finance:record");
  const canRecordExpenses = hasPermission(user.role, "expenses:record");

  const paymentsRequest = parsePageParams(filters, { pageKey: "paymentsPage", defaultPageSize: 8 });
  const expensesRequest = parsePageParams(filters, { pageKey: "expensesPage", defaultPageSize: 8 });
  const [summary, paymentsPage, expensesPage, debts, settings] = await Promise.all([
    canReadFinance ? getFinanceSummary(start, end) : Promise.resolve(null),
    canReadFinance ? listPaymentsPage(start, end, paymentsRequest) : Promise.resolve(toPaginated([], 0, paymentsRequest)),
    canReadExpenses ? listExpensesPage(start, end, expensesRequest) : Promise.resolve(toPaginated([], 0, expensesRequest)),
    canReadFinance ? getCustomerDebts() : Promise.resolve([]),
    getOrganizationSettings(),
  ]);

  const payments = paymentsPage.items;
  const expenses = expensesPage.items;
  const listParams = { start: filters.start, end: filters.end, paymentsPage: filters.paymentsPage, expensesPage: filters.expensesPage };
  const query = filters.start || filters.end
    ? `?${new URLSearchParams({ start: filters.start ?? "", end: filters.end ?? "" }).toString()}`
    : "";
  const canSeeReports = canReadFinance || canReadExpenses;

  // Chart window: the filtered months (up to 12), otherwise the last six months.
  const currentMonth = getCalendarDateStart(new Date(), settings.localization.timeZone || "UTC").toISOString().slice(0, 7);
  const chartEnd = filters.end?.slice(0, 7) ?? currentMonth;
  const monthsBetween = filters.start
    ? (Number(chartEnd.slice(0, 4)) - Number(filters.start.slice(0, 4))) * 12 + Number(chartEnd.slice(5, 7)) - Number(filters.start.slice(5, 7)) + 1
    : 6;
  const chartMonths = Math.min(12, Math.max(1, monthsBetween));
  const periodLabel = filters.start || filters.end
    ? `${filters.start ? formatDate(filters.start, settings) : "The beginning"} – ${filters.end ? formatDate(filters.end, settings) : "today"}`
    : "All time";

  return (
    <AppShell user={user}>
      <PageHeader
        title="Finance"
        description={canSeeReports
          ? "Payments, expenses, profit and money still owed by customers."
          : "Record payments and expenses for your workspace."}
        actions={
          canSeeReports ? (
            <>
              {canReadFinance ? (
                <FileDownloadLink href={`/api/finance/report-pdf${query}`} className={appBtnSecondary}>
                  <FileText className="h-4 w-4" aria-hidden /> PDF report
                </FileDownloadLink>
              ) : null}
              {canReadFinance ? (
                <FileDownloadLink href={`/api/payments/export${query}`} className={appBtnSecondary}>
                  <FileDown className="h-4 w-4" aria-hidden /> Payments CSV
                </FileDownloadLink>
              ) : null}
              {canReadExpenses ? (
                <FileDownloadLink href={`/api/expenses/export${query}`} className={appBtnSecondary}>
                  <FileDown className="h-4 w-4" aria-hidden /> Expenses CSV
                </FileDownloadLink>
              ) : null}
            </>
          ) : null
        }
      />

      {canSeeReports ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 sm:flex-row sm:items-end sm:justify-between dark:border-white/10 dark:bg-slate-900/70">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Reporting period</p>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">{periodLabel}</p>
          </div>
          <DateFilter start={filters.start} end={filters.end} />
        </div>
      ) : null}

      {summary ? <FinanceCards totals={summary.totals} settings={settings} /> : null}

      {!canReadFinance && (canRecordFinance || canRecordExpenses) ? (
        <p className={`${appCard} ${appMuted}`}>Financial reports and transaction history are available to administrators and managers.</p>
      ) : null}

      {!canReadFinance && !canReadExpenses && !canRecordFinance && !canRecordExpenses ? (
        <p className={`${appCard} ${appMuted}`}>You do not have permission to view or record financial information.</p>
      ) : null}

      {summary ? <RevenueChart financeSummary={summary} settings={settings} endMonth={chartEnd} months={chartMonths} /> : null}

      <div className={`grid items-start gap-6 ${canSeeReports && (canRecordFinance || canRecordExpenses) ? "xl:grid-cols-[minmax(0,1fr)_380px]" : ""}`}>
        {canSeeReports ? (
          <div className="min-w-0 space-y-6">
            {canReadFinance ? (
              <section className={appCard} aria-labelledby="payments-heading">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 id="payments-heading" className={appSectionTitle}>Payments</h2>
                  <span className={appMuted}>{paymentsPage.total.toLocaleString()} in period</span>
                </div>
                {payments.length === 0 ? (
                  <p className={`${appMuted} mt-4`}>No payments in this period.</p>
                ) : (
                  <div className={`${appTableWrap} mt-4`}>
                    <table className={appTable}>
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-white/10">
                          <th className={appTh}>Date</th>
                          <th className={appTh}>Customer / booking</th>
                          <th className={appTh}>Type</th>
                          <th className={appTh}>Status</th>
                          <th className={`${appTh} text-right`}>Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {payments.map((p) => (
                          <tr key={p.id} className={appTr}>
                            <td className={`${appTd} whitespace-nowrap`}>{formatDate(p.processedAt ?? p.createdAt, settings)}</td>
                            <td className={appTd}>
                              <p className="font-medium text-slate-900 dark:text-white">{p.customerName ?? "—"}</p>
                              {p.bookingId ? (
                                <Link href={`/bookings/${p.bookingId}`} className="font-mono text-xs text-cyan-700 hover:underline dark:text-cyan-300">
                                  {p.bookingNumber ?? `Booking ${p.bookingId.slice(0, 8)}`}
                                </Link>
                              ) : (
                                <span className="text-xs text-slate-400">Not linked to a booking</span>
                              )}
                            </td>
                            <td className={appTd}>
                              <p>{humanizeStatus(p.type)}</p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {humanizeStatus(p.method)}{p.transactionReference ? ` · Ref ${p.transactionReference}` : ""}
                              </p>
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
                <div className="mt-4">
                  <Pagination currentPage={paymentsPage.page} totalPages={paymentsPage.pageCount} basePath="/finance" params={listParams} pageKey="paymentsPage" label="Payments pages" />
                </div>
              </section>
            ) : null}

            {canReadExpenses ? (
              <section className={appCard} aria-labelledby="expenses-heading">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 id="expenses-heading" className={appSectionTitle}>Expenses</h2>
                  <span className={appMuted}>{expensesPage.total.toLocaleString()} in period</span>
                </div>
                {expenses.length === 0 ? (
                  <p className={`${appMuted} mt-4`}>No expenses in this period.</p>
                ) : (
                  <div className={`${appTableWrap} mt-4`}>
                    <table className={appTable}>
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-white/10">
                          <th className={appTh}>Date</th>
                          <th className={appTh}>Category</th>
                          <th className={appTh}>Vendor</th>
                          <th className={`${appTh} text-right`}>Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {expenses.map((e) => (
                          <tr key={e.id} className={appTr}>
                            <td className={`${appTd} whitespace-nowrap`}>{formatDate(e.incurredAt, settings)}</td>
                            <td className={appTd}>
                              <p>{humanizeStatus(e.category)}</p>
                              {e.notes ? <p className="max-w-xs truncate text-xs text-slate-500 dark:text-slate-400">{e.notes}</p> : null}
                            </td>
                            <td className={appTd}>{e.vendor ?? "—"}</td>
                            <td className={`${appTd} whitespace-nowrap text-right font-semibold text-slate-900 dark:text-white`}>{formatAmount(e.amount, settings)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <div className="mt-4">
                  <Pagination currentPage={expensesPage.page} totalPages={expensesPage.pageCount} basePath="/finance" params={listParams} pageKey="expensesPage" label="Expenses pages" />
                </div>
              </section>
            ) : null}

            {canReadFinance ? (
              <section className={appCard} aria-labelledby="debts-heading">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 id="debts-heading" className={appSectionTitle}>Money owed by customers</h2>
                  <span className={appMuted}>Open bookings only</span>
                </div>
                {debts.length === 0 ? (
                  <p className={`${appMuted} mt-4`}>No customer owes anything right now.</p>
                ) : (
                  <div className={`${appTableWrap} mt-4`}>
                    <table className={`${appTable} !min-w-[480px]`}>
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-white/10">
                          <th className={appTh}>Customer</th>
                          <th className={appTh}>Email</th>
                          <th className={`${appTh} text-right`}>Outstanding</th>
                        </tr>
                      </thead>
                      <tbody>
                        {debts.map((d) => (
                          <tr key={d.customerId} className={appTr}>
                            <td className={appTd}>
                              <Link href={`/customers/${d.customerId}`} className="font-medium text-slate-900 hover:text-cyan-700 hover:underline dark:text-white dark:hover:text-cyan-300">{d.customerName}</Link>
                            </td>
                            <td className={appTd}>{d.email ?? "—"}</td>
                            <td className={`${appTd} text-right font-semibold text-amber-700 dark:text-amber-300`}>{formatAmount(d.outstanding, settings)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ) : null}
          </div>
        ) : null}

        {canRecordFinance || canRecordExpenses ? (
          <div className="space-y-6 xl:sticky xl:top-24">
            {canRecordFinance ? (
              <section id="record-payment" className={`${appCard} scroll-mt-24`} aria-labelledby="record-payment-heading">
                <h2 id="record-payment-heading" className={appSectionTitle}>Record a payment</h2>
                <p className={`${appMuted} mt-1`}>Rental payments, deposits and refunds.</p>
                <div className="mt-4">
                  <PaymentForm />
                </div>
              </section>
            ) : null}
            {canRecordExpenses ? (
              <section className={appCard} aria-labelledby="record-expense-heading">
                <h2 id="record-expense-heading" className={appSectionTitle}>Record an expense</h2>
                <p className={`${appMuted} mt-1`}>Costs such as fuel, repairs or new stock.</p>
                <div className="mt-4">
                  <ExpenseForm />
                </div>
              </section>
            ) : null}
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
