import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentTenantUser } from "@/lib/tenant";
import AppShell from "@/components/layout/AppShell";
import PageHeader from "@/components/layout/PageHeader";
import EditCustomerForm from "@/components/customers/EditCustomerForm";
import { getCustomer } from "@/services/customer";

export default async function EditCustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentTenantUser();
  if (!user) redirect("/login");

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();

  const customer = await getCustomer(id);
  if (!customer) notFound();

  return (
    <AppShell user={user}>
      <PageHeader back={{ href: `/customers/${customer.id}`, label: "Customer" }} title="Edit customer" description="Update contact details and notes." />
      <EditCustomerForm
        customerId={customer.id}
        initialData={{
          firstName: customer.firstName,
          lastName: customer.lastName ?? "",
          email: customer.email ?? "",
          phone: customer.phone ?? "",
          company: customer.company ?? "",
          address: customer.address ?? "",
          notes: customer.notes ?? "",
        }}
      />
    </AppShell>
  );
}
