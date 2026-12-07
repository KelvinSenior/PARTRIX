import { Check } from "lucide-react";

export const proBenefits = [
  "No Partrix promotions",
  "Invoices without the \"Created with Partrix\" line",
  "Unlimited team members, items and bookings",
  "Priority support",
];

export default function ProBenefits({ dark = false }: { dark?: boolean }) {
  return (
    <ul className="space-y-2">
      {proBenefits.map((benefit) => (
        <li key={benefit} className={`flex items-start gap-2 text-sm ${dark ? "text-slate-200" : "text-slate-700 dark:text-slate-300"}`}>
          <Check className={`mt-0.5 h-4 w-4 shrink-0 ${dark ? "text-cyan-300" : "text-cyan-700 dark:text-cyan-300"}`} aria-hidden />
          {benefit}
        </li>
      ))}
    </ul>
  );
}
