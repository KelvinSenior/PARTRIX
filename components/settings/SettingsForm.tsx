"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ImageIcon, Loader2, Trash2, Upload } from "lucide-react";
import {
  appAlertError,
  appAlertInfo,
  appBtnDanger,
  appBtnPrimary,
  appBtnSecondary,
  appCard,
  appHint,
  appInput,
  appLabel,
  appSectionTitle,
  appSubtitle,
  appTextarea,
} from "@/lib/appStyles";
import { currencyOptions, dateFormatOptions, defaultCurrencyConfig, formatAmount, formatDate, getLogoSrc, timeZoneOptions } from "@/lib/branding";
import { settingsSchema } from "@/lib/settingsValidation";
import type { SettingsDTO } from "@/types/settings";
import type { PaymentMethod } from "@/types/finance";
import Switch from "@/components/ui/Switch";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { toastError, toastSuccess } from "@/components/ui/Toast";
import { selectAllOnFocus } from "@/components/ui/NumberInput";

const paymentMethods: Array<{ value: PaymentMethod; label: string }> = [
  { value: "CASH", label: "Cash" },
  { value: "MOBILE_WALLET", label: "Mobile wallet" },
  { value: "BANK_TRANSFER", label: "Bank transfer" },
  { value: "CREDIT_CARD", label: "Card" },
  { value: "CHECK", label: "Cheque" },
];

const decimalSeparators = [
  { value: ".", label: "Period  ( 1.50 )" },
  { value: ",", label: "Comma  ( 1,50 )" },
];

const thousandsSeparators = [
  { value: ",", label: "Comma  ( 1,000 )" },
  { value: ".", label: "Period  ( 1.000 )" },
  { value: " ", label: "Space  ( 1 000 )" },
  { value: "'", label: "Apostrophe  ( 1'000 )" },
];

type FieldErrors = Record<string, string>;

/** Keeps a select usable when the stored value is not one of the preset options. */
function withCurrent<T extends { value: string }>(options: T[], current: string, make: (value: string) => T) {
  return options.some((option) => option.value === current) ? options : [make(current), ...options];
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function validate(settings: SettingsDTO): FieldErrors {
  const result = settingsSchema.safeParse(settings);
  if (result.success) return {};
  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".");
    // Empty number inputs arrive as NaN; say so plainly instead of zod's type message.
    if (!errors[key]) errors[key] = issue.code === "invalid_type" ? "Enter a value." : issue.message;
  }
  return errors;
}

function NotActiveBadge() {
  return (
    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-white/10 dark:text-slate-300">
      Not active yet
    </span>
  );
}

function Section({ id, title, description, children }: { id: string; title: string; description: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className={`${appCard} scroll-mt-24`}>
      <h2 id={`${id}-heading`} className={appSectionTitle}>{title}</h2>
      <p className={`${appSubtitle} mt-1`}>{description}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  badge,
  className = "",
  children,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  badge?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className={`${appLabel} mb-1.5 flex flex-wrap items-center gap-2`}>
        {label}
        {badge}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-300">{error}</p>
      ) : hint ? (
        <p className={appHint}>{hint}</p>
      ) : null}
    </div>
  );
}

