import sharp from "sharp";
import { getBooking } from "@/services/booking";
import { listPayments } from "@/services/finance";
import { getOrganizationSettings } from "@/services/settings";
import { logActivity } from "@/services/audit";
import { requirePermission } from "@/lib/permissions";
import { formatAmount, formatDate } from "@/lib/branding";
import { createNotification } from "@/services/notification";
import { sendEmail } from "@/lib/email";
import { decodeImageDataUrl } from "@/lib/imageProcessing";
import { getStoredImage } from "@/services/images";
import { escapeHtml, escapeHtmlMultiline } from "@/lib/html";
import { InvalidOperationError, NotFoundError } from "@/lib/domainErrors";
import type { BookingDTO } from "@/types/booking";
import type { PaymentDTO } from "@/types/finance";
import type { SettingsDTO } from "@/types/settings";
import {
  buildPdf,
  drawImage,
  fit,
  hexToRgb,
  line,
  margin,
  measure,
  pageHeight,
  pageWidth,
  readableOnWhite,
  rect,
  rgbString,
  roundedRect,
  text,
  textRight,
  tint,
  wrapToWidth,
  type PdfImage,
} from "@/lib/pdf";
import { getWorkspacePlan } from "@/services/plans";

export type InvoiceData = {
  booking: BookingDTO;
  payments: PaymentDTO[];
  settings: SettingsDTO;
  invoiceNumber: string;
  issuedAt: Date;
  /** Uploaded logo bytes (StoredImage); legacy data-URL logos are read from settings. */
  logoBytes?: Buffer | null;
  /** Free-plan invoices carry a small "Created with Partrix" line. */
  branding?: boolean;
};

const maxLogoBytes = 5 * 1024 * 1024;
const maxLogoPixels = 25_000_000;

function money(value: number, settings: SettingsDTO) {
  return formatAmount(value, settings);
}

async function preparePdfImage(data: Pick<InvoiceData, "settings" | "logoBytes">): Promise<PdfImage | null> {
  const input = data.logoBytes ?? decodeImageDataUrl(data.settings.business.logoData || data.settings.business.logoUrl);
  if (!input) return null;
  if (input.length > maxLogoBytes) {
    throw new InvalidOperationError("The business logo is empty or exceeds the supported size.");
  }

  try {
    const image = await sharp(input, { limitInputPixels: maxLogoPixels })
      .rotate()
      .flatten({ background: "#ffffff" })
      .resize({ width: 512, height: 512, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 90 })
      .toBuffer({ resolveWithObject: true });

    return {
      data: image.data,
      width: image.info.width,
      height: image.info.height,
    };
  } catch (error) {
    throw new InvalidOperationError("The business logo could not be processed for the invoice.", { cause: error });
  }
}

function buildInvoiceNumber(settings: SettingsDTO, booking: BookingDTO) {
  const suffix = booking.bookingNumber.replace(/^BKG-/, "");
  return `${settings.invoice.invoicePrefix}-${suffix}`;
}

export const INVOICE_BRANDING_TEXT = "Created with Partrix - partrix.app";

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: "Cash",
  CREDIT_CARD: "Card",
  BANK_TRANSFER: "Bank transfer",
  CHECK: "Cheque",
  MOBILE_WALLET: "Mobile money",
};
const PAYMENT_TYPE_LABELS: Record<string, string> = { RENTAL: "Rental", SECURITY_DEPOSIT: "Deposit", REFUND: "Refund" };

/** Inclusive rental days, matching how bookings are priced (services/booking.ts). */
function rentalDaysBetween(start: string, end: string | null) {
  const from = new Date(start);
  const to = new Date(end ?? start);
  const days = Math.floor((Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate()) - Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate())) / 86_400_000) + 1;
  return Math.max(1, days);
}

/**
 * The amounts printed on an invoice. Everything reconciles with the booking's stored
 * figures: balance due = unpaid rental + unpaid deposit.
 */
