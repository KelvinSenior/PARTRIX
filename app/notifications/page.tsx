import { redirect } from "next/navigation";
import { getCurrentTenantUser } from "@/lib/tenant";
import AppShell from "@/components/layout/AppShell";
import PageHeader from "@/components/layout/PageHeader";
import NotificationCenter from "@/components/notifications/NotificationCenter";

export default async function NotificationsPage() {
  const user = await getCurrentTenantUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <AppShell user={user}>
      <PageHeader
        title="Notifications"
        description="Bookings, payments, stock and team events in your workspace. Open one to jump straight to it."
      />
      <NotificationCenter />
    </AppShell>
  );
}
