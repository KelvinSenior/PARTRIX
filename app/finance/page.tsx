import { redirect } from "next/navigation";
import { getCurrentTenantUser } from "@/lib/tenant";
import Link from "next/link";
import AppShell from "@/components/layout/AppShell";
import PageHeader from "@/components/layout/PageHeader";
import FinanceCards from "@/components/dashboard/FinanceCards";
import FinanceChart from "@/components/dashboard/FinanceChart";
import DateFilter from "@/components/dashboard/DateFilter";
import PaymentForm from "@/components/dashboard/PaymentForm";
import ExpenseForm from "@/components/dashboard/ExpenseForm";
import { getFinanceSummary, listPaymentsPage, listExpensesPage, getCustomerDebts } from "@/services/finance";
import Pagination from "@/components/ui/Pagination";
import { parsePageParams, toPaginated } from "@/lib/pagination";
import { getOrganizationSettings } from "@/services/settings";
import { appBtnSecondary, appCard, appCardInner } from "@/lib/appStyles";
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

  return (
    <AppShell user={user} showFab={false}>
      <PageHeader
        eyebrow="Finance"
        title="Revenue & expenses"
        description={canReadFinance || canReadExpenses
          ? "Track payments, expenses, profit, and outstanding balances."
          : "Record payments and expenses for your workspace."}
        actions={
          canReadFinance || canReadExpenses ? (
            <div className="flex flex-wrap items-center gap-2">
              <DateFilter start={filters.start} end={filters.end} />
              {canReadFinance ? <>
                <a href={`/api/payments/export${query}`} className={appBtnSecondary}>
                  Export payments
                </a>
                <a href={`/api/finance/report-pdf${query}`} className={appBtnSecondary}>
                  PDF report
                </a>
              </> : null}
              {canReadExpenses ? (
                <a href={`/api/expenses/export${query}`} className={appBtnSecondary}>
                  Export expenses
                </a>
              ) : null}
            </div>
          ) : null
        }
      />

      {summary ? <FinanceCards totals={summary.totals} settings={settings} /> : null}

      {!canReadFinance && (canRecordFinance || canRecordExpenses) ? (
        <div className={`${appCard} text-sm text-slate-600 dark:text-zinc-300`}>
          Financial reports and transaction history are limited to administrators and managers.
        </div>
      ) : null}

      {!canReadFinance && !canReadExpenses && !canRecordFinance && !canRecordExpenses ? (
        <div className={`${appCard} text-sm text-slate-600 dark:text-zinc-300`}>
          You do not have permission to view or record financial information.
        </div>
      ) : null}

      <div className={`grid gap-5 ${canReadFinance || canReadExpenses ? "lg:grid-cols-[1.3fr_0.7fr]" : ""}`}>
        <div className="space-y-5">
          {summary ? <FinanceChart monthly={summary.monthly} /> : null}

          {canRecordFinance ? (
            <div id="record-payment" className={`${appCard} scroll-mt-24`}>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Record payment</h3>
              <div className="mt-4">
                <PaymentForm />
              </div>
            </div>
          ) : null}

          {canRecordExpenses ? (
            <div className={appCard}>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Record expense</h3>
              <div className="mt-4">
                <ExpenseForm />
              </div>
            </div>
          ) : null}
        </div>

        {canReadFinance || canReadExpenses ? <div className="space-y-5">
          {canReadFinance ? <div className={appCard}>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Payments <span className="text-sm font-normal text-slate-500 dark:text-zinc-400">({paymentsPage.total.toLocaleString()})</span></h3>
            <div className="mt-4 space-y-3 text-sm">
              {payments.length === 0 ? <p className="text-sm text-slate-500 dark:text-zinc-400">No payments in this period.</p> : null}
              {payments.map((p) => (
                <div key={p.id} className={`${appCardInner} space-y-2`}>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="font-medium text-slate-900 dark:text-white">{formatAmount(p.amount, settings)}</div>
                      <div className="text-xs text-zinc-500">
                        {p.customerName ? `${p.customerName} · ` : ""}
                        {p.type.replace(/_/g, " ")} · {p.method.replace(/_/g, " ")}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-full bg-zinc-900/80 px-3 py-1 text-zinc-300">
                        {p.status}
                      </span>
                      <span className="rounded-full bg-cyan-400/10 px-3 py-1 text-cyan-200">
                        {formatDate(p.processedAt ?? p.createdAt, settings)}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
                    <div>
                      {p.bookingId ? (
                        <Link href={`/bookings/${p.bookingId}`} className="text-cyan-400 hover:underline font-mono">
                          {p.bookingNumber ?? `Booking ${p.bookingId.slice(0, 8)}`}
                        </Link>
                      ) : (
                        "Unlinked"
                      )}
                    </div>
                    {p.transactionReference ? <div>Ref: {p.transactionReference}</div> : null}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4">
              <Pagination currentPage={paymentsPage.page} totalPages={paymentsPage.pageCount} basePath="/finance" params={listParams} pageKey="paymentsPage" label="Payments pages" />
            </div>
          </div> : null}

          {canReadExpenses ? <div className={appCard}>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Expenses <span className="text-sm font-normal text-slate-500 dark:text-zinc-400">({expensesPage.total.toLocaleString()})</span></h3>
            <div className="mt-4 space-y-3 text-sm">
              {expenses.length === 0 ? <p className="text-sm text-slate-500 dark:text-zinc-400">No expenses in this period.</p> : null}
              {expenses.map((e) => (
                <div key={e.id} className={`${appCardInner} flex items-center justify-between gap-3`}>
                  <div>
                    <div className="font-medium text-slate-900 dark:text-white">{formatAmount(e.amount, settings)}</div>
                    <div className="text-xs text-zinc-500">
                      {e.category} • {formatDate(e.incurredAt, settings)}
                    </div>
                  </div>
                  <div className="text-xs text-zinc-400">{e.vendor ?? "—"}</div>
                </div>
              ))}
            </div>
            <div className="mt-4">
              <Pagination currentPage={expensesPage.page} totalPages={expensesPage.pageCount} basePath="/finance" params={listParams} pageKey="expensesPage" label="Expenses pages" />
            </div>
          </div> : null}
        </div> : null}
      </div>

      {canReadFinance ? <div className={appCard}>
        <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Customer debts</h3>
        <div className="mt-4 text-sm text-zinc-300">
          {debts.length === 0 ? (
            <p className="text-zinc-500">No outstanding customer debts.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead className="sticky top-0 z-10 bg-[#050816]/95 text-xs uppercase tracking-[0.2em] text-zinc-500 backdrop-blur-xl">
                  <tr className="border-b border-white/10">
                    <th className="pb-2 pr-4 text-left">Customer</th>
                    <th className="pb-2 pr-4 text-left">Email</th>
                    <th className="pb-2 text-left">Outstanding</th>
                  </tr>
                </thead>
                <tbody>
                  {debts.map((d: { customerId: string; customerName: string; email?: string | null; outstanding: number }) => (
                    <tr key={d.customerId} className="border-b border-white/5">
                      <td className="py-2.5 pr-4 text-slate-900 dark:text-white">{d.customerName}</td>
                      <td className="py-2.5 pr-4 text-zinc-400">{d.email ?? "—"}</td>
                      <td className="py-2.5 font-medium text-cyan-100">{formatAmount(d.outstanding, settings)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div> : null}
    </AppShell>
  );
}