export function invoiceFigures(booking: BookingDTO, payments: PaymentDTO[]) {
  const bookingDays = rentalDaysBetween(booking.eventDate, booking.returnDate);
  const lines = booking.bookingItems.map((item) => {
    const gross = item.totalPrice + item.discount;
    const perDay = item.unitPrice * item.quantity;
    // Days as actually charged; falls back to the booking's days for free items.
    const days = perDay > 0 ? Math.max(1, Math.round(gross / perDay)) : bookingDays;
    return { item, gross, days };
  });
  const itemsSubtotal = lines.reduce((sum, line) => sum + line.gross, 0);
  const discount = booking.bookingItems.reduce((sum, item) => sum + item.discount, 0) + booking.discount;
  const depositOutstanding = Math.max(0, booking.depositOutstanding ?? booking.depositAmount - booking.depositPaid);
  const rentalBalance = Math.max(0, booking.balanceDue - depositOutstanding);
  const rentalPaid = Math.max(0, booking.totalAmount - rentalBalance);
  const received = payments.filter((payment) => payment.status === "COMPLETED");
  return { bookingDays, lines, itemsSubtotal, discount, depositOutstanding, rentalBalance, rentalPaid, received };
}

type Rgb = { r: number; g: number; b: number };

function buildInvoicePages(data: InvoiceData, logo: PdfImage | null) {
  const { booking, payments, settings, invoiceNumber, issuedAt } = data;
  const L = margin;
  const R = pageWidth - margin;
  const W = R - L;
  const TOP = pageHeight - 40;
  const BOTTOM = 64; // keep clear of the footer (its rule sits at 54)

  const brand = hexToRgb(settings.appearance.brandColor);
  const brandFill = rgbString(brand);
  const brandText = rgbString(readableOnWhite(brand));
  const brandTint = rgbString(tint(brand, 0.9));
  const ink = "0.07 0.09 0.13";
  const body = "0.20 0.24 0.30";
  const muted = "0.42 0.46 0.52";
  const rule = "0.88 0.90 0.93";
  const panel = "0.965 0.972 0.98";

  const amount = (value: number) => (value < 0 ? `-${money(Math.abs(value), settings)}` : money(value, settings));
  const figures = invoiceFigures(booking, payments);
  const customerName = `${booking.customer.firstName} ${booking.customer.lastName}`.trim() || "Customer";
  const dueDate = booking.returnDate || booking.eventDate;
  const cancelled = booking.status === "CANCELLED";
  const paidInFull = booking.balanceDue <= 0;
  const anyPaid = figures.rentalPaid > 0 || booking.depositPaid > 0;

  const status: { label: string; text: Rgb; fill: Rgb } = cancelled
    ? { label: "CANCELLED", text: { r: 0.35, g: 0.38, b: 0.43 }, fill: { r: 0.93, g: 0.94, b: 0.95 } }
    : paidInFull
      ? { label: "PAID", text: { r: 0.02, g: 0.42, b: 0.25 }, fill: { r: 0.86, g: 0.97, b: 0.91 } }
      : anyPaid
        ? { label: "PARTIALLY PAID", text: { r: 0.6, g: 0.33, b: 0.02 }, fill: { r: 1, g: 0.95, b: 0.84 } }
        : { label: "PAYMENT DUE", text: { r: 0.72, g: 0.11, b: 0.16 }, fill: { r: 0.99, g: 0.91, b: 0.91 } };

  const pages: string[] = [];
  let content = "";
  let y = TOP;

  // ---- Page handling -------------------------------------------------------
  function newPage() {
    pages.push(content);
    content = rect(0, pageHeight - 5, pageWidth, 5, brandFill);
    y = TOP;
    content += text(L, y - 10, fit(settings.business.name, W / 2, 10, "F2"), 10, "F2", ink);
    content += textRight(R, y - 10, `Invoice ${invoiceNumber} (continued)`, 9, "F1", muted);
    y -= 34;
  }
  function ensure(height: number, onNewPage?: () => void) {
    if (y - height < BOTTOM) {
      newPage();
      onNewPage?.();
    }
  }

  // ---- Header --------------------------------------------------------------
  content += rect(0, pageHeight - 5, pageWidth, 5, brandFill);
  const leftWidth = 300;
  let leftY = y;
  if (logo) {
    content += drawImage("Logo", logo, L, leftY - 46, 150, 46, "left");
    leftY -= 62;
  }
  for (const nameLine of wrapToWidth(settings.business.name, leftWidth, 15, "F2").slice(0, 2)) {
    content += text(L, leftY - 12, nameLine, 15, "F2", ink);
    leftY -= 19;
  }
  leftY -= 4;
  const businessAddress = [settings.business.address, settings.business.city, settings.business.stateProvince, settings.business.postalCode, settings.business.country]
    .filter(Boolean)
    .join(", ");
  const contactLines = [
    ...wrapToWidth(businessAddress, leftWidth, 8.5).slice(0, 2),
    [settings.business.businessPhone || settings.business.phone, settings.business.businessEmail || settings.business.contactEmail].filter(Boolean).join("  ·  "),
    settings.business.website || "",
    settings.business.taxId ? `Tax ID: ${settings.business.taxId}` : "",
  ].filter(Boolean);
  for (const contact of contactLines) {
    content += text(L, leftY - 8, fit(contact, leftWidth, 8.5), 8.5, "F1", muted);
    leftY -= 12.5;
  }

  let rightY = y;
  content += textRight(R, rightY - 20, "INVOICE", 24, "F2", ink);
  rightY -= 38;
  content += textRight(R, rightY, fit(invoiceNumber, 200, 9.5, "F2"), 9.5, "F2", body);
  rightY -= 22;
  const pillWidth = measure(status.label, 7.5, "F2") + 18;
  content += roundedRect(R - pillWidth, rightY - 6, pillWidth, 17, 8.5, rgbString(status.fill));
  content += text(R - pillWidth + 9, rightY - 0.5, status.label, 7.5, "F2", rgbString(status.text));
  rightY -= 18;

  y = Math.min(leftY, rightY) - 18;
  content += line(L, y, R, y, rule, 0.8);
  y -= 26;

  // ---- Bill to / details ---------------------------------------------------
  const detailsX = 330;
  let billY = y;
  content += text(L, billY, "BILL TO", 7.5, "F2", brandText);
  billY -= 17;
  content += text(L, billY, fit(customerName, 260, 12, "F2"), 12, "F2", ink);
  billY -= 15;
  const customerLines = [
    booking.customer.company || "",
    booking.customer.email || "",
    booking.customer.phone || "",
    ...wrapToWidth(booking.customer.address || "", 260, 9).slice(0, 2),
  ].filter(Boolean);
  for (const customerLine of customerLines) {
    content += text(L, billY, fit(customerLine, 260, 9), 9, "F1", body);
    billY -= 13;
  }

  let detailY = y;
  content += text(detailsX, detailY, "DETAILS", 7.5, "F2", brandText);
  detailY -= 17;
  const rentalTo = booking.returnDate ? formatDate(booking.returnDate, settings) : "Open";
  const detailRows: Array<[string, string]> = [
    ["Issue date", formatDate(issuedAt, settings)],
    ["Booking", booking.bookingNumber],
    ["Rental", `${formatDate(booking.eventDate, settings)} to ${rentalTo}`],
    ["Rental days", String(figures.bookingDays)],
    ...(booking.deliveryDate ? ([["Delivery", formatDate(booking.deliveryDate, settings)]] as Array<[string, string]>) : []),
    ...(!paidInFull && !cancelled ? ([["Due date", formatDate(dueDate, settings)]] as Array<[string, string]>) : []),
  ];
  for (const [label, value] of detailRows) {
    content += text(detailsX, detailY, label, 8.5, "F1", muted);
    content += text(detailsX + 72, detailY, fit(value, R - detailsX - 72, 8.5, "F2"), 8.5, "F2", ink);
    detailY -= 15;
  }

  y = Math.min(billY, detailY) - 14;

  // ---- Amount due banner ---------------------------------------------------
  const bannerHeight = 46;
  content += roundedRect(L, y - bannerHeight, W, bannerHeight, 8, brandTint);
  content += text(L + 16, y - 19, cancelled ? "Booking cancelled" : paidInFull ? "Paid in full" : "Amount due", 9, "F2", brandText);
  content += text(
    L + 16,
    y - 34,
    cancelled ? "No further payment is due for this booking." : paidInFull ? "Thank you. Nothing more is owed on this booking." : `Please pay by ${formatDate(dueDate, settings)}.`,
    8.5,
    "F1",
    body,
  );
  // Cancelled bookings owe nothing (they're excluded from outstanding balances everywhere else).
  if (!cancelled) content += textRight(R - 16, y - 31, amount(Math.max(0, booking.balanceDue)), 20, "F2", ink);
  y -= bannerHeight + 26;

  // ---- Items table ---------------------------------------------------------
  // Every column is left-aligned at its x, like the item names; totals line up under AMOUNT.
  const col = { qty: 318, days: 360, rate: 400, amount: 476 };
  const descWidth = col.qty - 14 - (L + 10);
  function tableHeader() {
    content += roundedRect(L, y - 8, W, 24, 5, panel);
    content += text(L + 10, y, "ITEM", 7.5, "F2", muted);
    content += text(col.qty, y, "QTY", 7.5, "F2", muted);
    content += text(col.days, y, "DAYS", 7.5, "F2", muted);
    content += text(col.rate, y, "RATE / DAY", 7.5, "F2", muted);
    content += text(col.amount, y, "AMOUNT", 7.5, "F2", muted);
    y -= 26;
  }
  ensure(60);
  tableHeader();

  for (const { item, gross, days } of figures.lines) {
    const nameLines = wrapToWidth(item.inventoryItemName, descWidth, 9.5, "F2").slice(0, 2);
    const detail = [
      ...(item.notes ? wrapToWidth(item.notes, descWidth, 8).slice(0, 2) : []),
      ...(item.discount > 0 ? [`Discount ${amount(-item.discount)}`] : []),
    ];
    // y is this row's first baseline; the divider sits 9pt below the last line, the next row 16pt below that.
    const lastLineOffset = (nameLines.length - 1) * 12.5 + detail.length * 11;
    const rowHeight = lastLineOffset + 9 + 16;
    ensure(lastLineOffset + 20, tableHeader);

    let rowY = y;
    content += text(col.qty, rowY, fit(item.quantity, col.days - col.qty - 6, 9.5), 9.5, "F1", body);
    content += text(col.days, rowY, days, 9.5, "F1", body);
    content += text(col.rate, rowY, fit(money(item.unitPrice, settings), col.amount - col.rate - 8, 9.5), 9.5, "F1", body);
    content += text(col.amount, rowY, fit(money(gross, settings), R - col.amount, 9.5, "F2"), 9.5, "F2", ink);
    for (const nameLine of nameLines) {
      content += text(L + 10, rowY, nameLine, 9.5, "F2", ink);
      rowY -= 12.5;
    }
    rowY += 12.5; // back to the last name line
    for (const detailLine of detail) {
      rowY -= 11;
      content += text(L + 10, rowY, detailLine, 8, "F1", muted);
    }
    content += line(L, y - lastLineOffset - 9, R, y - lastLineOffset - 9, rule, 0.5);
    y -= rowHeight;
  }

  // ---- Totals (right) and payments received (left) -------------------------
  y -= 12;
  const totalsLeft = 330;
  const totalRows: Array<{ label: string; value: number; strong?: boolean; rule?: boolean }> = [
    { label: "Items subtotal", value: figures.itemsSubtotal },
    ...(figures.discount > 0 ? [{ label: "Discount", value: -figures.discount }] : []),
    ...(booking.deliveryFee > 0 ? [{ label: "Delivery fee", value: booking.deliveryFee }] : []),
    ...(booking.setupFee > 0 ? [{ label: "Setup fee", value: booking.setupFee }] : []),
    { label: "Total", value: booking.totalAmount, strong: true, rule: true },
    ...(figures.rentalPaid > 0 ? [{ label: "Paid", value: -figures.rentalPaid }] : []),
    ...(figures.rentalPaid > 0 ? [{ label: "Rental balance", value: figures.rentalBalance, strong: true, rule: true }] : []),
  ];
  const depositRows: Array<{ label: string; value: number }> =
    booking.depositAmount > 0
      ? [
          { label: "Deposit required", value: booking.depositAmount },
          { label: "Deposit paid", value: booking.depositPaid },
          ...(booking.depositRefunded > 0 ? [{ label: "Deposit refunded", value: booking.depositRefunded }] : []),
        ]
      : [];
  const received = figures.received.slice(0, 6);
  const totalsHeight = totalRows.length * 19 + (depositRows.length ? depositRows.length * 16 + 34 : 0) + 8;
  const paymentsHeight = received.length ? received.length * 15 + 40 : 0;
  ensure(Math.max(totalsHeight, paymentsHeight) + 10);

  let totalsY = y;
  for (const row of totalRows) {
    if (row.rule) {
      content += line(totalsLeft, totalsY + 13, R, totalsY + 13, rule, 0.7);
      totalsY -= 4;
    }
    content += text(totalsLeft, totalsY, row.label, row.strong ? 9.5 : 9, row.strong ? "F2" : "F1", row.strong ? ink : muted);
    content += text(col.amount, totalsY, amount(row.value), row.strong ? 9.5 : 9, row.strong ? "F2" : "F1", ink);
    totalsY -= 19;
  }
  if (depositRows.length) {
    totalsY -= 8;
    content += text(totalsLeft, totalsY, "REFUNDABLE DEPOSIT", 7.5, "F2", brandText);
    totalsY -= 16;
    for (const row of depositRows) {
      content += text(totalsLeft, totalsY, row.label, 8.5, "F1", muted);
      content += text(col.amount, totalsY, money(row.value, settings), 8.5, "F1", ink);
      totalsY -= 16;
    }
  }

  let paymentsY = y;
  if (received.length) {
    // Amounts left-aligned in their own column, like the items table.
    const paymentsAmountX = totalsLeft - 96;
    content += text(L, paymentsY, "PAYMENTS RECEIVED", 7.5, "F2", brandText);
    paymentsY -= 17;
    for (const payment of received) {
      const kind = PAYMENT_TYPE_LABELS[payment.type] ?? payment.type;
      const label = `${formatDate(payment.processedAt || payment.createdAt, settings)}  ${PAYMENT_METHOD_LABELS[payment.method] ?? payment.method} · ${kind}`;
      content += text(L, paymentsY, fit(label, paymentsAmountX - L - 10, 8.5), 8.5, "F1", body);
      content += text(paymentsAmountX, paymentsY, amount(payment.type === "REFUND" ? -payment.amount : payment.amount), 8.5, "F1", ink);
      paymentsY -= 15;
    }
    if (figures.received.length > received.length) {
      content += text(L, paymentsY, `and ${figures.received.length - received.length} more`, 8, "F1", muted);
      paymentsY -= 15;
    }
  }
  y = Math.min(totalsY, paymentsY) - 10;

  // ---- Notes ---------------------------------------------------------------
  if (booking.notes) {
    const noteLines = wrapToWidth(booking.notes, W, 9);
    ensure(36); // heading and the first line stay together
    y -= 6;
    content += text(L, y, "NOTES", 7.5, "F2", brandText);
    y -= 16;
    for (const noteLine of noteLines) {
      ensure(14);
      content += text(L, y, noteLine, 9, "F1", body);
      y -= 13;
    }
  }

  pages.push(content);

  // ---- Footers (need the page count) ---------------------------------------
  const footerText = settings.invoice.invoiceFooter || "Thank you for your business.";
  const footerLines = wrapToWidth(footerText, W - 110, 8).slice(0, 2);
  return pages.map((page, index) => {
    let footer = line(L, 54, R, 54, rule, 0.5);
    footerLines.forEach((footerLine, lineIndex) => {
      footer += text(L, 40 - lineIndex * 11, footerLine, 8, "F1", muted);
    });
    footer += textRight(R, 40, `Page ${index + 1} of ${pages.length}`, 8, "F1", muted);
    if (data.branding) footer += text(L, 16, INVOICE_BRANDING_TEXT, 6.5, "F1", "0.6 0.64 0.7");
    return page + footer;
  });
}

