import type { LucideIcon } from "lucide-react";
import type { UserRole } from "@/types/auth";
import { hasPermission, type Permission } from "@/lib/rolePolicy";
import {
  CalendarDays,
  LayoutDashboard,
  Package,
  Settings,
  Truck,
  Users,
  Wallet,
  AlertTriangle,
  Bell,
  CalendarPlus,
  CalendarRange,
  CreditCard,
  PackagePlus,
  Truck as TruckIcon,
  UserPlus,
  UserRound,
  ShieldAlert,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  permission?: Permission;
  match?: (pathname: string) => boolean;
};

export const primaryNavItems: NavItem[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Bookings", href: "/bookings", icon: CalendarDays },
  { label: "Calendar", href: "/calendar", icon: CalendarRange, permission: "bookings:read" },
  { label: "Deliveries", href: "/deliveries", icon: Truck },
  { label: "Inventory", href: "/inventory", icon: Package },
  { label: "Customers", href: "/customers", icon: Users },
  { label: "Finance", href: "/finance", icon: Wallet, permission: "finance:read" },
  { label: "Notifications", href: "/notifications", icon: Bell },
  { label: "Settings", href: "/settings", icon: Settings },
  { label: "Damage", href: "/damage", icon: AlertTriangle },
];

/** Bottom-bar tabs on phones: two either side of the central "+" button. */
export const mobileTabsLeft: NavItem[] = [
  { label: "Home", href: "/dashboard", icon: LayoutDashboard },
  { label: "Bookings", href: "/bookings", icon: CalendarDays },
];

export const mobileTabsRight: NavItem[] = [
  { label: "Stock", href: "/inventory", icon: Package },
];

/** Everything else, shown in the "More" sheet. */
export const mobileMoreItems: NavItem[] = [
  { label: "Calendar", href: "/calendar", icon: CalendarRange, permission: "bookings:read" },
  { label: "Deliveries", href: "/deliveries", icon: Truck },
  { label: "Customers", href: "/customers", icon: Users },
  { label: "Finance", href: "/finance", icon: Wallet, permission: "finance:read" },
  { label: "Damage", href: "/damage", icon: AlertTriangle },
  { label: "Notifications", href: "/notifications", icon: Bell },
  { label: "Settings", href: "/settings", icon: Settings },
  { label: "Profile", href: "/profile", icon: UserRound },
];

export type QuickAction = NavItem & { description: string; action?: "add-inventory" };

/** Create actions offered by the mobile "+" button. */
export const quickActions: QuickAction[] = [
  { label: "New booking", description: "Reserve items for a customer", href: "/bookings#new-booking", icon: CalendarPlus, permission: "bookings:create" },
  { label: "Add inventory item", description: "Add stock to your catalogue", href: "/inventory?add=1", icon: PackagePlus, permission: "inventory:write", action: "add-inventory" },
  { label: "Add customer", description: "Save a new customer", href: "/customers/add", icon: UserPlus, permission: "customers:write" },
  { label: "Schedule delivery", description: "Plan a drop-off for a booking", href: "/deliveries/add", icon: TruckIcon, permission: "deliveries:write" },
  { label: "Record payment", description: "Log a payment or deposit", href: "/finance#record-payment", icon: CreditCard, permission: "finance:record" },
  { label: "Report damage", description: "Log damaged items", href: "/damage/add", icon: ShieldAlert, permission: "damage:report" },
];

export function filterByRole<T extends NavItem>(items: T[], role: UserRole) {
  return items.filter((item) => !item.permission || hasPermission(role, item.permission));
}

export function isNavActive(pathname: string, href: string) {
  if (href === "/dashboard") {
    return pathname === "/dashboard";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function getNavItemsForRole(role: UserRole) {
  return primaryNavItems.filter((item) => !item.permission || hasPermission(role, item.permission));
}
