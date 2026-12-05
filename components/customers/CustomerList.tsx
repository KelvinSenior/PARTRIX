"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronRight, Mail, Pencil, Phone, Search, Trash2, Users } from "lucide-react";
import type { CustomerDTO } from "@/types/customer";
import type { SettingsDTO } from "@/types/settings";
import { EmptyState, Pagination, toastError, toastSuccess } from "@/components/ui";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { appCard, appInput, appTable, appTd, appTh, appTr } from "@/lib/appStyles";
import { formatDate } from "@/lib/branding";

interface CustomerListProps {
  customers: CustomerDTO[];
  total: number;
  currentPage: number;
  pageSize: number;
  query?: string;
  settings: SettingsDTO;
  canEdit: boolean;
  canDelete: boolean;
}

function initials(customer: CustomerDTO) {
  return `${customer.firstName[0] ?? ""}${customer.lastName?.[0] ?? ""}`.toUpperCase() || "?";
}

export default function CustomerList({ customers, total, currentPage, pageSize, query, settings, canEdit, canDelete }: CustomerListProps) {
  const router = useRouter();
  const pathname = usePathname() || "/customers";
  const confirm = useConfirm();
  const [search, setSearch] = useState(query ?? "");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  // Debounced search that updates the URL (the server does the filtering).
  useEffect(() => {
    if ((query ?? "") === search) return;
    const timer = window.setTimeout(() => {
      const next = search.trim();
      startTransition(() => router.replace(next ? `${pathname}?q=${encodeURIComponent(next)}` : pathname, { scroll: false }));
    }, 350);
    return () => window.clearTimeout(timer);
  }, [search, query, pathname, router]);

  async function handleDelete(customer: CustomerDTO) {
    const ok = await confirm({
      title: `Delete ${customer.firstName} ${customer.lastName ?? ""}`.trim() + "?",
      description: "This permanently removes the customer record. Customers with booking history cannot be deleted.",
      confirmLabel: "Delete customer",
      tone: "danger",
    });
    if (!ok) return;
    setDeletingId(customer.id);
    try {
      const res = await fetch(`/api/customers/${customer.id}`, { method: "DELETE" });
      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        throw new Error(payload?.message || "Could not delete customer.");
      }
      toastSuccess("Customer deleted.");
      router.refresh();
    } catch (error) {
      toastError((error as Error).message || "Could not delete customer.");
    } finally {
      setDeletingId(null);
    }
  }

  const iconButton = "inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40 dark:hover:bg-white/10 dark:hover:text-white";

  return (
    <section className={`${appCard} !p-0`} aria-label="Customer list">
      <div className="flex flex-col gap-2 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 dark:border-white/5">
        <div className="relative w-full sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name, email or company"
            aria-label="Search customers"
            className={`${appInput} pl-9`}
          />
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400" aria-live="polite">
          {total.toLocaleString()} customer{total === 1 ? "" : "s"}{query ? ` matching “${query}”` : ""}
        </p>
      </div>

      {customers.length === 0 ? (
        <div className="p-4 sm:p-5">
          <EmptyState
            compact
            icon={Users}
            title={query ? "No customers match" : "No customers yet"}
            description={query ? "Try another name, email or company." : "Customers are added automatically when you create a booking, or you can add one now."}
            action={!query && canEdit ? <Link href="/customers/add" className="text-sm font-semibold text-cyan-700 hover:underline dark:text-cyan-300">Add customer</Link> : undefined}
          />
        </div>
      ) : (
        <div className={`transition-opacity ${isPending ? "opacity-60" : ""}`}>
          {/* Phones */}
          <ul className="divide-y divide-slate-100 md:hidden dark:divide-white/5">
            {customers.map((customer) => (
              <li key={customer.id}>
                <Link href={`/customers/${customer.id}`} className="flex items-center gap-3 px-4 py-3.5 active:bg-slate-50 dark:active:bg-white/5">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">{initials(customer)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">{customer.firstName} {customer.lastName}</span>
                    <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{customer.phone || customer.email || customer.company || "No contact details"}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 dark:text-slate-600" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>

          {/* Tablet and up */}
          <div className="hidden overflow-x-auto md:block">
            <table className={appTable}>
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10">
                  <th className={`${appTh} pl-5`}>Customer</th>
                  <th className={appTh}>Contact</th>
                  <th className={appTh}>Added</th>
                  <th className={`${appTh} pr-5 text-right`}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {customers.map((customer) => (
                  <tr key={customer.id} className={appTr}>
                    <td className={`${appTd} pl-5`}>
                      <Link href={`/customers/${customer.id}`} className="group flex items-center gap-3">
                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">{initials(customer)}</span>
                        <span className="min-w-0">
                          <span className="block font-medium text-slate-900 group-hover:text-cyan-700 group-hover:underline dark:text-white dark:group-hover:text-cyan-300">{customer.firstName} {customer.lastName}</span>
                          <span className="block text-xs text-slate-500 dark:text-slate-400">{customer.company || "Individual"}</span>
                        </span>
                      </Link>
                    </td>
                    <td className={appTd}>
                      {customer.email ? <span className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5 text-slate-400" aria-hidden />{customer.email}</span> : null}
                      {customer.phone ? <span className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400"><Phone className="h-3.5 w-3.5 text-slate-400" aria-hidden />{customer.phone}</span> : null}
                      {!customer.email && !customer.phone ? <span className="text-slate-400">—</span> : null}
                    </td>
                    <td className={`${appTd} whitespace-nowrap`}>{formatDate(customer.createdAt, settings)}</td>
                    <td className={`${appTd} pr-5`}>
                      <div className="flex items-center justify-end gap-1">
                        {canEdit ? (
                          <Link href={`/customers/${customer.id}/edit`} className={iconButton} aria-label={`Edit ${customer.firstName} ${customer.lastName ?? ""}`}>
                            <Pencil className="h-4 w-4" aria-hidden />
                          </Link>
                        ) : null}
                        {canDelete ? (
                          <button type="button" onClick={() => void handleDelete(customer)} disabled={deletingId === customer.id} className={`${iconButton} hover:!bg-rose-50 hover:!text-rose-600 dark:hover:!bg-rose-500/10`} aria-label={`Delete ${customer.firstName} ${customer.lastName ?? ""}`}>
                            <Trash2 className="h-4 w-4" aria-hidden />
                          </button>
                        ) : null}
                        <Link href={`/customers/${customer.id}`} className={iconButton} aria-label={`Open ${customer.firstName} ${customer.lastName ?? ""}`}>
                          <ChevronRight className="h-4 w-4" aria-hidden />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {pageCount > 1 ? (
        <div className="border-t border-slate-100 px-4 py-3 sm:px-5 dark:border-white/5">
          <Pagination currentPage={currentPage} totalPages={pageCount} totalItems={total} basePath="/customers" params={{ q: query }} label="Customer pages" />
        </div>
      ) : null}
    </section>
  );
}
