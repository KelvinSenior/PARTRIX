import Link from "next/link";
import { CalendarPlus, ChevronRight, PackagePlus, Receipt, Truck, UserPlus } from "lucide-react";
import { appCard, appSectionTitle } from "@/lib/appStyles";
import { hasPermission, type Permission } from "@/lib/rolePolicy";
import type { UserRole } from "@/types/auth";

const actions: Array<{ label: string; description: string; href: string; icon: typeof CalendarPlus; permission: Permission }> = [
  { label: "New booking", description: "Reserve items for a customer", href: "/bookings/new", icon: CalendarPlus, permission: "bookings:create" },
  { label: "Add inventory item", description: "Grow your rental catalogue", href: "/inventory?add=1", icon: PackagePlus, permission: "inventory:write" },
  { label: "Add customer", description: "Save contact details", href: "/customers/add", icon: UserPlus, permission: "customers:write" },
  { label: "Schedule delivery", description: "Plan a drop-off", href: "/deliveries/add", icon: Truck, permission: "deliveries:write" },
  { label: "Record payment", description: "Log a payment or deposit", href: "/finance#record-payment", icon: Receipt, permission: "finance:record" },
];

export default function QuickActions({ role }: { role: UserRole }) {
  const allowed = actions.filter((action) => hasPermission(role, action.permission));

  return (
    <section className={appCard} aria-labelledby="quick-actions-heading">
      <h2 id="quick-actions-heading" className={appSectionTitle}>Quick actions</h2>
      <ul className="mt-3 -mx-2 divide-y divide-slate-100 dark:divide-white/5">
        {allowed.map((action) => {
          const Icon = action.icon;
          return (
            <li key={action.label}>
              <Link href={action.href} className="group flex items-center gap-3 rounded-lg px-2 py-2.5 transition hover:bg-slate-50 dark:hover:bg-white/5">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cyan-50 text-cyan-700 dark:bg-cyan-400/10 dark:text-cyan-300">
                  <Icon className="h-[18px] w-[18px]" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-slate-900 dark:text-white">{action.label}</span>
                  <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{action.description}</span>
                </span>
                <ChevronRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500 dark:text-slate-600" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
