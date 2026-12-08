import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarDays,
  Check,
  ClipboardList,
  CreditCard,
  FileText,
  History,
  Package,
  PartyPopper,
  ShieldCheck,
  Smartphone,
  Sofa,
  Truck,
  Users,
  Wallet,
  Wrench,
  X,
} from "lucide-react";
import MobileMenu from "@/components/landing/MobileMenu";
import PartrixLogo from "@/components/brand/PartrixLogo";
import { BrowserFrame, PhoneFrame, ScreenshotCrop } from "@/components/landing/DeviceFrame";
import PricingTable from "@/components/landing/PricingTable";
import Faq, { faqs } from "@/components/landing/Faq";
import { PRO_PRICE } from "@/lib/plans";

const navigation = [
  { label: "Features", href: "#features" },
  { label: "How it works", href: "#how-it-works" },
  { label: "Pricing", href: "#pricing" },
  { label: "FAQ", href: "#faq" },
];

const audience: Array<{ icon: LucideIcon; label: string }> = [
  { icon: PartyPopper, label: "Event & party rentals" },
  { icon: Wrench, label: "Equipment hire" },
  { icon: Sofa, label: "Furniture & décor" },
  { icon: Package, label: "Tents, chairs & tables" },
];

const before = [
  "Availability checked by memory or a notebook",
  "Customer details lost in WhatsApp chats",
  "Deposits and balances tracked by hand",
  "Deliveries planned on the phone at the last minute",
  "Damaged items noticed weeks later",
];

const after = [
  "Live availability before you confirm a booking",
  "Every customer and their booking history in one place",
  "Payments, deposits and balances worked out for you",
  "A delivery schedule your whole team can see",
  "Returns and damage recorded the day they happen",
];

const tiles: Array<{ icon: LucideIcon; title: string; description: string }> = [
  { icon: Truck, title: "Deliveries", description: "Schedule drop-offs and pickups, assign a driver and track each trip." },
  { icon: AlertTriangle, title: "Damage & returns", description: "Check items back in and log damage with the cost to the customer." },
  { icon: FileText, title: "PDF invoices", description: "Download a branded invoice for any booking in one tap." },
  { icon: Users, title: "Team roles", description: "Admins, managers and staff each see what they need." },
  { icon: History, title: "Activity log", description: "See who created, changed or paid for what, and when." },
  { icon: ShieldCheck, title: "Private by design", description: "Each workspace's data is kept separate and secure." },
];

const showcase = [
  {
    id: "showcase-bookings",
    eyebrow: "Bookings",
    title: "Every booking, from first call to final return.",
    description:
      "Items, dates, charges, deposits, payments and status sit on one page, so anyone on your team can pick up where someone else left off.",
    benefits: ["Edit items while a booking is still pending", "Record part-payments and deposits as they come in", "Move bookings from pending to returned in a click"],
    screenshot: "booking-detail.webp",
    address: "app.partrix.app/bookings",
    icon: ClipboardList,
  },
  {
    id: "showcase-inventory",
    eyebrow: "Inventory",
    title: "Know exactly what's free before you say yes.",
    description:
      "Partrix tracks what you own, what's out with customers and what's damaged, then checks availability for the exact dates of every new booking.",
    benefits: ["Stock levels and status at a glance", "Low-stock alerts before a busy weekend", "Damaged items kept out of new bookings"],
    screenshot: "inventory.webp",
    address: "app.partrix.app/inventory",
    icon: Package,
  },
  {
    id: "showcase-finance",
    eyebrow: "Money",
    title: "See what's paid, what's owed and what you spent.",
    description:
      "Revenue, expenses and outstanding balances for any period, with every payment tied to its booking. Export to CSV when your accountant asks.",
    benefits: ["Outstanding balances by customer", "Revenue and expenses month by month", "Cash, mobile money, transfer and card"],
    screenshot: "finance.webp",
    address: "app.partrix.app/finance",
    icon: Wallet,
  },
  {
    id: "showcase-calendar",
    eyebrow: "Calendar",
    title: "Your whole month of rentals at a glance.",
    description:
      "See what goes out, what comes back and which deliveries are due on any day, and check stock for that date before you take the next order.",
    benefits: ["Starts, returns and deliveries per day", "Check availability for any date", "Jump straight into any booking"],
    screenshot: "calendar.webp",
    address: "app.partrix.app/calendar",
    icon: CalendarDays,
  },
];

