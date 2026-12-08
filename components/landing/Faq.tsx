import { Plus } from "lucide-react";
import { PRO_PRICE, formatProPrice } from "@/lib/plans";

export const faqs = [
  {
    question: "Is Partrix really free?",
    answer:
      "Yes. You can create a workspace and run your rental business on the Free plan without a card. Every feature is free during early access. When paid plans launch, the Free plan stays, with generous limits.",
  },
  {
    question: "What will Pro add?",
    answer:
      `Pro removes Partrix promotions and the small "Created with Partrix" line on invoices, and lifts the Free plan limits on team members, inventory items and monthly bookings. Pro is ${formatProPrice(PRO_PRICE.launch)} a ${PRO_PRICE.period} at launch, down from the regular ${formatProPrice(PRO_PRICE.regular)}.`,
  },
  {
    question: "Can I record mobile money payments?",
    answer:
      "Yes. Record payments you receive by cash, mobile money, bank transfer or card, including deposits and refunds. Partrix keeps track of what's paid and what's still due; it doesn't move money itself.",
  },
  {
    question: "Does it work on my phone?",
    answer:
      "Partrix works in any modern phone browser, with a layout made for small screens. An Android app for Google Play is on the way.",
  },
  {
    question: "Can my team use it?",
    answer:
      "Invite teammates by link and give each one a role: Admin, Manager or Staff. Staff can handle bookings, deliveries and returns without seeing your finances.",
  },
  {
    question: "Is my business data safe?",
    answer:
      "Each workspace's data is kept separate, passwords are stored as secure hashes, and every connection is encrypted. An activity log shows who changed what.",
  },
  {
    question: "Can I get my data out?",
    answer:
      "Download any invoice as a PDF and export payments and expenses to CSV for your accountant or spreadsheet.",
  },
];

export default function Faq() {
  return (
    <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
      {faqs.map((faq) => (
        <details key={faq.question} className="group px-5 sm:px-6">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-left text-base font-semibold text-[#0B1020] [&::-webkit-details-marker]:hidden">
            {faq.question}
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition group-open:rotate-45 group-open:border-cyan-200 group-open:bg-cyan-50 group-open:text-cyan-800 motion-reduce:transition-none">
              <Plus className="h-4 w-4" aria-hidden />
            </span>
          </summary>
          <p className="-mt-1 max-w-3xl pb-5 text-sm leading-7 text-slate-600">{faq.answer}</p>
        </details>
      ))}
    </div>
  );
}