export async function getInvoiceData(bookingId: string): Promise<InvoiceData | null> {
  const user = await requirePermission("finance:read");
  const [booking, settings, payments] = await Promise.all([
    getBooking(bookingId),
    getOrganizationSettings(),
    listPayments(undefined, undefined, { bookingId }),
  ]);

  if (!booking) return null;

  const logo = settings.business.logoImageId
    ? await getStoredImage(user.organizationId!, settings.business.logoImageId)
    : null;

  return {
    booking,
    settings,
    logoBytes: logo ? Buffer.from(logo.bytes) : null,
    payments,
    invoiceNumber: buildInvoiceNumber(settings, booking),
    issuedAt: new Date(),
    branding: (await getWorkspacePlan(user.organizationId!)).features.invoiceBranding,
  };
}

export async function generateInvoicePdfFromData(data: InvoiceData) {
  const logo = await preparePdfImage(data);
  return buildPdf(buildInvoicePages(data, logo), logo);
}

export async function generateInvoicePdf(bookingId: string, options?: { notify?: boolean }) {
  const data = await getInvoiceData(bookingId);
  if (!data) return null;

  if (options?.notify !== false) {
    const user = await requirePermission("finance:read");
    await createNotification({
      organizationId: user.organizationId!,
      userId: user.id,
      type: "INVOICE",
      priority: data.booking.balanceDue > 0 ? "INFO" : "SUCCESS",
      title: "Invoice created",
      message: `${data.invoiceNumber} was generated for ${data.booking.bookingNumber}.`,
      href: `/api/bookings/${data.booking.id}/invoice`,
      entity: "Booking",
      entityId: data.booking.id,
      metadata: { invoiceNumber: data.invoiceNumber, balanceDue: data.booking.balanceDue },
    });
  }

  return {
    data,
    pdf: await generateInvoicePdfFromData(data),
    filename: `${data.invoiceNumber}.pdf`,
  };
}

