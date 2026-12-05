import { redirect } from "next/navigation";
import { getCurrentTenantUser } from "@/lib/tenant";
import AppShell from "@/components/layout/AppShell";
import PageHeader from "@/components/layout/PageHeader";
import BookingForm from "@/components/bookings/BookingForm";
import { getOrganizationSettings } from "@/services/settings";
import { hasPermission } from "@/lib/rolePolicy";
import { appCard } from "@/lib/appStyles";

export default async function NewBookingPage() {
  const user = await getCurrentTenantUser();
  if (!user) redirect("/login");
  if (!hasPermission(user.role, "bookings:create")) redirect("/bookings");

  const settings = await getOrganizationSettings();

  return (
    <AppShell user={user} showFab={false}>
      <PageHeader
        back={{ href: "/bookings", label: "Bookings" }}
        title="New booking"
        description="Choose the customer, dates and items. Availability is checked for the dates you pick, and your progress is saved as a draft."
      />
      <div className={appCard}>
        <BookingForm settings={settings} />
      </div>
    </AppShell>
  );
}
