import { describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { defaultSettings } from "@/lib/settingsValidation";
import type { BookingDTO } from "@/types/booking";
import type { SettingsDTO } from "@/types/settings";

vi.mock("@/services/booking", () => ({ getBooking: vi.fn() }));
vi.mock("@/services/finance", () => ({ listPayments: vi.fn() }));
vi.mock("@/services/settings", () => ({ getOrganizationSettings: vi.fn() }));
vi.mock("@/services/audit", () => ({ logActivity: vi.fn() }));
vi.mock("@/lib/permissions", () => ({ requirePermission: vi.fn() }));
vi.mock("@/services/notification", () => ({ createNotification: vi.fn() }));
vi.mock("@/services/images", () => ({ getStoredImage: vi.fn() }));
vi.mock("@/services/plans", () => ({ getWorkspacePlan: vi.fn() }));

import { INVOICE_BRANDING_TEXT, generateInvoicePdfFromData, invoiceFigures, type InvoiceData } from "@/services/invoice";

const booking: BookingDTO = {
  id: "booking-id",
  bookingNumber: "BKG-1",
  customer: {
    id: "customer-id",
    firstName: "Taylor",
    lastName: "User",
    email: null,
    phone: null,
    company: null,
    address: null,
  },
  eventDate: "2026-12-01T00:00:00.000Z",
  deliveryDate: null,
  returnDate: "2026-12-01T00:00:00.000Z",
  status: "CONFIRMED",
  notes: null,
  deliveryFee: 0,
  setupFee: 0,
  discount: 15,
  totalAmount: 165,
  depositAmount: 0,
  depositPaid: 0,
  depositRefunded: 0,
  depositOutstanding: 0,
  depositStatus: "PENDING",
  refundStatus: "NONE",
  balanceDue: 165,
  bookingItems: [
    {
      id: "booking-item-a",
      inventoryItemId: "item-a",
      inventoryItemName: "Chair",
      quantity: 1,
      unitPrice: 100,
      discount: 10,
      totalPrice: 90,
      returnedQuantity: 0,
      notes: null,
    },
    {
      id: "booking-item-b",
      inventoryItemId: "item-b",
      inventoryItemName: "Table",
      quantity: 1,
      unitPrice: 100,
      discount: 10,
      totalPrice: 90,
      returnedQuantity: 0,
      notes: null,
    },
  ],
  createdAt: "2026-11-24T00:00:00.000Z",
  updatedAt: "2026-11-24T00:00:00.000Z",
};

describe("booking invoice PDF", () => {
  it("adds the Created with Partrix line only on Free-plan invoices", async () => {
    const base: InvoiceData = {
      booking,
      payments: [],
      settings: defaultSettings as unknown as SettingsDTO,
      invoiceNumber: "INV-1",
      issuedAt: new Date("2026-11-24T00:00:00.000Z"),
    };

    const free = (await generateInvoicePdfFromData({ ...base, branding: true })).toString("latin1");
    const pro = (await generateInvoicePdfFromData({ ...base, branding: false })).toString("latin1");

    expect(free).toContain(`(${INVOICE_BRANDING_TEXT})`);
    expect(pro).not.toContain(INVOICE_BRANDING_TEXT);
  });

  it("shows the gross item subtotal and combined item and booking discounts", async () => {
    const invoice: InvoiceData = {
      booking,
      payments: [],
      settings: defaultSettings as unknown as SettingsDTO,
      invoiceNumber: "INV-1",
      issuedAt: new Date("2026-11-24T00:00:00.000Z"),
    };

    const pdfText = (await generateInvoicePdfFromData(invoice)).toString("latin1");

    expect(pdfText).toContain("(Items subtotal)");
    expect(pdfText).toContain("($200.00)");
    expect(pdfText).toContain("(Discount)");
    expect(pdfText).toContain("(-$35.00)");
    expect(pdfText).toContain("(Total)");
    expect(pdfText).toContain("($165.00)");
  });

  it("embeds an uploaded logo in the PDF instead of showing the placeholder", async () => {
    const logo = await sharp({
      create: {
        width: 2,
        height: 2,
        channels: 3,
        background: { r: 20, g: 120, b: 200 },
      },
    }).png().toBuffer();
    const invoice: InvoiceData = {
      booking,
      payments: [],
      settings: {
        ...defaultSettings,
        business: {
          ...defaultSettings.business,
          logoData: `data:image/png;base64,${logo.toString("base64")}`,
        },
      } as unknown as SettingsDTO,
      invoiceNumber: "INV-1",
      issuedAt: new Date("2026-11-24T00:00:00.000Z"),
    };

    const pdfText = (await generateInvoicePdfFromData(invoice)).toString("latin1");

    expect(pdfText).toContain("/Subtype /Image");
    expect(pdfText).toContain("/DCTDecode");
    expect(pdfText).toContain("/Logo Do");
    expect(pdfText).not.toContain("(LOGO)");
  });

  it("supports SVG logos uploaded through workspace settings", async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"><rect width="2" height="2" fill="#1478c8"/></svg>',
    );
    const invoice: InvoiceData = {
      booking,
      payments: [],
      settings: {
        ...defaultSettings,
        business: {
          ...defaultSettings.business,
          logoData: `data:image/svg+xml;base64,${svg.toString("base64")}`,
        },
      } as unknown as SettingsDTO,
      invoiceNumber: "INV-1",
      issuedAt: new Date("2026-11-24T00:00:00.000Z"),
    };

    const pdfText = (await generateInvoicePdfFromData(invoice)).toString("latin1");

    expect(pdfText).toContain("/Subtype /Image");
    expect(pdfText).not.toContain("(LOGO)");
  });

  it("reconciles: total minus rental paid plus unpaid deposit equals the balance due", () => {
    const withDeposit = {
      ...booking,
      eventDate: "2026-12-01T00:00:00.000Z",
      returnDate: "2026-12-03T00:00:00.000Z",
      bookingItems: [{ ...booking.bookingItems[0], quantity: 2, unitPrice: 50, discount: 0, totalPrice: 300 }],
      discount: 0,
      totalAmount: 300,
      depositAmount: 100,
      depositPaid: 40,
      depositOutstanding: 60,
      balanceDue: 260, // 200 rental + 60 deposit
    };
    const payments = [
      { id: "p1", bookingId: "booking-id", amount: 100, type: "RENTAL", method: "CASH", status: "COMPLETED", transactionReference: null, processedById: null, processedAt: null, notes: null, createdAt: "2026-11-25T00:00:00.000Z" },
      { id: "p2", bookingId: "booking-id", amount: 40, type: "SECURITY_DEPOSIT", method: "CASH", status: "COMPLETED", transactionReference: null, processedById: null, processedAt: null, notes: null, createdAt: "2026-11-25T00:00:00.000Z" },
    ] as InvoiceData["payments"];
    const figures = invoiceFigures(withDeposit, payments);
    expect(figures.bookingDays).toBe(3);
    expect(figures.lines[0].days).toBe(3); // 2 × 50 × 3 days = 300
    expect(figures.rentalPaid).toBe(100); // deposit payments are not rental payments
    expect(figures.rentalBalance).toBe(200);
    expect(figures.rentalBalance + figures.depositOutstanding).toBe(withDeposit.balanceDue);
  });

  it("prints the cedi sign and omits zero-value rows and the logo placeholder", async () => {
    const settings = structuredClone(defaultSettings) as unknown as SettingsDTO;
    settings.localization.currency = { ...settings.localization.currency, symbol: "GH₵", isoCode: "GHS" };
    const pdfText = (await generateInvoicePdfFromData({ booking, payments: [], settings, invoiceNumber: "INV-1", issuedAt: new Date() })).toString("latin1");
    expect(pdfText).toContain("/Encoding /WinAnsiEncoding");
    expect(pdfText).toContain("(GH¢165.00)"); // GH₵ is printed as GH¢
    expect(pdfText).not.toContain("(Delivery fee)");
    expect(pdfText).not.toContain("(Setup fee)");
    expect(pdfText).not.toContain("(LOGO)");
  });
});