export async function sendInvoiceEmail(options: {
  bookingId: string;
  to: string;
  message?: string;
  userId?: string | null;
}) {
  const user = await requirePermission("finance:read");
  const recipient = options.to.trim();
  if (!recipient) {
    throw new InvalidOperationError("Enter a recipient email address.");
  }

  const invoice = await generateInvoicePdf(options.bookingId, { notify: false });
  if (!invoice) {
    throw new NotFoundError("Booking not found.");
  }

  const { data, pdf, filename } = invoice;
  const businessName = data.settings.business.name;
  const intro = options.message?.trim()
    ? escapeHtmlMultiline(options.message.trim())
    : `Thank you for booking with ${escapeHtml(businessName)}. Your invoice is attached as a PDF.`;

  await sendEmail({
    to: recipient,
    subject: `Invoice ${data.invoiceNumber} for ${data.booking.bookingNumber}`,
    html: `
      <div style="font-family:Arial,sans-serif;color:#111827;line-height:1.5">
        <h2 style="margin:0 0 12px">Invoice ${escapeHtml(data.invoiceNumber)}</h2>
        <p>${intro}</p>
        <p><strong>Booking:</strong> ${escapeHtml(data.booking.bookingNumber)}<br/><strong>Balance due:</strong> ${escapeHtml(money(data.booking.balanceDue, data.settings))}</p>
        <p style="color:#6b7280;font-size:12px">Sent by ${escapeHtml(businessName)} via Partrix.</p>
      </div>
    `,
    attachments: [{ filename, content: pdf.toString("base64"), contentType: "application/pdf" }],
  });

  await logActivity({
    organizationId: user.organizationId!,
    userId: options.userId ?? user.id,
    bookingId: data.booking.id,
    action: "Send invoice",
    entity: "Booking",
    entityId: data.booking.id,
    details: { invoiceNumber: data.invoiceNumber, recipient },
    level: "INFO",
  });

  await createNotification({
    organizationId: user.organizationId!,
    userId: options.userId ?? user.id,
    type: "INVOICE",
    priority: "SUCCESS",
    title: "Invoice sent",
    message: `${data.invoiceNumber} was sent to ${recipient}.`,
    href: `/bookings/${data.booking.id}`,
    entity: "Booking",
    entityId: data.booking.id,
    metadata: { invoiceNumber: data.invoiceNumber, recipient },
  });

  return { invoiceNumber: data.invoiceNumber, recipient };
}
