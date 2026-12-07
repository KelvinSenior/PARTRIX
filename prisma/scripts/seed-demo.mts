/**
 * Creates a self-contained demo workspace ("Harbor Event Rentals") filled with
 * made-up data, for product screenshots and demos. Never touches other workspaces.
 *
 *   npx tsx prisma/scripts/seed-demo.mts            # create (fails if it exists)
 *   npx tsx prisma/scripts/seed-demo.mts --reset    # delete and recreate
 *   npx tsx prisma/scripts/seed-demo.mts --remove   # delete the demo workspace
 *
 * Money and stock fields follow the same rules as services/booking.ts and
 * services/finance.ts: balanceDue = unpaid rental + unpaid deposit, and items on
 * open bookings count as rented.
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../app/generated/prisma/index.js";

const DEMO_SLUG = "demo-harbor";
const DEMO_EMAIL = "demo@partrix.app";
const args = new Set(process.argv.slice(2));

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required.");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

/* ---------- helpers ---------- */

// Deterministic pseudo-random numbers so every run produces the same story.
let seed = 20261206;
function rand() {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}
const pick = <T,>(list: T[]) => list[Math.floor(rand() * list.length)];
const money = (cents: number) => (cents / 100).toFixed(2);

const today = new Date();
today.setUTCHours(0, 0, 0, 0);
/** A calendar date stored as UTC midnight, like the app's date inputs. */
function day(offset: number) {
  const date = new Date(today);
  date.setUTCDate(date.getUTCDate() + offset);
  return date;
}
/** A timestamp on a given day at a given hour (UTC ≈ Accra time). */
function at(offset: number, hour: number, minute = 0) {
  const date = day(offset);
  date.setUTCHours(hour, minute, 0, 0);
  return date;
}
function bookingNumber(created: Date) {
  const stamp = created.toISOString().replace(/[-:TZ.]/g, "");
  return `BKG-${stamp}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

/* ---------- reference data (all fictional) ---------- */

const inventory = [
  { sku: "CHR-CHV-GLD", name: "Chiavari chair, gold", category: "Seating", price: 800, cost: 25000, fee: 15000, total: 500, min: 40 },
  { sku: "CHR-PLS-WHT", name: "Plastic chair, white", category: "Seating", price: 300, cost: 6000, fee: 6000, total: 500, min: 60 },
  { sku: "CHR-CRS-WD", name: "Cross-back chair, wood", category: "Seating", price: 1200, cost: 38000, fee: 20000, total: 120, min: 20 },
  { sku: "TBL-RND-6", name: "Round banquet table, 6 ft", category: "Tables", price: 2500, cost: 90000, fee: 40000, total: 60, min: 8 },
  { sku: "TBL-REC-8", name: "Rectangular table, 8 ft", category: "Tables", price: 2200, cost: 80000, fee: 35000, total: 40, min: 6 },
  { sku: "TBL-CKT", name: "Cocktail high table", category: "Tables", price: 3000, cost: 70000, fee: 30000, total: 24, min: 4 },
  { sku: "TNT-FRM-10", name: "Frame tent, 10 × 10 m", category: "Tents", price: 120000, cost: 2400000, fee: 300000, total: 6, min: 2 },
  { sku: "TNT-PGD-6", name: "Pagoda tent, 6 × 6 m", category: "Tents", price: 65000, cost: 1300000, fee: 200000, total: 8, min: 2 },
  { sku: "LIN-TBL-WHT", name: "Table cloth, white satin", category: "Linen", price: 900, cost: 12000, fee: 8000, total: 150, min: 30 },
  { sku: "LIN-NAP-GLD", name: "Napkins, gold (pack of 10)", category: "Linen", price: 1500, cost: 9000, fee: 6000, total: 80, min: 15 },
  { sku: "LGT-FAIRY", name: "Fairy light canopy", category: "Lighting", price: 18000, cost: 260000, fee: 60000, total: 10, min: 3 },
  { sku: "LGT-UPL-RGB", name: "LED uplighter, RGB", category: "Lighting", price: 4000, cost: 85000, fee: 25000, total: 30, min: 6 },
  { sku: "SND-PA-KIT", name: "PA system with 2 mics", category: "Sound", price: 45000, cost: 900000, fee: 150000, total: 4, min: 1 },
  { sku: "DEC-ARCH", name: "Floral entrance arch", category: "Decor", price: 35000, cost: 420000, fee: 90000, total: 3, min: 1 },
  { sku: "CTR-CHAFER", name: "Chafing dish set", category: "Catering", price: 2500, cost: 45000, fee: 20000, total: 40, min: 8 },
  { sku: "PWR-GEN-10", name: "Generator, 10 kVA", category: "Power", price: 90000, cost: 2200000, fee: 250000, total: 2, min: 1 },
];

const customers = [
  { firstName: "Ama", lastName: "Mensah", company: "Golden Vows Weddings", address: "12 Palm Close, East Legon, Accra" },
  { firstName: "Kwabena", lastName: "Owusu", company: null, address: "4 Ridge Road, Kumasi" },
  { firstName: "Efua", lastName: "Asante", company: "Bright Minds School", address: "Plot 9, Tema Community 11" },
  { firstName: "Kofi", lastName: "Boateng", company: "Boateng & Sons Ltd", address: "27 Liberation Road, Accra" },
  { firstName: "Akosua", lastName: "Darko", company: null, address: "8 Sunflower Street, Spintex, Accra" },
  { firstName: "Yaw", lastName: "Appiah", company: "Harmony Church", address: "Church Lane, Adenta, Accra" },
  { firstName: "Abena", lastName: "Osei", company: "Ivory Events Co.", address: "15 Cantonments Avenue, Accra" },
  { firstName: "Kojo", lastName: "Amoah", company: null, address: "3 Lake View, Takoradi" },
  { firstName: "Adwoa", lastName: "Agyei", company: "Bloom Bakery", address: "Osu Oxford Street, Accra" },
  { firstName: "Kwame", lastName: "Frimpong", company: "TechHub Accra", address: "6 Independence Avenue, Accra" },
  { firstName: "Esi", lastName: "Quaye", company: null, address: "21 Coastal Road, Cape Coast" },
  { firstName: "Nana", lastName: "Addo", company: "Royal Heritage Foundation", address: "Airport Residential Area, Accra" },
];

type PlanLine = { sku: string; quantity: number; discount?: number };
type PlanPayment = { amount: number; method: "CASH" | "MOBILE_WALLET" | "BANK_TRANSFER" | "CREDIT_CARD"; type?: "RENTAL" | "SECURITY_DEPOSIT" | "REFUND"; daysAfterCreate?: number };
type PlanBooking = {
  customer: number;
  status: "PENDING" | "CONFIRMED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  event: number; // days from today
  days?: number; // rental length
  createdBefore?: number; // created N days before the event
  lines: PlanLine[];
  deliveryFee?: number;
  setupFee?: number;
  discount?: number;
  depositPercent?: number;
  payments: PlanPayment[];
  delivery?: "SCHEDULED" | "IN_TRANSIT" | "DELIVERED" | "COMPLETED";
  notes?: string;
};

// Amounts are in pesewas (1/100 cedi). Payment amounts of -1 mean "pay the full balance".
const bookings: PlanBooking[] = [
  // Past three months: mostly completed, one cancelled.
  { customer: 0, status: "COMPLETED", event: -84, lines: [{ sku: "CHR-CHV-GLD", quantity: 150 }, { sku: "TBL-RND-6", quantity: 15 }, { sku: "LIN-TBL-WHT", quantity: 15 }, { sku: "DEC-ARCH", quantity: 1 }], deliveryFee: 30000, setupFee: 40000, payments: [{ amount: 150000, method: "MOBILE_WALLET", daysAfterCreate: 1 }, { amount: -1, method: "BANK_TRANSFER", daysAfterCreate: 12 }], delivery: "COMPLETED", notes: "Garden wedding. Set up by 2 pm." },
  { customer: 3, status: "COMPLETED", event: -76, lines: [{ sku: "TNT-FRM-10", quantity: 1 }, { sku: "CHR-PLS-WHT", quantity: 200 }, { sku: "PWR-GEN-10", quantity: 1 }], deliveryFee: 45000, payments: [{ amount: -1, method: "BANK_TRANSFER", daysAfterCreate: 3 }], delivery: "COMPLETED" },
  { customer: 5, status: "COMPLETED", event: -69, lines: [{ sku: "CHR-PLS-WHT", quantity: 300 }, { sku: "SND-PA-KIT", quantity: 1 }], deliveryFee: 25000, payments: [{ amount: -1, method: "CASH", daysAfterCreate: 2 }], delivery: "COMPLETED", notes: "Harvest service" },
  { customer: 8, status: "CANCELLED", event: -62, lines: [{ sku: "TBL-CKT", quantity: 6 }, { sku: "LGT-UPL-RGB", quantity: 8 }], payments: [], notes: "Customer postponed to next year." },
  { customer: 6, status: "COMPLETED", event: -55, lines: [{ sku: "CHR-CRS-WD", quantity: 80 }, { sku: "TBL-REC-8", quantity: 10 }, { sku: "LGT-FAIRY", quantity: 2 }, { sku: "LIN-NAP-GLD", quantity: 8 }], deliveryFee: 35000, setupFee: 50000, payments: [{ amount: 200000, method: "MOBILE_WALLET", daysAfterCreate: 1 }, { amount: -1, method: "MOBILE_WALLET", daysAfterCreate: 9 }], delivery: "COMPLETED" },
  { customer: 9, status: "COMPLETED", event: -47, lines: [{ sku: "TBL-CKT", quantity: 10 }, { sku: "LGT-UPL-RGB", quantity: 12 }, { sku: "SND-PA-KIT", quantity: 1 }], deliveryFee: 20000, payments: [{ amount: -1, method: "CREDIT_CARD", daysAfterCreate: 2 }], delivery: "COMPLETED", notes: "Product launch" },
  { customer: 2, status: "COMPLETED", event: -40, lines: [{ sku: "TNT-PGD-6", quantity: 3 }, { sku: "CHR-PLS-WHT", quantity: 250 }, { sku: "CTR-CHAFER", quantity: 10 }], deliveryFee: 40000, payments: [{ amount: -1, method: "BANK_TRANSFER", daysAfterCreate: 5 }], delivery: "COMPLETED", notes: "Speech and prize-giving day" },
  { customer: 11, status: "COMPLETED", event: -33, lines: [{ sku: "CHR-CHV-GLD", quantity: 200 }, { sku: "TBL-RND-6", quantity: 20 }, { sku: "LIN-TBL-WHT", quantity: 20 }, { sku: "LGT-FAIRY", quantity: 3 }, { sku: "DEC-ARCH", quantity: 1 }], deliveryFee: 50000, setupFee: 80000, discount: 50000, payments: [{ amount: 300000, method: "BANK_TRANSFER", daysAfterCreate: 1 }, { amount: -1, method: "BANK_TRANSFER", daysAfterCreate: 14 }], delivery: "COMPLETED", notes: "Fundraising gala dinner" },
  { customer: 4, status: "COMPLETED", event: -26, lines: [{ sku: "CHR-PLS-WHT", quantity: 80 }, { sku: "TBL-REC-8", quantity: 8 }, { sku: "CTR-CHAFER", quantity: 6 }], deliveryFee: 15000, payments: [{ amount: -1, method: "MOBILE_WALLET", daysAfterCreate: 1 }], delivery: "COMPLETED", notes: "Naming ceremony" },
  { customer: 1, status: "COMPLETED", event: -19, lines: [{ sku: "TNT-PGD-6", quantity: 2 }, { sku: "CHR-PLS-WHT", quantity: 150 }, { sku: "PWR-GEN-10", quantity: 1 }], deliveryFee: 60000, payments: [{ amount: -1, method: "CASH", daysAfterCreate: 2 }], delivery: "COMPLETED", notes: "Funeral reception" },
  { customer: 7, status: "COMPLETED", event: -12, lines: [{ sku: "CHR-CRS-WD", quantity: 60 }, { sku: "TBL-RND-6", quantity: 8 }, { sku: "LGT-UPL-RGB", quantity: 10 }], deliveryFee: 30000, setupFee: 30000, payments: [{ amount: -1, method: "MOBILE_WALLET", daysAfterCreate: 3 }], delivery: "COMPLETED" },
  { customer: 10, status: "COMPLETED", event: -6, createdBefore: 4, lines: [{ sku: "CHR-PLS-WHT", quantity: 120 }, { sku: "TBL-REC-8", quantity: 10 }], deliveryFee: 20000, payments: [{ amount: 100000, method: "MOBILE_WALLET", daysAfterCreate: 1 }, { amount: -1, method: "CASH", daysAfterCreate: 6 }], delivery: "COMPLETED", notes: "Family reunion" },
  // This week: out with customers or about to go.
  { customer: 6, status: "IN_PROGRESS", event: -1, days: 3, createdBefore: 5, lines: [{ sku: "TNT-FRM-10", quantity: 1 }, { sku: "CHR-CHV-GLD", quantity: 120 }, { sku: "TBL-RND-6", quantity: 12 }, { sku: "LGT-FAIRY", quantity: 2 }], deliveryFee: 50000, setupFee: 60000, depositPercent: 20, payments: [{ amount: 400000, method: "BANK_TRANSFER", daysAfterCreate: 1 }, { amount: 150000, method: "MOBILE_WALLET", type: "SECURITY_DEPOSIT", daysAfterCreate: 2 }], delivery: "DELIVERED", notes: "Two-day conference. Collect on Wednesday." },
  { customer: 0, status: "CONFIRMED", event: 0, createdBefore: 5, lines: [{ sku: "CHR-CHV-GLD", quantity: 100 }, { sku: "TBL-RND-6", quantity: 10 }, { sku: "LIN-TBL-WHT", quantity: 10 }, { sku: "LIN-NAP-GLD", quantity: 10 }], deliveryFee: 30000, setupFee: 30000, depositPercent: 15, payments: [{ amount: 200000, method: "MOBILE_WALLET", daysAfterCreate: 1 }], delivery: "IN_TRANSIT", notes: "Engagement ceremony" },
  { customer: 9, status: "CONFIRMED", event: 1, createdBefore: 4, lines: [{ sku: "TBL-CKT", quantity: 8 }, { sku: "SND-PA-KIT", quantity: 1 }, { sku: "LGT-UPL-RGB", quantity: 6 }], deliveryFee: 20000, payments: [{ amount: 150000, method: "CREDIT_CARD", daysAfterCreate: 1 }], delivery: "SCHEDULED", notes: "End-of-year office party" },
  { customer: 5, status: "CONFIRMED", event: 2, createdBefore: 3, lines: [{ sku: "CHR-PLS-WHT", quantity: 250 }, { sku: "TNT-PGD-6", quantity: 2 }], deliveryFee: 35000, payments: [{ amount: -1, method: "CASH", daysAfterCreate: 2 }], delivery: "SCHEDULED", notes: "Christmas carols night" },
  // Coming up.
  { customer: 3, status: "CONFIRMED", event: 6, createdBefore: 4, lines: [{ sku: "TNT-FRM-10", quantity: 2 }, { sku: "CHR-PLS-WHT", quantity: 120 }, { sku: "PWR-GEN-10", quantity: 1 }], deliveryFee: 60000, depositPercent: 20, payments: [{ amount: 500000, method: "BANK_TRANSFER", daysAfterCreate: 1 }], delivery: "SCHEDULED" },
  { customer: 8, status: "PENDING", event: 9, lines: [{ sku: "TBL-CKT", quantity: 6 }, { sku: "CTR-CHAFER", quantity: 8 }, { sku: "LIN-TBL-WHT", quantity: 6 }], deliveryFee: 15000, payments: [], notes: "Bakery anniversary. Awaiting deposit." },
  { customer: 11, status: "PENDING", event: 13, lines: [{ sku: "CHR-CHV-GLD", quantity: 120 }, { sku: "TBL-RND-6", quantity: 18 }, { sku: "DEC-ARCH", quantity: 1 }, { sku: "LGT-FAIRY", quantity: 2 }], deliveryFee: 50000, setupFee: 70000, payments: [] },
  { customer: 2, status: "CONFIRMED", event: 18, createdBefore: 3, lines: [{ sku: "CHR-PLS-WHT", quantity: 200 }, { sku: "TBL-REC-8", quantity: 15 }, { sku: "SND-PA-KIT", quantity: 1 }], deliveryFee: 40000, payments: [{ amount: 300000, method: "MOBILE_WALLET", daysAfterCreate: 1 }], delivery: "SCHEDULED", notes: "New year staff durbar" },
  { customer: 4, status: "PENDING", event: 24, lines: [{ sku: "CHR-CRS-WD", quantity: 50 }, { sku: "TBL-RND-6", quantity: 6 }, { sku: "LIN-NAP-GLD", quantity: 5 }], deliveryFee: 25000, payments: [] },
];

const expenses = [
  { category: "MAINTENANCE", amount: 85000, offset: -80, vendor: "QuickFix Workshop", notes: "Tent frame welding" },
  { category: "OPERATIONS", amount: 120000, offset: -74, vendor: "Total Energies", notes: "Fuel for delivery truck" },
  { category: "PROCUREMENT", amount: 650000, offset: -66, vendor: "Accra Furniture Mart", notes: "20 new cross-back chairs" },
  { category: "MARKETING", amount: 60000, offset: -58, vendor: "PrintPro", notes: "Flyers and banners" },
  { category: "OPERATIONS", amount: 135000, offset: -45, vendor: "Total Energies", notes: "Fuel for delivery truck" },
  { category: "MAINTENANCE", amount: 40000, offset: -38, vendor: "CleanRight Laundry", notes: "Linen dry cleaning" },
  { category: "OPERATIONS", amount: 180000, offset: -30, vendor: "Casual labour", notes: "Set-up crew, gala dinner" },
  { category: "OPERATIONS", amount: 140000, offset: -17, vendor: "Total Energies", notes: "Fuel for delivery truck" },
  { category: "MARKETING", amount: 45000, offset: -10, vendor: "Social media ads", notes: "December promotion" },
  { category: "MAINTENANCE", amount: 55000, offset: -4, vendor: "CleanRight Laundry", notes: "Linen dry cleaning" },
] as const;

const drivers = ["Daniel K.", "Samuel A.", "Joseph M."];
const vehicles = ["Truck GR 4521-22", "Van GT 1180-23"];

/* ---------- commands ---------- */

async function removeDemo() {
  const organization = await prisma.organization.findUnique({ where: { slug: DEMO_SLUG }, select: { id: true } });
  if (organization) {
    // Booking items reference inventory with onDelete: Restrict, so clear them before the cascade.
    await prisma.$transaction([
      prisma.damageReport.deleteMany({ where: { organizationId: organization.id } }),
      prisma.bookingItem.deleteMany({ where: { organizationId: organization.id } }),
      prisma.user.deleteMany({ where: { organizationId: organization.id } }),
      prisma.organization.delete({ where: { id: organization.id } }),
    ]);
  }
  // A demo user left without a workspace (e.g. by an interrupted run).
  await prisma.user.deleteMany({ where: { email: DEMO_EMAIL } });
  return Boolean(organization);
}

async function createDemo() {
  const password = randomBytes(9).toString("base64url");
  const organization = await prisma.organization.create({
    data: {
      name: "Harbor Event Rentals",
      slug: DEMO_SLUG,
      settings: {
        business: {
          name: "Harbor Event Rentals",
          slug: DEMO_SLUG,
          businessEmail: "hello@harbor-rentals.example",
          businessPhone: "+233 30 000 0000",
          address: "14 Harbour Road",
          city: "Tema",
          country: "Ghana",
        },
        localization: {
          currency: { name: "Ghanaian Cedi", isoCode: "GHS", symbol: "GH₵", symbolPosition: "before", decimalPlaces: 2, decimalSeparator: ".", thousandsSeparator: ",", locale: "en-GH" },
          timeZone: "Africa/Accra",
          dateFormat: "DD/MM/YYYY",
        },
        payment: { acceptedMethods: ["CASH", "MOBILE_WALLET", "BANK_TRANSFER", "CREDIT_CARD"], requireTransactionReference: false },
        invoice: { invoicePrefix: "HER", invoiceFooter: "Thank you for renting with Harbor Event Rentals.", emailInvoices: false },
      },
    },
  });

  const admin = await prisma.user.create({
    data: {
      email: DEMO_EMAIL,
      password: await bcrypt.hash(password, 12),
      name: "Adjoa Mensah",
      role: "ADMIN",
      organizationId: organization.id,
    },
  });
  await prisma.organization.update({ where: { id: organization.id }, data: { ownerId: admin.id } });

  await prisma.user.create({
    data: {
      email: "staff@harbor-rentals.example",
      password: await bcrypt.hash(randomBytes(12).toString("hex"), 12),
      name: "Yaw Mensah",
      role: "STAFF",
      organizationId: organization.id,
      createdAt: day(-70),
    },
  });

  const items = new Map<string, { id: string; price: number; total: number; out: number; damaged: number; fee: number; name: string }>();
  for (const [index, item] of inventory.entries()) {
    const created = await prisma.inventoryItem.create({
      data: {
        organizationId: organization.id,
        sku: item.sku,
        name: item.name,
        category: item.category,
        unitPrice: money(item.price),
        costPrice: money(item.cost),
        damageFee: money(item.fee),
        totalQuantity: item.total,
        availableQuantity: item.total,
        minimumThreshold: item.min,
        createdAt: day(-100 + index),
      },
    });
    items.set(item.sku, { id: created.id, price: item.price, total: item.total, out: 0, damaged: 0, fee: item.fee, name: item.name });
  }

  const customerIds: string[] = [];
  for (const [index, customer] of customers.entries()) {
    const handle = `${customer.firstName}.${customer.lastName}`.toLowerCase();
    const created = await prisma.customer.create({
      data: {
        organizationId: organization.id,
        firstName: customer.firstName,
        lastName: customer.lastName,
        company: customer.company,
        email: `${handle}@example.com`,
        phone: `+233 24 000 ${String(1000 + index * 37).slice(-4)}`,
        address: customer.address,
        createdAt: day(-95 + index * 3),
      },
    });
    customerIds.push(created.id);
  }

  let referenceCounter = 1000;
  const createdBookings: Array<{ id: string; number: string; status: string; customerId: string; eventOffset: number; lines: PlanLine[] }> = [];

  for (const plan of bookings) {
    const rentalDays = plan.days ?? 1;
    const createdOffset = plan.event - (plan.createdBefore ?? 10 + Math.floor(rand() * 12));
    const created = at(Math.min(createdOffset, 0), 9 + Math.floor(rand() * 8), Math.floor(rand() * 60));
    const lines = plan.lines.map((line) => {
      const item = items.get(line.sku)!;
      const gross = item.price * line.quantity * rentalDays;
      const discount = line.discount ?? 0;
      return { ...line, item, unit: item.price, discount, total: Math.max(0, gross - discount) };
    });
    const subtotal = lines.reduce((sum, line) => sum + line.total, 0);
    const deliveryFee = plan.deliveryFee ?? 0;
    const setupFee = plan.setupFee ?? 0;
    const discount = plan.discount ?? 0;
    const total = Math.max(0, subtotal + deliveryFee + setupFee - discount);
    const deposit = plan.depositPercent ? Math.round((total * plan.depositPercent) / 100 / 100) * 100 : 0;

    // Apply payments in order with the same allocation rules as recordPayment.
    let rentalPaid = 0;
    let depositPaid = 0;
    const paymentRows: Array<{ amount: number; method: PlanPayment["method"]; type: "RENTAL" | "SECURITY_DEPOSIT"; when: Date }> = [];
    for (const payment of plan.payments) {
      const type = payment.type === "SECURITY_DEPOSIT" ? "SECURITY_DEPOSIT" : "RENTAL";
      const outstanding = type === "SECURITY_DEPOSIT" ? deposit - depositPaid : total - rentalPaid + (deposit - depositPaid);
      const amount = payment.amount === -1 ? outstanding : Math.min(payment.amount, outstanding);
      if (amount <= 0) continue;
      if (type === "SECURITY_DEPOSIT") {
        depositPaid += amount;
      } else {
        const toRental = Math.min(amount, total - rentalPaid);
        rentalPaid += toRental;
        depositPaid += Math.min(amount - toRental, deposit - depositPaid);
      }
      const when = at(Math.min(createdOffset + (payment.daysAfterCreate ?? 0), 0), 10 + Math.floor(rand() * 7), Math.floor(rand() * 60));
      paymentRows.push({ amount, method: payment.method, type, when });
    }
    const balanceDue = Math.max(0, total - rentalPaid) + Math.max(0, deposit - depositPaid);

    const isClosed = plan.status === "COMPLETED" || plan.status === "CANCELLED";
    const deliveryDate = day(plan.event);
    // getRentalDays counts both the event day and the return day.
    const returnDate = day(plan.event + rentalDays - 1);

    const booking = await prisma.booking.create({
      data: {
        organizationId: organization.id,
        bookingNumber: bookingNumber(created),
        customerId: customerIds[plan.customer],
        eventDate: day(plan.event),
        deliveryDate,
        returnDate,
        status: plan.status,
        notes: plan.notes ?? null,
        deliveryFee: money(deliveryFee),
        setupFee: money(setupFee),
        discount: money(discount),
        totalAmount: money(total),
        depositAmount: money(deposit),
        depositPaid: money(depositPaid),
                depositStatus: deposit === 0 || depositPaid >= deposit ? "PAID" : "PENDING",
        balanceDue: money(balanceDue),
        createdById: admin.id,
        createdAt: created,
        bookingItems: {
          create: lines.map((line) => ({
            organizationId: organization.id,
            inventoryItemId: line.item.id,
            quantity: line.quantity,
            unitPrice: money(line.unit),
            discount: money(line.discount),
            totalPrice: money(line.total),
            returnedQuantity: plan.status === "COMPLETED" ? line.quantity : 0,
            createdAt: created,
          })),
        },
      },
    });

    for (const row of paymentRows) {
      referenceCounter += 1;
      await prisma.payment.create({
        data: {
          organizationId: organization.id,
          bookingId: booking.id,
          amount: money(row.amount),
          method: row.method,
          type: row.type,
          status: "COMPLETED",
          transactionReference: row.method === "CASH" ? null : `${row.method === "MOBILE_WALLET" ? "MOMO" : row.method === "CREDIT_CARD" ? "CARD" : "TRF"}-${referenceCounter}`,
          processedById: admin.id,
          processedAt: row.when,
          createdAt: row.when,
        },
      });
    }

    if (!isClosed) {
      for (const line of lines) line.item.out += line.quantity;
    }

    if (plan.delivery) {
      const delivered = plan.delivery === "DELIVERED" || plan.delivery === "COMPLETED";
      await prisma.delivery.create({
        data: {
          organizationId: organization.id,
          bookingId: booking.id,
          customerId: customerIds[plan.customer],
          status: plan.delivery,
          scheduledAt: at(plan.event, 8 + Math.floor(rand() * 4)),
          deliveredAt: delivered ? at(plan.event, 11) : null,
          pickupAt: at(plan.event + rentalDays - 1, 18),
          driver: pick(drivers),
          vehicle: pick(vehicles),
          address: customers[plan.customer].address,
          instructions: plan.status === "IN_PROGRESS" ? "Call on arrival. Gate code at security." : null,
          createdAt: created,
        },
      });
    }

    createdBookings.push({ id: booking.id, number: booking.bookingNumber, status: plan.status, customerId: customerIds[plan.customer], eventOffset: plan.event, lines: plan.lines });
  }

  // One damage report from a recent completed booking.
  const damaged = createdBookings.filter((booking) => booking.status === "COMPLETED").at(-2)!;
  const damagedItem = items.get("CHR-CRS-WD")!;
  damagedItem.damaged += 2;
  await prisma.damageReport.create({
    data: {
      organizationId: organization.id,
      bookingId: damaged.id,
      inventoryItemId: damagedItem.id,
      reportedById: admin.id,
      reportDate: at(damaged.eventOffset + 1, 15),
      quantity: 2,
      severity: "MODERATE",
      notes: "Two chairs returned with cracked back rests.",
      createdAt: at(damaged.eventOffset + 1, 15),
    },
  });

  // Stock counters: items on open bookings are out; damaged items are not available.
  for (const item of items.values()) {
    await prisma.inventoryItem.update({
      where: { id: item.id },
      data: {
        rentedQuantity: item.out,
        damagedQuantity: item.damaged,
        availableQuantity: Math.max(0, item.total - item.out - item.damaged),
      },
    });
  }

  for (const expense of expenses) {
    await prisma.expense.create({
      data: {
        organizationId: organization.id,
        category: expense.category,
        amount: money(expense.amount),
        incurredAt: day(expense.offset),
        vendor: expense.vendor,
        notes: expense.notes,
        createdById: admin.id,
        createdAt: at(expense.offset, 14),
      },
    });
  }

  const upcoming = createdBookings.find((booking) => booking.status === "PENDING")!;
  await prisma.notification.createMany({
    data: [
      { organizationId: organization.id, userId: admin.id, type: "BOOKING", priority: "WARNING", title: "Deposit still due", message: `${upcoming.number} is waiting for a deposit.`, href: `/bookings/${upcoming.id}`, entity: "Booking", entityId: upcoming.id, createdAt: at(0, 8) },
      { organizationId: organization.id, userId: admin.id, type: "INVENTORY", priority: "WARNING", title: "Low stock", message: "Frame tent, 10 × 10 m is running low for this week.", href: "/inventory", entity: "InventoryItem", entityId: items.get("TNT-FRM-10")!.id, createdAt: at(-1, 17) },
      { organizationId: organization.id, userId: admin.id, type: "PAYMENT", priority: "SUCCESS", title: "Payment recorded", message: "GH₵1,500.00 received by mobile money.", href: "/finance", entity: "Payment", createdAt: at(-1, 12) },
    ],
  });

  await prisma.activityLog.createMany({
    data: createdBookings.slice(-8).map((booking, index) => ({
      organizationId: organization.id,
      userId: admin.id,
      bookingId: booking.id,
      action: index % 3 === 0 ? "Record payment" : "Create booking",
      entity: index % 3 === 0 ? "Payment" : "Booking",
      entityId: booking.id,
      details: JSON.stringify({ bookingNumber: booking.number }),
      createdAt: at(-8 + index, 11),
    })),
  });

  return { organizationId: organization.id, adminId: admin.id, password, bookings: createdBookings.length };
}

async function main() {
  if (args.has("--remove")) {
    const removed = await removeDemo();
    console.log(removed ? "Demo workspace removed." : "No demo workspace found.");
    return;
  }

  const existing = await prisma.organization.findUnique({ where: { slug: DEMO_SLUG }, select: { id: true } });
  if (existing && !args.has("--reset")) {
    throw new Error(`The demo workspace already exists. Run with --reset to recreate it, or --remove to delete it.`);
  }
  if (existing || args.has("--reset")) await removeDemo();

  const result = await createDemo();
  console.log(`Demo workspace created with ${result.bookings} bookings.`);
  console.log(`organizationId=${result.organizationId}`);
  console.log(`adminId=${result.adminId}`);
  console.log(`Sign in: ${DEMO_EMAIL} / ${result.password}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
