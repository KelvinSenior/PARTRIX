import { redirect } from "next/navigation";
import { getCurrentTenantUser } from "@/lib/tenant";
import AppShell from "@/components/layout/AppShell";
import PageHeader from "@/components/layout/PageHeader";
import DamageForm from "@/components/damage/DamageForm";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/rolePolicy";
import { appCard } from "@/lib/appStyles";

export default async function ReportDamagePage() {
  const user = await getCurrentTenantUser();
  if (!user?.organizationId) redirect("/login");
  if (!hasPermission(user.role, "damage:report")) redirect("/damage");

  const items = await prisma.inventoryItem.findMany({
    where: { organizationId: user.organizationId, status: { not: "RETIRED" } },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  return (
    <AppShell user={user}>
      <PageHeader back={{ href: "/damage", label: "Damage reports" }} title="Report damage" description="Log damaged items so stock levels and charges stay accurate." />
      <div className={`max-w-xl ${appCard}`}>
        <DamageForm inventoryItems={items} />
      </div>
    </AppShell>
  );
}