export default function SettingsForm({ initialSettings }: { initialSettings: SettingsDTO }) {
  const router = useRouter();
  const confirmDialog = useConfirm();
  const [settings, setSettings] = useState<SettingsDTO>(() => clone(initialSettings));
  const [saved, setSaved] = useState<SettingsDTO>(() => clone(initialSettings));
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [logoBusy, setLogoBusy] = useState<"upload" | "remove" | null>(null);
  const [currencyQuery, setCurrencyQuery] = useState("");
  const [allTimeZones, setAllTimeZones] = useState<string[] | null>(null);

  const dirty = useMemo(() => JSON.stringify(settings) !== JSON.stringify(saved), [settings, saved]);

  // Warn before leaving the page with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // The full IANA list differs between runtimes, so load it after hydration.
  useEffect(() => {
    try {
      const zones = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.("timeZone");
      if (zones?.length) setAllTimeZones(zones);
    } catch {
      /* keep the short list */
    }
  }, []);

  function setField(path: string, value: unknown) {
    setSettings((current) => {
      const next = clone(current) as unknown as Record<string, unknown>;
      const parts = path.split(".");
      let target = next;
      for (let index = 0; index < parts.length - 1; index += 1) {
        target = target[parts[index]] as Record<string, unknown>;
      }
      target[parts[parts.length - 1]] = value;
      return next as unknown as SettingsDTO;
    });
    if (errors[path]) {
      setErrors((current) => {
        const next = { ...current };
        delete next[path];
        return next;
      });
    }
  }

  const fieldProps = (path: string) => ({
    id: path,
    "aria-invalid": errors[path] ? true : undefined,
    "aria-describedby": errors[path] ? `${path}-error` : undefined,
  });

  const inputClass = (path: string) =>
    `${appInput} ${errors[path] ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-400/60" : ""}`;

  /* Logo: saved immediately by its own endpoint, so it never makes the form dirty. */
  function applyLogo(logoImageId: string | undefined) {
    const patch = (value: SettingsDTO): SettingsDTO => ({
      ...value,
      business: { ...value.business, logoImageId, logoData: "", logoUrl: "" },
    });
    setSettings(patch);
    setSaved(patch);
    router.refresh();
  }

  async function uploadLogo(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setLogoBusy("upload");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/settings/logo", { method: "POST", body: formData });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.message || "The logo could not be uploaded.");
      applyLogo(body.logoImageId);
      toastSuccess("Logo updated.");
    } catch (error) {
      toastError(error instanceof Error ? error.message : "The logo could not be uploaded.");
    } finally {
      setLogoBusy(null);
    }
  }

  async function removeLogo() {
    const ok = await confirmDialog({
      title: "Remove the logo?",
      description: "Invoices, reports and the sidebar will show your business name instead.",
      confirmLabel: "Remove logo",
      tone: "danger",
    });
    if (!ok) return;
    setLogoBusy("remove");
    try {
      const response = await fetch("/api/settings/logo", { method: "DELETE" });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.message || "The logo could not be removed.");
      applyLogo(undefined);
      toastSuccess("Logo removed.");
    } catch (error) {
      toastError(error instanceof Error ? error.message : "The logo could not be removed.");
    } finally {
      setLogoBusy(null);
    }
  }

  async function save(event?: React.FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setFormError(null);

    const clientErrors = validate(settings);
    setErrors(clientErrors);
    const firstError = Object.keys(clientErrors)[0];
    if (firstError) {
      const element = document.getElementById(firstError);
      element?.scrollIntoView({ behavior: "smooth", block: "center" });
      element?.focus({ preventScroll: true });
      toastError("Some fields need attention.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        const fieldMessage = body?.details?.fields
          ? Object.values(body.details.fields as Record<string, string[]>).flat().filter(Boolean).join(" ")
          : null;
        throw new Error(fieldMessage || body?.message || "Settings could not be saved.");
      }
      const next = body?.settings ? (body.settings as SettingsDTO) : settings;
      setSettings(clone(next));
      setSaved(clone(next));
      toastSuccess("Settings saved.");
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Settings could not be saved.";
      setFormError(message);
      toastError(message);
    } finally {
      setSaving(false);
    }
  }

  async function discard() {
    const ok = await confirmDialog({
      title: "Discard your changes?",
      description: "Every field goes back to its last saved value.",
      confirmLabel: "Discard changes",
      tone: "danger",
    });
    if (!ok) return;
    setSettings(clone(saved));
    setErrors({});
    setFormError(null);
  }

  const business = settings.business;
  const currency = settings.localization.currency;
  const logoSrc = getLogoSrc(business);

  const currencyChoices = useMemo(() => {
    const needle = currencyQuery.trim().toLowerCase();
    const matches = needle
      ? currencyOptions.filter((option) => `${option.name} ${option.isoCode} ${option.symbol}`.toLowerCase().includes(needle))
      : currencyOptions;
    // Always keep the selected currency in the list so the select never shows the wrong value.
    if (matches.some((option) => option.isoCode === currency.isoCode)) return matches;
    return [{ name: currency.name, isoCode: currency.isoCode, symbol: currency.symbol, locale: currency.locale, example: "" }, ...matches];
  }, [currency.isoCode, currency.locale, currency.name, currency.symbol, currencyQuery]);

  const timeZoneChoices = useMemo(() => {
    const base = allTimeZones
      ? allTimeZones.map((zone) => ({ value: zone, label: zone.replaceAll("_", " ") }))
      : timeZoneOptions;
    return withCurrent(base, settings.localization.timeZone, (value) => ({ value, label: value.replaceAll("_", " ") }));
  }, [allTimeZones, settings.localization.timeZone]);

  const decimalChoices = withCurrent(decimalSeparators, currency.decimalSeparator, (value) => ({ value, label: `Custom ( ${value} )` }));
  const thousandsChoices = withCurrent(thousandsSeparators, currency.thousandsSeparator, (value) => ({ value, label: `Custom ( ${value} )` }));
  const decimalPlaceChoices = Array.from(new Set([0, 1, 2, 3, currency.decimalPlaces])).sort((a, b) => a - b);

  return (
    <form onSubmit={save} noValidate className="space-y-6">
      <Section id="business" title="Business profile" description="Shown on invoices, reports and in the app's sidebar.">
        <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
          <div>
            <p className={`${appLabel} mb-1.5`}>Logo</p>
            <div className="flex h-36 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 dark:border-white/15 dark:bg-white/[0.03]">
              {logoSrc ? (
                <span className="relative block h-full w-full">
                  <Image src={logoSrc} alt="Business logo" fill unoptimized sizes="220px" className="object-contain p-3" />
                </span>
              ) : (
                <div className="text-center text-sm text-slate-500 dark:text-slate-400">
                  <ImageIcon className="mx-auto mb-1.5 h-7 w-7" aria-hidden />
                  No logo yet
                </div>
              )}
            </div>
            <div className="mt-3 flex gap-2">
              <label className={`${appBtnSecondary} flex-1 cursor-pointer ${logoBusy ? "pointer-events-none opacity-50" : ""}`}>
                {logoBusy === "upload" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Upload className="h-4 w-4" aria-hidden />}
                {logoBusy === "upload" ? "Uploading…" : logoSrc ? "Replace" : "Upload"}
                <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only" onChange={uploadLogo} disabled={logoBusy !== null} />
              </label>
              {logoSrc ? (
                <button type="button" onClick={() => void removeLogo()} disabled={logoBusy !== null} className={`${appBtnDanger} px-3`} aria-label="Remove logo">
                  {logoBusy === "remove" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Trash2 className="h-4 w-4" aria-hidden />}
                </button>
              ) : null}
            </div>
            <p className={appHint}>PNG, JPG, WEBP or SVG, up to 10 MB. Saved straight away.</p>
          </div>

          <div className="grid content-start gap-4 sm:grid-cols-2">
            <Field id="business.name" label="Business name" error={errors["business.name"]} className="sm:col-span-2">
              <input {...fieldProps("business.name")} value={business.name} onChange={(e) => setField("business.name", e.target.value)} className={inputClass("business.name")} autoComplete="organization" />
            </Field>
            <Field id="business.businessEmail" label="Business email" error={errors["business.businessEmail"]}>
              <input {...fieldProps("business.businessEmail")} type="email" value={business.businessEmail ?? ""} onChange={(e) => setField("business.businessEmail", e.target.value)} className={inputClass("business.businessEmail")} placeholder="hello@yourbusiness.com" />
            </Field>
            <Field id="business.businessPhone" label="Phone" error={errors["business.businessPhone"]}>
              <input {...fieldProps("business.businessPhone")} type="tel" value={business.businessPhone ?? ""} onChange={(e) => setField("business.businessPhone", e.target.value)} className={inputClass("business.businessPhone")} />
            </Field>
            <Field id="business.website" label="Website" error={errors["business.website"]} hint="We add https:// if you leave it out.">
              <input
                {...fieldProps("business.website")}
                type="url"
                inputMode="url"
                value={business.website ?? ""}
                onChange={(e) => setField("business.website", e.target.value)}
                onBlur={(e) => {
                  const value = e.target.value.trim();
                  if (value && !/^https?:\/\//i.test(value)) setField("business.website", `https://${value}`);
                }}
                className={inputClass("business.website")}
                placeholder="yourbusiness.com"
              />
            </Field>
            <Field id="business.taxId" label="Tax / VAT ID" error={errors["business.taxId"]} hint="Printed on invoices when set.">
              <input {...fieldProps("business.taxId")} value={business.taxId ?? ""} onChange={(e) => setField("business.taxId", e.target.value)} className={inputClass("business.taxId")} />
            </Field>
            <Field id="business.address" label="Street address" error={errors["business.address"]} className="sm:col-span-2">
              <input {...fieldProps("business.address")} value={business.address ?? ""} onChange={(e) => setField("business.address", e.target.value)} className={inputClass("business.address")} autoComplete="street-address" />
            </Field>
            <Field id="business.city" label="City" error={errors["business.city"]}>
              <input {...fieldProps("business.city")} value={business.city ?? ""} onChange={(e) => setField("business.city", e.target.value)} className={inputClass("business.city")} />
            </Field>
            <Field id="business.stateProvince" label="Region / state" error={errors["business.stateProvince"]}>
              <input {...fieldProps("business.stateProvince")} value={business.stateProvince ?? ""} onChange={(e) => setField("business.stateProvince", e.target.value)} className={inputClass("business.stateProvince")} />
            </Field>
            <Field id="business.postalCode" label="Postal code" error={errors["business.postalCode"]}>
              <input {...fieldProps("business.postalCode")} value={business.postalCode ?? ""} onChange={(e) => setField("business.postalCode", e.target.value)} className={inputClass("business.postalCode")} />
            </Field>
            <Field id="business.country" label="Country" error={errors["business.country"]}>
              <input {...fieldProps("business.country")} value={business.country ?? ""} onChange={(e) => setField("business.country", e.target.value)} className={inputClass("business.country")} autoComplete="country-name" />
            </Field>
          </div>
        </div>
      </Section>

      <Section id="regional" title="Currency & region" description="How amounts and dates are shown everywhere in the app and on invoices.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field id="localization.currency.isoCode" label="Currency" className="sm:col-span-2 lg:col-span-1">
            <input
              type="search"
              value={currencyQuery}
              onChange={(e) => setCurrencyQuery(e.target.value)}
              placeholder="Search currencies"
              aria-label="Search currencies"
              className={`${appInput} mb-2`}
            />
            <select
              id="localization.currency.isoCode"
              value={currency.isoCode}
              onChange={(e) => {
                const selected = currencyOptions.find((option) => option.isoCode === e.target.value) ?? defaultCurrencyConfig;
                setField("localization.currency", { ...currency, isoCode: selected.isoCode, name: selected.name, symbol: selected.symbol, locale: selected.locale });
              }}
              className={appInput}
            >
              {currencyChoices.map((option) => (
                <option key={option.isoCode} value={option.isoCode}>{option.name} ({option.symbol})</option>
              ))}
            </select>
          </Field>
          <Field id="localization.currency.symbolPosition" label="Symbol position">
            <select {...fieldProps("localization.currency.symbolPosition")} value={currency.symbolPosition} onChange={(e) => setField("localization.currency.symbolPosition", e.target.value)} className={appInput}>
              <option value="before">Before the amount ({currency.symbol}100)</option>
              <option value="after">After the amount (100 {currency.symbol})</option>
            </select>
          </Field>
          <Field id="localization.currency.decimalPlaces" label="Decimal places" error={errors["localization.currency.decimalPlaces"]}>
            <select {...fieldProps("localization.currency.decimalPlaces")} value={currency.decimalPlaces} onChange={(e) => setField("localization.currency.decimalPlaces", Number(e.target.value))} className={appInput}>
              {decimalPlaceChoices.map((value) => <option key={value} value={value}>{value === 0 ? "None" : value}</option>)}
            </select>
          </Field>
          <Field id="localization.currency.decimalSeparator" label="Decimal separator" error={errors["localization.currency.decimalSeparator"]}>
            <select {...fieldProps("localization.currency.decimalSeparator")} value={currency.decimalSeparator} onChange={(e) => setField("localization.currency.decimalSeparator", e.target.value)} className={inputClass("localization.currency.decimalSeparator")}>
              {decimalChoices.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </Field>
          <Field id="localization.currency.thousandsSeparator" label="Thousands separator" error={errors["localization.currency.thousandsSeparator"]}>
            <select {...fieldProps("localization.currency.thousandsSeparator")} value={currency.thousandsSeparator} onChange={(e) => setField("localization.currency.thousandsSeparator", e.target.value)} className={inputClass("localization.currency.thousandsSeparator")}>
              {thousandsChoices.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </Field>
          <Field id="localization.timeZone" label="Time zone" error={errors["localization.timeZone"]} hint="Used for “today”, overdue checks and timestamps.">
            <select {...fieldProps("localization.timeZone")} value={settings.localization.timeZone} onChange={(e) => setField("localization.timeZone", e.target.value)} className={appInput}>
              {timeZoneChoices.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </Field>
          <Field id="localization.dateFormat" label="Date format">
            <select {...fieldProps("localization.dateFormat")} value={settings.localization.dateFormat} onChange={(e) => setField("localization.dateFormat", e.target.value)} className={appInput}>
              {dateFormatOptions.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </Field>
          <Field id="localization.currency.locale" label="Locale code" error={errors["localization.currency.locale"]} hint="Language and region code, for example en-GH.">
            <input {...fieldProps("localization.currency.locale")} value={currency.locale} onChange={(e) => setField("localization.currency.locale", e.target.value)} className={inputClass("localization.currency.locale")} />
          </Field>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl bg-slate-50 px-4 py-3 text-sm dark:bg-white/[0.04]">
          <span className="font-medium text-slate-700 dark:text-slate-200">Preview</span>
          <span className="tabular-nums text-slate-900 dark:text-white">{formatAmount(1234567.5, settings)}</span>
          <span className="text-slate-900 dark:text-white">{formatDate(new Date(), settings)}</span>
        </div>
      </Section>

      <Section id="rentals" title="Rentals & deposits" description="Defaults used when you create a booking.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="rental.defaultRentalTermDays" label="Default rental length (days)" error={errors["rental.defaultRentalTermDays"]} hint="Pre-fills the return date on new bookings.">
            <input {...fieldProps("rental.defaultRentalTermDays")} type="number" onFocus={selectAllOnFocus} min={1} step={1} inputMode="numeric" value={Number.isFinite(settings.rental.defaultRentalTermDays) ? settings.rental.defaultRentalTermDays : ""} onChange={(e) => setField("rental.defaultRentalTermDays", e.target.valueAsNumber)} className={inputClass("rental.defaultRentalTermDays")} />
          </Field>
          <Field id="deposit.requiredDepositPercent" label="Refundable deposit (%)" error={errors["deposit.requiredDepositPercent"]} hint="Suggested deposit as a share of the booking total.">
            <input {...fieldProps("deposit.requiredDepositPercent")} type="number" onFocus={selectAllOnFocus} min={0} max={100} step="any" inputMode="decimal" value={Number.isFinite(settings.deposit.requiredDepositPercent) ? settings.deposit.requiredDepositPercent : ""} onChange={(e) => setField("deposit.requiredDepositPercent", e.target.valueAsNumber)} className={inputClass("deposit.requiredDepositPercent")} />
          </Field>
          <Field id="deposit.holdPeriodDays" label="Deposit hold period (days)" error={errors["deposit.holdPeriodDays"]} badge={<NotActiveBadge />} hint="Kept for your records; not applied automatically.">
            <input {...fieldProps("deposit.holdPeriodDays")} type="number" onFocus={selectAllOnFocus} min={0} step={1} inputMode="numeric" value={Number.isFinite(settings.deposit.holdPeriodDays) ? settings.deposit.holdPeriodDays : ""} onChange={(e) => setField("deposit.holdPeriodDays", e.target.valueAsNumber)} className={inputClass("deposit.holdPeriodDays")} />
          </Field>
          <Field id="deposit.refundPolicy" label="Deposit refund policy" badge={<NotActiveBadge />} hint="Kept for your records; not applied automatically.">
            <select {...fieldProps("deposit.refundPolicy")} value={settings.deposit.refundPolicy} onChange={(e) => setField("deposit.refundPolicy", e.target.value)} className={appInput}>
              <option value="STANDARD">Standard</option>
              <option value="FAST">Fast</option>
              <option value="DELAYED">Delayed</option>
            </select>
          </Field>
        </div>
        <div className="mt-2 divide-y divide-slate-100 dark:divide-white/5">
          <Switch
            id="rental.allowPartialReturns"
            checked={settings.rental.allowPartialReturns}
            onChange={(value) => setField("rental.allowPartialReturns", value)}
            label="Allow partial returns"
            description="Let staff check items back in a few at a time instead of all at once."
          />
        </div>
      </Section>

      <Section id="payments" title="Payments & invoices" description="Which payment methods you take and how invoices look.">
        <fieldset>
          <legend className={`${appLabel} mb-2`}>Accepted payment methods</legend>
          <div id="payment.acceptedMethods" tabIndex={-1} className="flex flex-wrap gap-2 outline-none">
            {paymentMethods.map((method) => {
              const checked = settings.payment.acceptedMethods.includes(method.value);
              return (
                <label
                  key={method.value}
                  className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors ${
                    checked
                      ? "border-cyan-600 bg-cyan-50 text-cyan-900 dark:border-cyan-400 dark:bg-cyan-500/10 dark:text-cyan-100"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setField(
                        "payment.acceptedMethods",
                        checked
                          ? settings.payment.acceptedMethods.filter((item) => item !== method.value)
                          : [...settings.payment.acceptedMethods, method.value],
                      )
                    }
                    className="h-4 w-4 rounded border-slate-300 text-cyan-600 accent-cyan-600"
                  />
                  {method.label}
                </label>
              );
            })}
          </div>
          {errors["payment.acceptedMethods"] ? (
            <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-300">{errors["payment.acceptedMethods"]}</p>
          ) : null}
        </fieldset>

        <div className="mt-2 divide-y divide-slate-100 dark:divide-white/5">
          <Switch
            id="payment.requireTransactionReference"
            checked={settings.payment.requireTransactionReference}
            onChange={(value) => setField("payment.requireTransactionReference", value)}
            label="Require a transaction reference"
            description="Every payment needs a reference number (receipt, transfer or mobile money ID)."
          />
          <Switch
            id="invoice.emailInvoices"
            checked={settings.invoice.emailInvoices}
            onChange={(value) => setField("invoice.emailInvoices", value)}
            label="Email invoices automatically"
            badge={<NotActiveBadge />}
            description="Invoices can be emailed from a booking's page."
          />
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field id="invoice.invoicePrefix" label="Invoice number prefix" error={errors["invoice.invoicePrefix"]} hint="For example INV, so invoices read INV-1042.">
            <input {...fieldProps("invoice.invoicePrefix")} value={settings.invoice.invoicePrefix} onChange={(e) => setField("invoice.invoicePrefix", e.target.value)} className={inputClass("invoice.invoicePrefix")} />
          </Field>
          <Field id="appearance.brandColor" label="Brand colour" error={errors["appearance.brandColor"]} hint="Accent colour on invoices and reports.">
            <div className="flex gap-2">
              <input
                type="color"
                value={/^#[0-9a-f]{6}$/i.test(settings.appearance.brandColor) ? settings.appearance.brandColor : "#0891b2"}
                onChange={(e) => setField("appearance.brandColor", e.target.value)}
                className="h-11 w-14 shrink-0 cursor-pointer rounded-xl border border-slate-300 bg-white p-1 dark:border-white/15 dark:bg-slate-950/60"
                aria-label="Pick brand colour"
              />
              <input {...fieldProps("appearance.brandColor")} value={settings.appearance.brandColor} onChange={(e) => setField("appearance.brandColor", e.target.value)} className={`${inputClass("appearance.brandColor")} font-mono uppercase`} maxLength={7} />
            </div>
          </Field>
          <Field id="invoice.invoiceFooter" label="Invoice footer" error={errors["invoice.invoiceFooter"]} hint="Payment instructions, terms or a thank-you note." className="sm:col-span-2">
            <textarea {...fieldProps("invoice.invoiceFooter")} rows={3} value={settings.invoice.invoiceFooter ?? ""} onChange={(e) => setField("invoice.invoiceFooter", e.target.value)} className={`${appTextarea} resize-y`} />
          </Field>
        </div>
      </Section>

      <Section id="notifications" title="Notifications & appearance" description="Preferences saved for upcoming automatic reminders.">
        <p className={appAlertInfo}>
          These preferences are saved, but automatic reminders, alerts and receipts aren&apos;t switched on yet. In-app notifications work as usual.
        </p>
        <div className="mt-2 divide-y divide-slate-100 dark:divide-white/5">
          <Switch id="notifications.bookingReminders" checked={settings.notifications.bookingReminders} onChange={(value) => setField("notifications.bookingReminders", value)} label="Booking reminders" badge={<NotActiveBadge />} description="Remind customers before their event." />
          <Switch id="notifications.lowInventoryAlerts" checked={settings.notifications.lowInventoryAlerts} onChange={(value) => setField("notifications.lowInventoryAlerts", value)} label="Low stock alerts" badge={<NotActiveBadge />} description="Email the team when an item runs low." />
          <Switch id="notifications.paymentReceipts" checked={settings.notifications.paymentReceipts} onChange={(value) => setField("notifications.paymentReceipts", value)} label="Payment receipts" badge={<NotActiveBadge />} description="Email customers a receipt when they pay." />
        </div>
        <div className="mt-4 max-w-xs">
          <Field id="appearance.theme" label="Theme" badge={<NotActiveBadge />} hint="The app follows your device's light or dark setting.">
            <select {...fieldProps("appearance.theme")} value={settings.appearance.theme} onChange={(e) => setField("appearance.theme", e.target.value)} className={appInput}>
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </Field>
        </div>
      </Section>

      {formError ? <p role="alert" className={appAlertError}>{formError}</p> : null}

      {/* One save bar for the whole workspace form; floats above the mobile nav while there are changes. */}
      {dirty ? (
        <div className="sticky bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-30 animate-rise lg:bottom-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 px-4 py-3 shadow-[0_8px_30px_rgba(15,23,42,0.14)] backdrop-blur dark:border-white/10 dark:bg-slate-900/95">
            <p role="status" className="text-sm font-medium text-slate-700 dark:text-slate-200">You have unsaved changes</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => void discard()} disabled={saving} className={appBtnSecondary}>
                Discard
              </button>
              <button type="submit" disabled={saving} className={appBtnPrimary}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
                {saving ? "Saving…" : "Save changes"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </form>
  );
}
