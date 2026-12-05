import { redirect } from "next/navigation";
import { getCurrentTenantUser } from "@/lib/tenant";
import BookingTable from "@/components/bookings/BookingTable";
import AppShell from "@/components/layout/AppShell";
import PageHeader from "@/components/layout/PageHeader";
import Pagination from "@/components/ui/Pagination";
import { listBookings } from "@/services/booking";
import { getOrganizationSettings } from "@/services/settings";
import Link from "next/link";
import { CalendarRange, Plus } from "lucide-react";
import { appBtnPrimary, appBtnSecondary } from "@/lib/appStyles";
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
    <AppShell user={user}>
      <PageHeader
        title="Bookings"
        description="Every rental from quote to return. Search, filter by status or event date, and open a booking to manage it."
        actions={
          <>
            <Link href="/calendar" className={appBtnSecondary}>
              <CalendarRange className="h-4 w-4" aria-hidden />
              Calendar
            </Link>
            {hasPermission(user.role, "bookings:create") ? (
              <Link href="/bookings/new" className={appBtnPrimary}>
                <Plus className="h-4 w-4" aria-hidden />
                New booking
              </Link>
            ) : null}
          </>
        }
      />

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
