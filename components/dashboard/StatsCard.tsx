import Link from "next/link";
import { AlertCircle, Briefcase, DollarSign, Package, Receipt, Truck, TrendingUp, Wallet } from "lucide-react";

interface StatsCardProps {
  label: string;
  value: string;
  icon: "briefcase" | "package" | "truck" | "wallet" | "dollarSign" | "receipt" | "trendingUp" | "alertCircle";
  /** Kept for compatibility; the primary metric gets the accent icon tile. */
  highlight?: boolean;
  hint?: string;
  href?: string;
  /** Colours the value, e.g. a negative profit or items needing attention. */
  tone?: "default" | "warning" | "danger" | "success";
}

const iconMap = {
  briefcase: Briefcase,
  package: Package,
  truck: Truck,
  wallet: Wallet,
  dollarSign: DollarSign,
  receipt: Receipt,
  trendingUp: TrendingUp,
  alertCircle: AlertCircle,
};

const valueTone = {
  default: "text-slate-900 dark:text-white",
  warning: "text-amber-700 dark:text-amber-300",
  danger: "text-rose-700 dark:text-rose-300",
  success: "text-emerald-700 dark:text-emerald-300",
};

/** Compact KPI tile: label, value and an optional hint; the whole tile links when `href` is set. */
export default function StatsCard({ label, value, icon, highlight, hint, href, tone = "default" }: StatsCardProps) {
  const Icon = iconMap[icon];
  const body = (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{label}</p>
        <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${highlight ? "bg-cyan-600 text-white dark:bg-cyan-500 dark:text-slate-950" : "bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-300"}`}>
          <Icon className="h-4 w-4" aria-hidden />
        </span>
      </div>
      <p className={`mt-3 truncate text-2xl font-semibold tracking-tight tabular-nums ${valueTone[tone]}`}>{value}</p>
      {hint ? <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">{hint}</p> : null}
    </>
  );

  const className = "animate-rise block h-full rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-white/10 dark:bg-slate-900/70";
  return href ? (
    <Link href={href} className={`${className} transition hover:border-slate-300 hover:shadow-sm dark:hover:border-white/20`}>{body}</Link>
  ) : (
    <div className={className}>{body}</div>
  );
}
