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
import { buildPdf, drawImage, hexToRgb, line, margin, pageHeight, pageWidth, rect, text, wrap, type PdfImage } from "@/lib/pdf";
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

function addFooter(content: string, settings: SettingsDTO, invoiceNumber: string, pageNumber: number, branding = false) {
  const footer = settings.invoice.invoiceFooter || "Thank you for your business.";
  return (
    content +
    line(margin, 42, pageWidth - margin, 42, "0.88 0.91 0.95", 0.5) +
    text(margin, 25, footer, 8, "F1", "0.35 0.39 0.45") +
    text(pageWidth - 142, 25, `${invoiceNumber} / Page ${pageNumber}`, 8, "F1", "0.35 0.39 0.45") +
    (branding ? text(margin, 12, INVOICE_BRANDING_TEXT, 6.5, "F1", "0.58 0.62 0.68") : "")
  );
}

function buildInvoicePages(data: InvoiceData, logo: PdfImage | null) {
  const { booking, payments, settings, invoiceNumber, issuedAt } = data;
  const brand = hexToRgb(settings.appearance.brandColor);
  const brandColor = `${brand.r.toFixed(3)} ${brand.g.toFixed(3)} ${brand.b.toFixed(3)}`;
  const ink = "0.07 0.09 0.13";
  const muted = "0.35 0.39 0.45";
  const soft = "0.96 0.97 0.98";
  const rule = "0.86 0.88 0.92";
  const paid = payments
    .filter((payment) => payment.status === "COMPLETED")
    .reduce((sum, payment) => sum + payment.amount, 0);
  const itemDiscounts = booking.bookingItems.reduce((sum, item) => sum + item.discount, 0);
  const itemsSubtotal = booking.bookingItems.reduce(
    (sum, item) => sum + item.totalPrice + item.discount,
    0,
  );
  const totalDiscount = itemDiscounts + booking.discount;
  const customerName = `${booking.customer.firstName} ${booking.customer.lastName}`.trim();
  const dueDate = booking.returnDate || booking.eventDate;
  const rentalPeriod = `${formatDate(booking.eventDate, settings)} - ${booking.returnDate ? formatDate(booking.returnDate, settings) : "Open"}`;
  const paymentStatus = booking.balanceDue <= 0 ? "Paid" : paid > 0 ? "Partially paid" : "Payment due";
  const businessEmail = settings.business.businessEmail || settings.business.contactEmail || "";
  const businessPhone = settings.business.businessPhone || settings.business.phone || "";
  const businessAddress = [
    settings.business.address,
    settings.business.city,
    settings.business.stateProvince,
    settings.business.country,
    settings.business.postalCode,
  ].filter(Boolean).join(", ");
  const pages: string[] = [];

  let content = "";
  let y = pageHeight - 58;

  content += text(margin, y, settings.business.name, 18, "F2", ink);
  content += rect(margin, y - 12, 58, 3, brandColor);
  content += text(pageWidth - 148, y + 2, "INVOICE", 24, "F2", ink);
  if (logo) {
    content += drawImage("Logo", logo, pageWidth - 94, y - 46, 52, 52);
  } else {
    content += rect(pageWidth - 94, y - 46, 52, 52, soft);
    content += text(pageWidth - 85, y - 17, "LOGO", 9, "F2", muted);
  }
  content += text(margin, y - 32, businessAddress, 8, "F1", muted);
  content += text(margin, y - 46, businessPhone, 8, "F1", muted);
  content += text(margin + 138, y - 46, businessEmail, 8, "F1", muted);
  content += text(margin, y - 60, settings.business.website || "", 8, "F1", muted);
  content += line(margin, y - 78, pageWidth - margin, y - 78, rule, 0.8);

  y -= 112;
  const metaRows = [
    ["Invoice number", invoiceNumber],
    ["Booking number", booking.bookingNumber],
    ["Issue date", formatDate(issuedAt, settings)],
    ["Due date", formatDate(dueDate, settings)],
    ["Payment status", paymentStatus],
  ];

  content += text(margin, y, "Customer details", 9, "F2", brandColor);
  content += text(margin, y - 20, customerName || "Customer", 13, "F2", ink);
  content += text(margin, y - 38, booking.customer.company || "", 9, "F1", muted);
  content += text(margin, y - 54, booking.customer.email || "", 9, "F1", muted);
  content += text(margin, y - 70, booking.customer.phone || "", 9, "F1", muted);
  wrap(booking.customer.address || "", 44).slice(0, 2).forEach((lineText, index) => {
    content += text(margin, y - 86 - index * 14, lineText, 9, "F1", muted);
  });

  const metaX = 344;
  content += rect(metaX - 16, y - 116, 209, 136, "0.985 0.988 0.992");
  metaRows.forEach(([label, value], index) => {
    const rowY = y - 4 - index * 24;
    content += text(metaX, rowY, label, 8, "F2", muted);
    content += text(metaX + 88, rowY, value, 8.5, "F1", ink);
  });

  y -= 148;
  content += text(margin, y, "Rental period", 9, "F2", brandColor);
  content += text(margin + 100, y, rentalPeriod, 9, "F1", ink);
  y -= 30;
  content += text(margin, y, "Itemized rental", 11, "F2", ink);
  y -= 20;
  content += rect(margin, y - 6, pageWidth - margin * 2, 26, "0.94 0.96 0.98");
  content += text(margin + 12, y + 3, "Description", 8, "F2", ink);
  content += text(322, y + 3, "Qty", 8, "F2", ink);
  content += text(378, y + 3, "Rate", 8, "F2", ink);
  content += text(482, y + 3, "Amount", 8, "F2", ink);
  y -= 26;

  booking.bookingItems.forEach((item, index) => {
    if (y < 150) {
      pages.push(addFooter(content, settings, invoiceNumber, pages.length + 1, data.branding));
      content = "";
      y = pageHeight - 78;
      content += text(margin, y, `${invoiceNumber} - continued`, 12, "F2", "0.05 0.07 0.12");
      y -= 35;
    }

    const rowHeight = 42;
    if (index % 2 === 0) content += rect(margin, y - 26, pageWidth - margin * 2, rowHeight, "0.985 0.988 0.992");
    content += text(margin + 12, y, item.inventoryItemName, 9, "F2", ink);
    if (item.notes) content += text(margin + 12, y - 14, item.notes, 8, "F1", muted);
    content += text(326, y, item.quantity, 9, "F1", ink);
    content += text(378, y, money(item.unitPrice, settings), 9, "F1", ink);
    content += text(466, y, money(item.totalPrice + item.discount, settings), 9, "F2", ink);
    y -= rowHeight;
  });

  y -= 8;
  const totalsX = 344;
  const totals = [
    ["Items subtotal", itemsSubtotal],
    ["Delivery fee", booking.deliveryFee],
    ["Setup fee", booking.setupFee],
    ["Discount", -totalDiscount],
    ["Total", booking.totalAmount],
    ["Paid", paid],
    ["Balance due", booking.balanceDue],
  ];

  totals.forEach(([label, rawValue], index) => {
    const value = Number(rawValue);
    const rowY = y - index * 22;
    if (label === "Total" || label === "Balance due") {
      content += line(totalsX, rowY + 13, pageWidth - margin, rowY + 13, rule, 0.7);
    }
    content += text(totalsX, rowY, label, label === "Balance due" ? 10 : 9, "F2", label === "Balance due" ? brandColor : muted);
    content += text(466, rowY, value < 0 ? `-${money(Math.abs(value), settings)}` : money(value, settings), label === "Balance due" ? 10 : 9, "F2", ink);
  });

  const depositY = y - totals.length * 22 - 16;
  content += rect(margin, depositY - 44, 250, 62, soft);
  content += text(margin + 14, depositY, "Refundable deposit", 9, "F2", brandColor);
  content += text(margin + 14, depositY - 18, `${money(booking.depositAmount, settings)} required`, 10, "F2", ink);
  content += text(margin + 14, depositY - 34, `${money(booking.depositPaid, settings)} paid / ${booking.depositStatus.replace(/_/g, " ")}`, 8, "F1", muted);

  if (booking.notes) {
    content += text(margin, depositY - 78, "Notes", 9, "F2", ink);
    wrap(booking.notes, 95).slice(0, 3).forEach((lineText, index) => {
      content += text(margin, depositY - 96 - index * 14, lineText, 8, "F1", muted);
    });
  }

  pages.push(addFooter(content, settings, invoiceNumber, pages.length + 1, data.branding));
  return pages;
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
