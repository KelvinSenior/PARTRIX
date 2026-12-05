import type { SettingsDTO } from "@/types/settings";

export type CurrencyOption = {
  name: string;
  isoCode: string;
  symbol: string;
  locale: string;
  example: string;
};

export const currencyOptions: CurrencyOption[] = [
  { name: "US Dollar", isoCode: "USD", symbol: "$", locale: "en-US", example: "$1,234.56" },
  { name: "Euro", isoCode: "EUR", symbol: "€", locale: "de-DE", example: "€1.234,56" },
  { name: "British Pound", isoCode: "GBP", symbol: "£", locale: "en-GB", example: "£1,234.56" },
  { name: "Ghanaian Cedi", isoCode: "GHS", symbol: "GH₵", locale: "en-GH", example: "GH₵1,234.56" },
  { name: "Nigerian Naira", isoCode: "NGN", symbol: "₦", locale: "en-NG", example: "₦1,234.56" },
  { name: "South African Rand", isoCode: "ZAR", symbol: "R", locale: "en-ZA", example: "R1,234.56" },
  { name: "Kenyan Shilling", isoCode: "KES", symbol: "KSh", locale: "en-KE", example: "KSh1,234.56" },
  { name: "Indian Rupee", isoCode: "INR", symbol: "₹", locale: "en-IN", example: "₹1,234.56" },
  { name: "Canadian Dollar", isoCode: "CAD", symbol: "C$", locale: "en-CA", example: "C$1,234.56" },
  { name: "Australian Dollar", isoCode: "AUD", symbol: "A$", locale: "en-AU", example: "A$1,234.56" },
  { name: "Swiss Franc", isoCode: "CHF", symbol: "CHF", locale: "de-CH", example: "CHF1'234.56" },
  { name: "Japanese Yen", isoCode: "JPY", symbol: "¥", locale: "ja-JP", example: "¥1,234" },
  { name: "Singapore Dollar", isoCode: "SGD", symbol: "S$", locale: "en-SG", example: "S$1,234.56" },
  { name: "United Arab Emirates Dirham", isoCode: "AED", symbol: "د.إ", locale: "ar-AE", example: "د.إ1,234.56" },
  { name: "Saudi Riyal", isoCode: "SAR", symbol: "ر.س", locale: "ar-SA", example: "ر.س1,234.56" },
];

export const defaultCurrencyConfig = {
  name: "US Dollar",
  isoCode: "USD",
  symbol: "$",
  symbolPosition: "before" as const,
  decimalPlaces: 2,
  decimalSeparator: ".",
  thousandsSeparator: ",",
  locale: "en-US",
};

export const defaultDateFormat = "DD/MM/YYYY";
export const defaultTimeZone = "UTC";
export const dateFormatOptions = ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"] as const;
export const timeZoneOptions = [
  { value: "UTC", label: "(UTC+00:00) UTC" },
  { value: "Africa/Accra", label: "(UTC+00:00) Accra" },
  { value: "Europe/London", label: "(UTC+00:00) London" },
  { value: "Europe/Paris", label: "(UTC+01:00) Paris" },
  { value: "America/New_York", label: "(UTC-05:00) New York" },
  { value: "America/Los_Angeles", label: "(UTC-08:00) Los Angeles" },
];

function safeNumber(value: unknown) {
  const numeric = typeof value === "number" ? value : Number(value ?? 0);
  return Number.isFinite(numeric) ? numeric : 0;
}

export function formatAmount(value: number, settings?: Partial<SettingsDTO> | null) {
  const currency = settings?.localization?.currency ?? defaultCurrencyConfig;
  const amount = safeNumber(value);
  const sign = amount < 0 ? "-" : "";
  const absolute = Math.abs(amount);
  const fixedValue = absolute.toFixed(currency.decimalPlaces ?? 2);
  const [wholePart, fractionalPart] = fixedValue.split(".");
  const groupedWhole = wholePart.replace(/\B(?=(\d{3})+(?!\d))/g, currency.thousandsSeparator ?? ",");
  const decimalText = currency.decimalPlaces && currency.decimalPlaces > 0
    ? `${currency.decimalSeparator ?? "."}${fractionalPart ?? ""}`
    : "";
  const numberText = `${groupedWhole}${decimalText}`;
  const symbol = currency.symbol ?? currency.isoCode ?? "$";
  return currency.symbolPosition === "after"
    ? `${sign}${numberText}${symbol}`
    : `${sign}${symbol}${numberText}`;
}

function datePartsFor(value: string | Date, timeZone: string) {
  // Plain calendar dates ("2026-12-10") are shown exactly as written.
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return { year: value.slice(0, 4), month: value.slice(5, 7), day: value.slice(8, 10) };
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  // Booking dates are stored as calendar dates at UTC midnight; read them in UTC so
  // they never shift a day. Real timestamps are shown in the workspace time zone.
  const isCalendarDate = date.getUTCHours() === 0 && date.getUTCMinutes() === 0 && date.getUTCSeconds() === 0 && date.getUTCMilliseconds() === 0;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: isCalendarDate ? "UTC" : timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const lookup = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return { year: lookup.year, month: lookup.month, day: lookup.day };
}

export function formatDate(value: string | Date | null | undefined, settings?: Partial<SettingsDTO> | null) {
  if (!value) return "";
  let parts: { year: string; month: string; day: string } | null;
  try {
    parts = datePartsFor(value, settings?.localization?.timeZone || defaultTimeZone);
  } catch {
    // Unknown time zone in settings: fall back to UTC rather than failing to render.
    parts = datePartsFor(value, "UTC");
  }
  if (!parts) return "";
  const { year, month, day } = parts;
  const format = settings?.localization?.dateFormat ?? defaultDateFormat;
  switch (format) {
    case "MM/DD/YYYY":
      return `${month}/${day}/${year}`;
    case "YYYY-MM-DD":
      return `${year}-${month}-${day}`;
    default:
      return `${day}/${month}/${year}`;
  }
}

/** Browser-usable logo source: the stored image when present, else a legacy URL/data URL. */
export function getLogoSrc(business?: Partial<SettingsDTO["business"]> | null) {
  if (!business) return "";
  if (business.logoImageId) return `/api/images/${business.logoImageId}`;
  return business.logoData || business.logoUrl || "";
}

export function getBusinessIdentity(settings?: Partial<SettingsDTO> | null) {
  const business = (settings?.business ?? {}) as Partial<SettingsDTO["business"]>;
  const addressLines = [business.address, business.city, business.stateProvince, business.postalCode, business.country]
    .filter(Boolean)
    .join(", ");

  return {
    name: business.name || "Your business",
    logo: getLogoSrc(business),
    addressLines,
    phone: business.phone || business.businessPhone || "",
    email: business.businessEmail || business.contactEmail || "",
    website: business.website || "",
    taxId: business.taxId || "",
  };
}

/** Date in the workspace format plus a 24h time in the workspace time zone, e.g. "12/12/2026, 14:30". */
export function formatDateTime(value: string | Date | null | undefined, settings?: Partial<SettingsDTO> | null) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const timeZone = settings?.localization?.timeZone || defaultTimeZone;
  let time: string;
  try {
    time = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
  } catch {
    time = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
  }
  // A timestamp (not a calendar date), so format the day in the workspace zone too.
  const day = formatDate(new Date(date.getTime() + (date.getUTCHours() === 0 && date.getUTCMinutes() === 0 ? 1 : 0)), settings);
  return `${day}, ${time}`;
}
