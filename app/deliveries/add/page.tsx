import { redirect } from "next/navigation";
import { getCurrentTenantUser } from "@/lib/tenant";
import AppShell from "@/components/layout/AppShell";
import PageHeader from "@/components/layout/PageHeader";
import AddDeliveryForm from "@/components/delivery/AddDeliveryForm";

export default async function AddDeliveryPage() {
  const user = await getCurrentTenantUser();
  if (!user) redirect("/login");

  return (
    <AppShell user={user} showFab={false}>
      <PageHeader
        eyebrow="Dispatch"
        title="Schedule delivery"
        description="Add pickup, drop-off, and package details for the field team."
      />
      <AddDeliveryForm />
    </AppShell>
  );
}
