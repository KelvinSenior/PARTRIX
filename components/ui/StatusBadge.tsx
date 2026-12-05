/**
 * One badge style for every status in the app, so the same state always looks
 * the same: bookings, deliveries, payments, damage reports, inventory, invitations.
 */

type Tone = "neutral" | "info" | "success" | "warning" | "danger" | "accent";

const toneClass: Record<Tone, string> = {
  neutral: "bg-slate-100 text-slate-700 ring-slate-200 dark:bg-white/10 dark:text-slate-300 dark:ring-white/10",
  info: "bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-400/20",
  success: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20",
  warning: "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20",
  danger: "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-400/20",
  accent: "bg-cyan-50 text-cyan-800 ring-cyan-200 dark:bg-cyan-500/10 dark:text-cyan-300 dark:ring-cyan-400/20",
};

const dotClass: Record<Tone, string> = {
  neutral: "bg-slate-400",
  info: "bg-sky-500",
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-rose-500",
  accent: "bg-cyan-500",
};

const statusTones: Record<string, Tone> = {
  // Bookings
  PENDING: "warning",
  CONFIRMED: "info",
  IN_PROGRESS: "accent",
  COMPLETED: "success",
  CANCELLED: "danger",
  NO_SHOW: "neutral",
  // Deliveries
  SCHEDULED: "info",
  IN_TRANSIT: "accent",
  DELIVERED: "success",
  // Payments
  FAILED: "danger",
  REFUNDED: "neutral",
  // Deposits / refunds
  PAID: "success",
  HELD: "info",
  PARTIALLY_REFUNDED: "neutral",
  FORFEITED: "danger",
  NONE: "neutral",
  REQUESTED: "warning",
  APPROVED: "success",
  PARTIAL: "warning",
  // Inventory
  AVAILABLE: "success",
  MAINTENANCE: "warning",
  OUT_OF_STOCK: "danger",
  RETIRED: "neutral",
  // Damage
  MINOR: "warning",
  MODERATE: "warning",
  SEVERE: "danger",
  OPEN: "warning",
  RESOLVED: "success",
  // Invitations / members
  ACCEPTED: "success",
  REVOKED: "neutral",
  EXPIRED: "neutral",
  ACTIVE: "success",
  INACTIVE: "neutral",
  SUSPENDED: "danger",
};

const labels: Record<string, string> = {
  IN_PROGRESS: "In progress",
  NO_SHOW: "No-show",
  IN_TRANSIT: "In transit",
  OUT_OF_STOCK: "Out of stock",
  PARTIALLY_REFUNDED: "Partly refunded",
};

/** "IN_PROGRESS" -> "In progress" */
export function humanizeStatus(status: string) {
  if (labels[status]) return labels[status];
  const text = status.replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export default function StatusBadge({
  status,
  label,
  tone,
  size = "md",
  className = "",
}: {
  status: string;
  label?: string;
  tone?: Tone;
  size?: "sm" | "md";
  className?: string;
}) {
  const resolved = tone ?? statusTones[status] ?? "neutral";
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full font-medium ring-1 ring-inset ${
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
      } ${toneClass[resolved]} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dotClass[resolved]}`} aria-hidden />
      {label ?? humanizeStatus(status)}
    </span>
  );
}