const steps = [
  { title: "Create your workspace", description: "Sign up free, add your business name, logo and currency." },
  { title: "Add your inventory", description: "List the chairs, tents, tables and equipment you rent out." },
  { title: "Take bookings", description: "Pick a customer, choose items and dates; Partrix checks availability." },
  { title: "Get paid and deliver", description: "Record payments, schedule deliveries and check items back in." },
];

const structuredData = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Partrix",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web, Android",
  description:
    "Partrix helps rental businesses manage bookings, inventory, customers, payments, deliveries and returns from one place.",
  offers: [
    { "@type": "Offer", price: "0", priceCurrency: PRO_PRICE.currency, name: "Free plan" },
    { "@type": "Offer", price: String(PRO_PRICE.launch), priceCurrency: PRO_PRICE.currency, name: "Pro plan (monthly, launch price)" },
  ],
};

const faqStructuredData = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((faq) => ({
    "@type": "Question",
    name: faq.question,
    acceptedAnswer: { "@type": "Answer", text: faq.answer },
  })),
};

const primaryButton =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#0B1020] px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 focus-visible:ring-offset-2";
const secondaryButton =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-6 text-sm font-semibold text-slate-800 transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 focus-visible:ring-offset-2";
const eyebrow = "text-xs font-bold uppercase tracking-[0.16em] text-cyan-800";
const h2 = "text-3xl font-semibold leading-tight tracking-[-0.035em] text-[#0B1020] sm:text-4xl";

function SectionHeading({ kicker, title, description, center = false }: { kicker: string; title: string; description?: string; center?: boolean }) {
  return (
    <div className={`max-w-2xl ${center ? "mx-auto text-center" : ""}`}>
      <p className={eyebrow}>{kicker}</p>
      <h2 className={`mt-4 ${h2}`}>{title}</h2>
      {description ? <p className="mt-4 leading-7 text-slate-600">{description}</p> : null}
    </div>
  );
}

