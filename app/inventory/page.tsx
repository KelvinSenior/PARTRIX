import { redirect } from "next/navigation";
import InventoryManager from "@/components/inventory/InventoryManager";
import AppShell from "@/components/layout/AppShell";
import { getCurrentTenantUser } from "@/lib/tenant";
import { listInventoryItems } from "@/services/inventory";
import { getOrganizationSettings } from "@/services/settings";

export default async function InventoryPage() {
  const user = await getCurrentTenantUser();

  if (!user) {
    redirect("/login");
  }

  // Must match InventoryManager's initial filter state so the first view needs no client fetch.
  const [initialData, settings] = await Promise.all([
    listInventoryItems({ search: "", category: "all", status: "all", availability: "all", sort: "newest" }),
    getOrganizationSettings(),
  ]);

  return (
    <AppShell
      user={user}
      fabHref="/inventory"
      fabLabel="Add item"
      fabAction="add-inventory"
    >
      <InventoryManager user={user} initialData={initialData} settings={settings} />
    </AppShell>
  );
}
