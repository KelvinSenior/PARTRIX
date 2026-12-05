import Link from "next/link";
import { getCurrentTenantUser } from "@/lib/tenant";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import PageHeader from "@/components/layout/PageHeader";
import CustomerList from "@/components/customers/CustomerList";
import { listCustomers } from "@/services/customer";
import { getOrganizationSettings } from "@/services/settings";
import { appBtnPrimary } from "@/lib/appStyles";
import { hasPermission } from "@/lib/rolePolicy";

const PAGE_SIZE = 12;
const sortable = new Set(["createdAt", "firstName", "lastName", "email", "company"]);

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; sortBy?: string; order?: string }>;
}) {
  const user = await getCurrentTenantUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const sortBy = sortable.has(params.sortBy ?? "") ? (params.sortBy as "createdAt" | "firstName" | "lastName" | "email" | "company") : "createdAt";
  const order = params.order === "asc" ? "asc" : "desc";

  const [{ customers, total }, settings] = await Promise.all([
    listCustomers({ query: params.q?.trim() || undefined, sortBy, order, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }),
    getOrganizationSettings(),
  ]);

  return (
    <AppShell user={user}>
      <PageHeader
        title="Customers"
        description="Everyone you rent to, with their contact details and booking history."
        actions={
          hasPermission(user.role, "customers:write") ? (
            <Link href="/customers/add" className={appBtnPrimary}>
              <Plus className="h-4 w-4" aria-hidden />
              Add customer
            </Link>
          ) : null
        }
      />

      <CustomerList
        customers={customers}
        total={total}
        currentPage={page}
        pageSize={PAGE_SIZE}
        query={params.q}
        settings={settings}
        canEdit={hasPermission(user.role, "customers:write")}
        canDelete={hasPermission(user.role, "customers:delete")}
      />
    </AppShell>
  );
}