function AndroidPill({ dark = false }: { dark?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold ring-1 ring-inset ${
        dark ? "bg-white/10 text-white ring-white/20" : "bg-white text-slate-700 ring-slate-200"
      }`}
    >
      <Smartphone className="h-3.5 w-3.5" aria-hidden />
      Android app coming soon to Google Play
    </span>
  );
}

export default function LandingPage() {
  return (
    <main className="-mx-4 min-h-screen overflow-hidden bg-[#F7F8FA] text-[#111827] md:-mx-6 lg:-mx-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqStructuredData) }} />

      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-lg">
        <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-6 px-5 sm:px-8 lg:px-10">
          <Link href="/" aria-label="Partrix home" className="shrink-0">
            <PartrixLogo size={36} textClassName="!text-slate-900 dark:!text-slate-900 !text-base !font-bold !tracking-normal" className="[&_span:first-child]:shadow-none" />
          </Link>
          <nav aria-label="Main navigation" className="hidden items-center gap-8 lg:flex">
            {navigation.map((item) => (
              <Link key={item.href} href={item.href} className="text-sm font-medium text-slate-600 transition hover:text-slate-950">
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="hidden items-center gap-3 lg:flex">
            <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 transition hover:text-slate-950">
              Sign in
            </Link>
            <Link href="/signup" className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-[#0B1020] px-4 text-sm font-semibold text-white transition hover:bg-slate-800">
              Start free
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          <MobileMenu items={navigation} />
        </div>
      </header>

      {/* Hero */}
      <section className="relative">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(15,23,42,0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.045)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,black,transparent)]"
        />
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-[-12rem] h-[34rem] w-[60rem] -translate-x-1/2 rounded-full bg-cyan-300/25 blur-[120px]" />

        <div className="relative mx-auto max-w-7xl px-5 pb-16 pt-14 sm:px-8 sm:pt-20 lg:px-10 lg:pb-24 lg:pt-24">
          <div className="mx-auto max-w-3xl text-center">
            <AndroidPill />
            <h1 className="mt-6 text-[2.6rem] font-semibold leading-[1.05] tracking-[-0.045em] text-[#0B1020] sm:text-6xl lg:text-[4.25rem]">
              Run your rental business
              <span className="block bg-gradient-to-r from-cyan-700 via-cyan-600 to-sky-600 bg-clip-text text-transparent">without the chaos.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
              Bookings, stock, customers, payments, deliveries and returns in one simple workspace, built for event,
              party and equipment rental businesses.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/signup" className={primaryButton}>
                Start free
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link href="#how-it-works" className={secondaryButton}>
                See how it works
              </Link>
            </div>
            <ul className="mt-7 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-slate-600">
              {["Free plan", "No card needed", "Works on phone and computer"].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-cyan-700" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          {/* Phones: a large phone screenshot reads better than a shrunken desktop. */}
          <div className="relative mx-auto mt-12 w-[72%] max-w-[300px] sm:hidden">
            <div aria-hidden className="absolute -inset-6 rounded-full bg-cyan-300/30 blur-3xl" />
            <PhoneFrame name="mobile-dashboard.webp" alt="Partrix dashboard on a phone" sizes="72vw" preload className="relative" />
          </div>

          {/* Product composition */}
          <div className="relative mx-auto mt-16 hidden max-w-6xl sm:block">
            <div aria-hidden className="absolute inset-x-10 -bottom-6 top-10 rounded-[2rem] bg-gradient-to-b from-cyan-200/50 to-sky-200/30 blur-2xl" />
            <BrowserFrame
              name="dashboard.webp"
              alt="Partrix dashboard showing active bookings, outstanding balance, stock alerts and a revenue chart"
              address="app.partrix.app/dashboard"
              preload
              sizes="(max-width: 1280px) 100vw, 1152px"
              fallback={{ icon: BarChart3, rows: ["Bookings and availability", "Payments and deposits", "Deliveries and returns"] }}
              className="relative"
            />
            <div className="absolute -bottom-10 right-3 w-[26%] max-w-[230px] sm:-bottom-14 sm:right-8 lg:-right-6">
              <PhoneFrame name="mobile-bookings.webp" alt="Partrix bookings list on a phone" sizes="(max-width: 640px) 30vw, 230px" />
            </div>
            <div className="absolute -left-10 top-[18%] hidden w-64 rounded-xl border border-slate-200 bg-white/95 p-3.5 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.3)] backdrop-blur lg:block">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                  <CreditCard className="h-4.5 w-4.5" aria-hidden />
                </span>
                <div>
                  <p className="text-xs text-slate-500">Payment recorded · Mobile money</p>
                  <p className="text-sm font-semibold tabular-nums text-slate-900">GH₵1,500.00</p>
                </div>
              </div>
            </div>
            <div className="absolute -left-2 bottom-[16%] hidden w-56 rounded-xl border border-slate-200 bg-white/95 p-3.5 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.3)] backdrop-blur lg:-left-14 lg:block">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-50 text-cyan-800">
                  <Truck className="h-4.5 w-4.5" aria-hidden />
                </span>
                <div>
                  <p className="text-xs text-slate-500">Today</p>
                  <p className="text-sm font-semibold text-slate-900">3 deliveries scheduled</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Audience */}
      <section aria-label="Who Partrix is for" className="border-y border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-5 px-5 py-8 sm:px-8 lg:flex-row lg:justify-between lg:px-10">
          <p className="text-sm font-medium text-slate-500">Made for businesses that rent things out</p>
          <ul className="flex flex-wrap justify-center gap-2.5">
            {audience.map(({ icon: Icon, label }) => (
              <li key={label} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-700">
                <Icon className="h-4 w-4 text-cyan-700" aria-hidden />
                {label}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Before / after */}
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:px-10">
        <SectionHeading
          kicker="Why Partrix"
          title="Stop running your rentals on notebooks and WhatsApp."
          description="When the details live in different places, double bookings, missed payments and lost items follow. Partrix puts it all in one place your whole team can trust."
        />
        <div className="mt-12 grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <p className="text-sm font-semibold text-slate-500">Without Partrix</p>
            <ul className="mt-5 space-y-4">
              {before.map((item) => (
                <li key={item} className="flex items-start gap-3 text-[15px] text-slate-600">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                    <X className="h-3 w-3" aria-hidden />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-cyan-200 bg-gradient-to-br from-cyan-50 to-white p-6 sm:p-8">
            <p className="text-sm font-semibold text-cyan-800">With Partrix</p>
            <ul className="mt-5 space-y-4">
              {after.map((item) => (
                <li key={item} className="flex items-start gap-3 text-[15px] text-slate-800">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-600 text-white">
                    <Check className="h-3 w-3" aria-hidden />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Feature bento */}
      <section id="features" className="scroll-mt-20 border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:px-10">
          <SectionHeading kicker="Everything in one place" title="One workspace for the whole rental workflow." center />

          <div className="mt-12 grid gap-5 md:grid-cols-6">
            <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-[#F7F8FA] md:col-span-4">
              <div className="p-6 sm:p-8">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-100 text-cyan-800"><ClipboardList className="h-5 w-5" aria-hidden /></span>
                <h3 className="mt-4 text-xl font-semibold text-[#0B1020]">Bookings with availability built in</h3>
                <p className="mt-2 max-w-md text-sm leading-6 text-slate-600">Filter by status or date, see balances due, and never promise the same tent twice.</p>
              </div>
              <ScreenshotCrop name="bookings.webp" alt="Bookings list with status filters" position="100% 9%" zoom={1.22} className="mx-6 -mb-px min-h-[240px] flex-1 rounded-t-xl border border-b-0 border-slate-200 bg-white shadow-sm sm:mx-8" />
            </article>
            <article className="relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-[#F7F8FA] md:col-span-2">
              <div className="p-6 sm:p-8">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-100 text-cyan-800"><CalendarDays className="h-5 w-5" aria-hidden /></span>
                <h3 className="mt-4 text-xl font-semibold text-[#0B1020]">Calendar</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">Starts, returns and deliveries for every day of the month.</p>
              </div>
              <ScreenshotCrop name="calendar.webp" alt="Monthly rental calendar" position="72% 45%" zoom={1.9} className="mx-6 -mb-px min-h-[240px] flex-1 rounded-t-xl border border-b-0 border-slate-200 bg-white shadow-sm sm:mx-8" />
            </article>
            <article className="relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-[#F7F8FA] md:col-span-3">
              <div className="p-6 sm:p-8">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-100 text-cyan-800"><Package className="h-5 w-5" aria-hidden /></span>
                <h3 className="mt-4 text-xl font-semibold text-[#0B1020]">Inventory and stock alerts</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">What you own, what&apos;s out and what&apos;s running low.</p>
              </div>
              <ScreenshotCrop name="inventory.webp" alt="Inventory with stock levels" position="100% 11%" zoom={1.22} className="mx-6 -mb-px mt-auto aspect-[16/6] rounded-t-xl border border-b-0 border-slate-200 bg-white shadow-sm sm:mx-8" />
            </article>
            <article className="relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-[#F7F8FA] md:col-span-3">
              <div className="p-6 sm:p-8">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-100 text-cyan-800"><Wallet className="h-5 w-5" aria-hidden /></span>
                <h3 className="mt-4 text-xl font-semibold text-[#0B1020]">Payments, deposits and expenses</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">Balances worked out for you, by booking and by customer.</p>
              </div>
              <ScreenshotCrop name="finance.webp" alt="Finance overview with revenue and expenses" position="100% 11%" zoom={1.22} className="mx-6 -mb-px mt-auto aspect-[16/6] rounded-t-xl border border-b-0 border-slate-200 bg-white shadow-sm sm:mx-8" />
            </article>
          </div>

          <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {tiles.map(({ icon: Icon, title, description }) => (
              <li key={title} className="rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-cyan-200 hover:shadow-[0_10px_30px_-15px_rgba(8,145,178,0.4)]">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700"><Icon className="h-5 w-5" aria-hidden /></span>
                <h3 className="mt-4 text-base font-semibold text-[#0B1020]">{title}</h3>
                <p className="mt-1.5 text-sm leading-6 text-slate-600">{description}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Showcase */}
      <section aria-label="Product tour" className="border-t border-slate-200">
        {showcase.map((feature, index) => (
          <article key={feature.id} id={feature.id} className={`scroll-mt-20 ${index % 2 === 1 ? "bg-white" : ""}`}>
            <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16 lg:px-10 lg:py-24">
              <div className={index % 2 === 1 ? "lg:order-2" : ""}>
                <p className={eyebrow}>{feature.eyebrow}</p>
                <h2 className={`mt-4 max-w-xl ${h2}`}>{feature.title}</h2>
                <p className="mt-5 max-w-xl leading-7 text-slate-600">{feature.description}</p>
                <ul className="mt-7 space-y-3">
                  {feature.benefits.map((benefit) => (
                    <li key={benefit} className="flex items-start gap-3 text-sm leading-6 text-slate-700">
                      <span className="mt-1 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-cyan-600 text-white">
                        <Check className="h-2.5 w-2.5" aria-hidden />
                      </span>
                      {benefit}
                    </li>
                  ))}
                </ul>
              </div>
              <div className={`relative ${index % 2 === 1 ? "lg:order-1" : ""}`}>
                <div aria-hidden className="absolute -inset-4 rounded-[2rem] bg-gradient-to-br from-cyan-100/70 via-transparent to-sky-100/60 blur-xl" />
                <BrowserFrame
                  name={feature.screenshot}
                  alt={`${feature.eyebrow} in Partrix`}
                  address={feature.address}
                  fallback={{ icon: feature.icon, rows: feature.benefits }}
                  className="relative"
                />
              </div>
            </div>
          </article>
        ))}
      </section>

      {/* Mobile */}
      <section className="relative overflow-hidden bg-[#0B1020] text-white">
        <div aria-hidden className="pointer-events-none absolute -left-40 top-0 h-[30rem] w-[30rem] rounded-full bg-cyan-500/20 blur-[120px]" />
        <div aria-hidden className="pointer-events-none absolute -right-40 bottom-0 h-[26rem] w-[26rem] rounded-full bg-sky-500/15 blur-[120px]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-2 lg:px-10">
          <div>
            <AndroidPill dark />
            <h2 className="mt-6 text-3xl font-semibold leading-tight tracking-[-0.035em] sm:text-4xl">Your rental business in your pocket.</h2>
            <p className="mt-5 max-w-lg leading-7 text-slate-300">
              Check today&apos;s deliveries from the truck, take a booking at the venue and record a mobile money payment the
              moment it lands. Partrix is designed for the phone first, not squeezed onto it.
            </p>
            <ul className="mt-7 space-y-3 text-sm text-slate-200">
              {["Big, thumb-friendly buttons and a bottom menu", "Create a booking in a few taps", "Same data on your phone and computer, always in sync"].map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
            <Link href="/signup" className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-white px-6 text-sm font-semibold text-[#0B1020] transition hover:bg-cyan-50">
              Start free on any device
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          <div className="relative mx-auto flex w-full max-w-md items-end justify-center gap-5 sm:gap-7">
            <PhoneFrame name="mobile-dashboard.webp" alt="Partrix dashboard on a phone" sizes="(max-width: 640px) 45vw, 220px" className="w-[46%] max-w-[220px] -rotate-3 translate-y-6" />
            <PhoneFrame name="mobile-bookings.webp" alt="Partrix bookings on a phone" sizes="(max-width: 640px) 45vw, 220px" className="w-[46%] max-w-[220px] rotate-3 -translate-y-4" />
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="scroll-mt-20 mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:px-10">
        <SectionHeading kicker="How it works" title="Up and running in an afternoon." description="No installation and no training course. If you can use WhatsApp, you can use Partrix." center />
        <ol className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <li key={step.title} className="relative rounded-2xl border border-slate-200 bg-white p-6">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#0B1020] text-sm font-semibold text-white">{index + 1}</span>
              <h3 className="mt-5 text-base font-semibold text-[#0B1020]">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{step.description}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Pricing */}
      <section id="pricing" className="scroll-mt-20 border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:px-10">
          <SectionHeading kicker="Pricing" title="Free to start. Pro when you grow." description="Use Partrix free for as long as you like. Upgrade to Pro for unlimited use and a cleaner, unbranded look." center />
          <div className="mt-12">
            <PricingTable />
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20 mx-auto max-w-4xl px-5 py-20 sm:px-8 sm:py-24">
        <SectionHeading kicker="FAQ" title="Questions, answered." center />
        <div className="mt-10">
          <Faq />
        </div>
      </section>

      {/* Final CTA */}
      <section className="px-5 pb-20 sm:px-8 lg:px-10">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl bg-[#0B1020] px-6 py-14 text-center text-white sm:px-12 sm:py-20">
          <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 h-72 w-[40rem] -translate-x-1/2 rounded-full bg-cyan-500/30 blur-[100px]" />
          <h2 className="relative mx-auto max-w-2xl text-3xl font-semibold leading-tight tracking-[-0.035em] sm:text-5xl">Ready to take control of your rentals?</h2>
          <p className="relative mx-auto mt-5 max-w-xl leading-7 text-slate-300">Create your free workspace in two minutes. No card, no contract.</p>
          <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/signup" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-white px-6 text-sm font-semibold text-[#0B1020] transition hover:bg-cyan-50">
              Start free
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link href="/login" className="inline-flex min-h-12 items-center justify-center rounded-lg border border-white/20 px-6 text-sm font-semibold text-white transition hover:bg-white/10">
              Sign in
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-10">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
            <div>
              <Link href="/" aria-label="Partrix home">
                <PartrixLogo size={34} textClassName="!text-slate-900 dark:!text-slate-900 !text-base !font-bold !tracking-normal" className="[&_span:first-child]:shadow-none" />
              </Link>
              <p className="mt-4 max-w-xs text-sm leading-6 text-slate-600">The operating system for rental businesses.</p>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Product</h2>
              <ul className="mt-4 space-y-3 text-sm text-slate-600">
                <li><Link className="hover:text-slate-950" href="#features">Features</Link></li>
                <li><Link className="hover:text-slate-950" href="#pricing">Pricing</Link></li>
                <li><Link className="hover:text-slate-950" href="#faq">FAQ</Link></li>
              </ul>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Tour</h2>
              <ul className="mt-4 space-y-3 text-sm text-slate-600">
                <li><Link className="hover:text-slate-950" href="#showcase-bookings">Bookings</Link></li>
                <li><Link className="hover:text-slate-950" href="#showcase-inventory">Inventory</Link></li>
                <li><Link className="hover:text-slate-950" href="#showcase-finance">Money</Link></li>
              </ul>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Account</h2>
              <ul className="mt-4 space-y-3 text-sm text-slate-600">
                <li><Link className="hover:text-slate-950" href="/signup">Create a workspace</Link></li>
                <li><Link className="hover:text-slate-950" href="/login">Sign in</Link></li>
                <li><Link className="hover:text-slate-950" href="/forgot-password">Forgot password</Link></li>
              </ul>
            </div>
          </div>
          <div className="mt-10 flex flex-col gap-3 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} Partrix by SKS Labs. All rights reserved.</p>
            <nav aria-label="Legal" className="flex flex-wrap gap-x-5 gap-y-2">
              <Link className="hover:text-slate-900" href="/privacy">Privacy Policy</Link>
              <Link className="hover:text-slate-900" href="/terms">Terms of Service</Link>
              <Link className="hover:text-slate-900" href="/delete-account">Delete account</Link>
            </nav>
          </div>
        </div>
      </footer>
    </main>
  );
}
