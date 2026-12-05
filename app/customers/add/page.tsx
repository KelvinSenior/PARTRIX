import { redirect } from "next/navigation";
import { getCurrentTenantUser } from "@/lib/tenant";
import AppShell from "@/components/layout/AppShell";
import PageHeader from "@/components/layout/PageHeader";
import AddCustomerForm from "@/components/customers/AddCustomerForm";

export default async function AddCustomerPage() {
  const user = await getCurrentTenantUser();
  if (!user) redirect("/login");

  return (
    <AppShell user={user}>
      <PageHeader
        back={{ href: "/customers", label: "Customers" }}
        title="Add customer"
        description="Create a new customer record for bookings and finance."
      />
      <AddCustomerForm />
    </AppShell>
  );
}
