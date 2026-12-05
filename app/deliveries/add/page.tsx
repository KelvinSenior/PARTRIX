import { redirect } from "next/navigation";
import { getCurrentTenantUser } from "@/lib/tenant";
import AppShell from "@/components/layout/AppShell";
import PageHeader from "@/components/layout/PageHeader";
import AddDeliveryForm from "@/components/delivery/AddDeliveryForm";

export default async function AddDeliveryPage() {
  const user = await getCurrentTenantUser();
  if (!user) redirect("/login");

  return (
    <AppShell user={user}>
      <PageHeader
        back={{ href: "/deliveries", label: "Deliveries" }}
        title="Schedule delivery"
        description="Choose the booking, then add the address, time and any notes for the driver."
      />
      <AddDeliveryForm />
    </AppShell>
  );
}
