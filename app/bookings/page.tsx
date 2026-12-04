import { redirect } from "next/navigation";
import { getCurrentTenantUser } from "@/lib/tenant";
import BookingForm from "@/components/bookings/BookingForm";
import BookingTable from "@/components/bookings/BookingTable";
import AppShell from "@/components/layout/AppShell";
import PageHeader from "@/components/layout/PageHeader";
import Pagination from "@/components/ui/Pagination";
import { listBookings } from "@/services/booking";
import { getOrganizationSettings } from "@/services/settings";
import Link from "next/link";
import { CalendarRange } from "lucide-react";
import { appBtnSecondary, appCard } from "@/lib/appStyles";
import { hasPermission } from "@/lib/rolePolicy";

type BookingSearchParams = { q?: string; status?: string; from?: string; to?: string; page?: string; pageSize?: string };

export default async function BookingsPage({
  searchParams,
}: {
  searchParams?: Promise<BookingSearchParams>;
}) {
  const user = await getCurrentTenantUser();

  if (!user) {
    redirect("/login");
  }

  const sp = (await searchParams) ?? {};
  const [bookingsResult, settings] = await Promise.all([
    listBookings({ search: sp.q, status: sp.status, from: sp.from, to: sp.to, page: sp.page, pageSize: sp.pageSize }),
    getOrganizationSettings(),
  ]);
  const filters = { q: sp.q, status: sp.status, from: sp.from, to: sp.to, pageSize: sp.pageSize };

  return (
    <AppShell user={user} showFab={false}>
      <PageHeader
        eyebrow="Booking management"
        title="Bookings"
        description="Create and manage rental bookings with availability checks, fees, and returns."
        actions={
          <Link href="/calendar" className={appBtnSecondary}>
            <CalendarRange className="h-4 w-4" aria-hidden />
            Calendar view
          </Link>
        }
      />

      {hasPermission(user.role, "bookings:create") ? (
        <div id="new-booking" className={`${appCard} scroll-mt-24`}>
          <BookingForm settings={settings} />
        </div>
      ) : null}

      <div className="space-y-3">
        <BookingTable
          bookings={bookingsResult.bookings}
          total={bookingsResult.total}
          settings={settings}
          filters={filters}
          pagination={
            <Pagination
              currentPage={bookingsResult.page}
              totalPages={bookingsResult.pageCount}
              totalItems={bookingsResult.total}
              basePath="/bookings"
              params={filters}
              label="Bookings pages"
            />
          }
        />
      </div>
    </AppShell>
  );
}
