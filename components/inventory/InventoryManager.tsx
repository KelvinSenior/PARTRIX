"use client";

import React, { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { formatAmount } from "@/lib/branding";
import PageHeader from "@/components/layout/PageHeader";
import StatusBadge from "@/components/ui/StatusBadge";
import EmptyState from "@/components/ui/EmptyState";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { hasPermission } from "@/lib/rolePolicy";
import { appAlertError, appBtnDanger, appBtnPrimary, appBtnSecondary, appInput, appTextarea } from "@/lib/appStyles";
import { INVENTORY_ADD_EVENT } from "@/lib/appEvents";
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ChevronDown,
  Filter,
  ImageIcon,
  Loader2,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { SessionUser } from "@/types/auth";
import type { SettingsDTO } from "@/types/settings";
import type {
  InventoryAvailabilityFilter,
  InventoryItemDTO,
  InventoryListResponse,
  InventoryStatus,
} from "@/types/inventory";
import { selectAllOnFocus } from "@/components/ui/NumberInput";

type FormState = {
  sku: string;
  name: string;
  description: string;
  category: string;
  rentalPrice: string;
  costPrice: string;
  damageFee: string;
  imageUrl: string;
  totalQuantity: string;
  rentedQuantity: string;
  damagedQuantity: string;
  minimumThreshold: string;
  status: InventoryStatus;
};

type Filters = {
  search: string;
  category: string;
  status: "all" | InventoryStatus;
  availability: InventoryAvailabilityFilter;
  sort: "newest" | "name" | "available" | "category";
  eventDate: string;
  deliveryDate: string;
  returnDate: string;
};

const emptyForm: FormState = {
  sku: "",
  name: "",
  description: "",
  category: "",
  rentalPrice: "0",
  costPrice: "0",
  damageFee: "0",
  imageUrl: "",
  totalQuantity: "0",
  rentedQuantity: "0",
  damagedQuantity: "0",
  minimumThreshold: "0",
  status: "AVAILABLE",
};

const availabilityOptions: Array<{
  value: InventoryAvailabilityFilter;
  label: string;
}> = [
  { value: "all", label: "All" },
  { value: "available", label: "Available" },
  { value: "rented", label: "Rented" },
  { value: "damaged", label: "Damaged" },
  { value: "low_stock", label: "Low stock" },
  { value: "out_of_stock", label: "Out" },
];

const statusOptions: Array<{ value: "all" | InventoryStatus; label: string }> =
  [
    { value: "all", label: "Any status" },
    { value: "AVAILABLE", label: "Available" },
    { value: "MAINTENANCE", label: "Maintenance" },
    { value: "OUT_OF_STOCK", label: "Out of stock" },
    { value: "RETIRED", label: "Retired" },
  ];

const formStatusOptions = statusOptions.filter(
  (option): option is { value: InventoryStatus; label: string } =>
    option.value !== "all",
);

const stockStateLabels = {
  available: "Available",
  low_stock: "Low stock",
  out_of_stock: "Out of stock",
  damaged: "Damaged",
  maintenance: "Maintenance",
  retired: "Retired",
};

const stockStateTones = {
  available: "success",
  low_stock: "warning",
  out_of_stock: "danger",
  damaged: "warning",
  maintenance: "info",
  retired: "neutral",
} as const;

function formatCurrency(value: number, settings?: SettingsDTO | null) {
  return formatAmount(value, settings);
}

function toFormState(item: InventoryItemDTO): FormState {
  return {
    sku: item.sku,
    name: item.name,
    description: item.description ?? "",
    category: item.category ?? "",
    rentalPrice: String(item.rentalPrice),
    costPrice: String(item.costPrice),
    damageFee: String(item.damageFee),
    imageUrl: item.imageUrl ?? "",
    totalQuantity: String(item.totalQuantity),
    rentedQuantity: String(item.rentedQuantity),
    damagedQuantity: String(item.damagedQuantity),
    minimumThreshold: String(item.minimumThreshold),
    status: item.status,
  };
}

async function readError(response: Response, fallback: string) {
  const rawText = await response.text().catch(() => "");
  let payload: unknown = null;

  if (rawText) {
    try {
      payload = JSON.parse(rawText);
    } catch {
      payload = null;
    }
  }

  if (payload && typeof payload === "object" && "details" in payload) {
    const details = (payload as { details?: { fields?: Record<string, unknown> } }).details;
    if (details?.fields && typeof details.fields === "object") {
      const fieldErrors = Object.values(details.fields);
      for (const entry of fieldErrors) {
        if (Array.isArray(entry) && entry[0]) {
          return String(entry[0]);
        }
      }
    }
  }

  if (payload && typeof payload === "object" && "message" in payload) {
    const message = (payload as { message?: unknown }).message;
    return typeof message === "string" ? message : fallback;
  }

  return fallback;
}

function numberValue(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

const emptyInventory: InventoryListResponse = {
    items: [],
    categories: [],
    summary: {
      totalItems: 0,
      totalOwned: 0,
      totalAvailable: 0,
      totalCommitted: 0,
      totalRented: 0,
      totalDamaged: 0,
      lowStockItems: 0,
    },
};

export default function InventoryManager({
  user,
  initialData,
  settings,
}: {
  user: SessionUser;
  /** First page rendered on the server for the default filters; avoids a client fetch on load. */
  initialData?: InventoryListResponse;
  settings?: SettingsDTO | null;
}) {
  const [data, setData] = useState<InventoryListResponse>(initialData ?? emptyInventory);
  const [filters, setFilters] = useState<Filters>({
    search: "",
    category: "all",
    status: "all",
    availability: "all",
    sort: "newest",
    eventDate: "",
    deliveryDate: "",
    returnDate: "",
  });
  const [loading, setLoading] = useState(!initialData);
  const skipNextLoad = useRef(Boolean(initialData));
  const [error, setError] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItemDTO | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const currencySettings = settings ?? null;
  const confirmDialog = useConfirm();
  const canWrite = hasPermission(user.role, "inventory:write");
  const canDelete = hasPermission(user.role, "inventory:delete");

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) {
        params.set(key, value);
      }
    });
    return params.toString();
  }, [filters]);

  const availablePreview = Math.max(
    0,
    numberValue(form.totalQuantity) -
      numberValue(form.rentedQuantity) -
      numberValue(form.damagedQuantity),
  );

  const quantityError =
    numberValue(form.rentedQuantity) + numberValue(form.damagedQuantity) >
    numberValue(form.totalQuantity);

  const loadInventory = useCallback(async () => {
    setLoading(true);
    setError(null);

    const response = await fetch(`/api/inventory?${queryString}`, {
      credentials: "include",
    });

    if (!response.ok) {
      throw new Error(
        await readError(response, "Inventory could not be loaded."),
      );
    }

    const result = (await response.json()) as InventoryListResponse;
    setData(result);
    setLoading(false);
  }, [queryString]);

  const openCreateEditor = useCallback(() => {
    setEditingItem(null);
    setForm(emptyForm);
    setImageFile(null);
    setImagePreview(null);
    setFormError(null);
    setIsEditorOpen(true);
  }, []);

  // Deep link from the mobile "+" menu: /inventory?add=1 opens the editor once.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("add") === "1") {
      url.searchParams.delete("add");
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
      openCreateEditor();
    }
  }, [openCreateEditor]);

  useEffect(() => {
    window.addEventListener(INVENTORY_ADD_EVENT, openCreateEditor);
    return () => {
      window.removeEventListener(INVENTORY_ADD_EVENT, openCreateEditor);
    };
  }, [openCreateEditor]);

  useEffect(() => {
    // The server already rendered the default view; only refetch when filters change.
    if (skipNextLoad.current) {
      skipNextLoad.current = false;
      return;
    }

    let active = true;
    // Debounce so typing in the search box sends one request, not one per keystroke.
    const timer = window.setTimeout(() => {
      loadInventory().catch((caught) => {
        if (active) {
          setError((caught as Error).message);
          setLoading(false);
        }
      });
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [loadInventory]);

  useEffect(() => {
    return () => {
      if (imagePreview?.startsWith("blob:")) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  function openEditEditor(item: InventoryItemDTO) {
    setEditingItem(item);
    setForm(toFormState(item));
    setImageFile(null);
    setImagePreview(item.imageUrl);
    setFormError(null);
    setIsEditorOpen(true);
  }

  function closeEditor() {
    if (saving) {
      return;
    }
    setIsEditorOpen(false);
    setEditingItem(null);
    setFormError(null);
    setImageFile(null);
    setImagePreview(null);
  }

  function updateForm<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function handleImageChange(file: File | null) {
    setImageFile(file);
    if (!file) {
      setImagePreview(form.imageUrl || null);
      return;
    }
    setImagePreview(URL.createObjectURL(file));
  }

  async function uploadImage() {
    if (!imageFile) {
      return form.imageUrl || null;
    }

    const formData = new FormData();
    formData.append("file", imageFile);

    const response = await fetch("/api/inventory/upload", {
      method: "POST",
      body: formData,
      credentials: "include",
    });

    if (!response.ok) {
      throw new Error(await readError(response, "Image upload failed."));
    }

    const result = (await response.json()) as { imageUrl: string };
    return result.imageUrl;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (quantityError) {
      setFormError("Rented and damaged quantities cannot exceed total owned.");
      return;
    }

    setSaving(true);
    setFormError(null);

    try {
      setUploadingImage(Boolean(imageFile));
      const imageUrl = await uploadImage();
      const payload = {
        ...form,
        imageUrl,
        rentalPrice: numberValue(form.rentalPrice),
        costPrice: numberValue(form.costPrice),
        damageFee: numberValue(form.damageFee),
        totalQuantity: numberValue(form.totalQuantity),
        rentedQuantity: numberValue(form.rentedQuantity),
        damagedQuantity: numberValue(form.damagedQuantity),
        minimumThreshold: numberValue(form.minimumThreshold),
      };

      const response = await fetch(
        editingItem ? `/api/inventory/${editingItem.id}` : "/api/inventory",
        {
          method: editingItem ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(payload),
        },
      );

      if (!response.ok) {
        throw new Error(
          await readError(response, "Inventory item could not be saved."),
        );
      }

      setIsEditorOpen(false);
      setEditingItem(null);
      setImageFile(null);
      setImagePreview(null);
      await loadInventory();
    } catch (caught) {
      setFormError((caught as Error).message);
    } finally {
      setUploadingImage(false);
      setSaving(false);
    }
  }

  async function handleDelete(item: InventoryItemDTO) {
    const confirmed = await confirmDialog({
      title: `Delete ${item.name}?`,
      description: "Items with booking or damage history cannot be deleted; mark them as Retired instead.",
      confirmLabel: "Delete item",
      tone: "danger",
    });
    if (!confirmed) {
      return;
    }

    setDeletingId(item.id);
    setError(null);

    try {
      const response = await fetch(`/api/inventory/${item.id}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error(
          await readError(response, "Inventory item could not be deleted."),
        );
      }

      await loadInventory();
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="flex w-full flex-col gap-5">
      <PageHeader
        title="Inventory"
        description="Everything you rent out, with stock levels, availability and pricing. Pick dates under Filters to see availability for a specific rental."
        actions={canWrite ? (
          <button type="button" onClick={openCreateEditor} data-testid="inventory-add-button" className={appBtnPrimary}>
            <Plus className="h-4 w-4" aria-hidden />
            Add item
          </button>
        ) : null}
      />

      <section className={`grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 ${filters.eventDate ? "xl:grid-cols-6" : "xl:grid-cols-5"}`} aria-label="Stock summary">
        {[
          { label: "Items", value: data.summary.totalItems, icon: Package },
          { label: "Units owned", value: data.summary.totalOwned, icon: Boxes },
          { label: filters.eventDate ? "Free for period" : "Free now", value: data.summary.totalAvailable, icon: CheckCircle2 },
          ...(filters.eventDate ? [{ label: "Booked for period", value: data.summary.totalCommitted, icon: Filter }] : []),
          { label: "Out with customers", value: data.summary.totalRented, icon: Filter },
          { label: "Damaged", value: data.summary.totalDamaged, icon: AlertTriangle },
        ].map((metric) => (
          <div key={metric.label} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-slate-900/70">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">{metric.label}</p>
              <metric.icon className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{metric.value.toLocaleString()}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-slate-900/70">
        <div className="flex items-center gap-2 sm:gap-3">
          <label className="relative block min-w-0 flex-1">
            <span className="sr-only">Search by name, SKU, or category</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              type="search"
              value={filters.search}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  search: event.target.value,
                }))
              }
              placeholder="Search by name, SKU or category"
              className={`${appInput} pl-9`}
            />
          </label>
          <button
            type="button"
            aria-expanded={filtersOpen}
            aria-controls="inventory-filter-panel"
            onClick={() => setFiltersOpen((open) => !open)}
            className={`${appBtnSecondary} shrink-0`}
          >
            <Filter className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">Filters</span>
            {filters.eventDate || filters.category !== "all" || filters.status !== "all" || filters.availability !== "all" ? (
              <span className="h-2 w-2 rounded-full bg-cyan-500" aria-label="Filters active" />
            ) : null}
            <ChevronDown className={`h-4 w-4 transition-transform ${filtersOpen ? "rotate-180" : ""}`} aria-hidden />
          </button>
        </div>

        <div
          id="inventory-filter-panel"
          hidden={!filtersOpen}
          className="mt-4 border-t border-slate-100 pt-4 dark:border-white/5"
        >
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_220px_190px_170px]">
            <label>
              <span className="sr-only">Category</span>
              <select
                value={filters.category}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    category: event.target.value,
                  }))
                }
                className={appInput}
              >
                <option value="all">All categories</option>
                {data.categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span className="sr-only">Status</span>
              <select
                value={filters.status}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    status: event.target.value as Filters["status"],
                  }))
                }
                className={appInput}
              >
                {statusOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span className="sr-only">Sort inventory</span>
              <select
                value={filters.sort}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    sort: event.target.value as Filters["sort"],
                  }))
                }
                className={appInput}
              >
                <option value="newest">Newest</option>
                <option value="name">Name</option>
                <option value="available">Available</option>
                <option value="category">Category</option>
              </select>
            </label>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {([
              ["eventDate", "Event date"],
              ["deliveryDate", "Delivery date"],
              ["returnDate", "Return date"],
            ] as const).map(([field, label]) => (
              <label key={field}>
                <span className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
                <input
                  type="date"
                  value={filters[field]}
                  min={field === "returnDate" ? filters.eventDate || undefined : undefined}
                  max={field === "deliveryDate" ? filters.eventDate || undefined : undefined}
                  onChange={(event) =>
                    setFilters((current) => ({ ...current, [field]: event.target.value }))
                  }
                  className={appInput}
                />
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Leave dates blank to see physical stock. Select an event date to include overlapping bookings and delivery schedules.
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {availabilityOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() =>
                  setFilters((current) => ({
                    ...current,
                    availability: option.value,
                  }))
                }
                aria-pressed={filters.availability === option.value}
                className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${
                  filters.availability === option.value
                    ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {error ? (
        <div role="alert" className={appAlertError}>{error}</div>
      ) : null}

      <section className="min-h-[320px]">
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-slate-100 dark:border-white/10 dark:bg-white/5"
              />
            ))}
          </div>
        ) : data.items.length === 0 ? (
          <EmptyState
            icon={Package}
            title={filters.search || filters.category !== "all" || filters.status !== "all" || filters.availability !== "all" ? "No items match these filters" : "No inventory yet"}
            description={canWrite ? "Add the items you rent out, with quantities and daily prices." : "Inventory items added by your team will appear here."}
            action={canWrite ? (
              <button type="button" onClick={openCreateEditor} className={appBtnPrimary}>
                <Plus className="h-4 w-4" aria-hidden />
                Add item
              </button>
            ) : undefined}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.items.map((item) => (
              <article
                key={item.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-white/10 dark:bg-slate-900/70"
              >
                <div className="relative aspect-[16/10] bg-slate-100 dark:bg-white/5">
                  {item.imageUrl ? (
                    <Image src={item.imageUrl} alt={item.name} fill unoptimized sizes="(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      <ImageIcon className="h-10 w-10 text-slate-300 dark:text-slate-600" aria-hidden />
                    </div>
                  )}
                  <span className="absolute left-3 top-3">
                    <StatusBadge status={item.stockState} tone={stockStateTones[item.stockState]} label={stockStateLabels[item.stockState]} size="sm" className="bg-white/95 shadow-sm dark:bg-slate-900/90" />
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-4 p-4">
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold text-slate-900 dark:text-white">{item.name}</h2>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono">{item.sku}</span> · {item.category ?? "Uncategorised"}
                    </p>
                  </div>

                  <dl className="grid grid-cols-3 divide-x divide-slate-100 rounded-xl bg-slate-50 py-2.5 text-center dark:divide-white/5 dark:bg-white/[0.03]">
                    {[
                      [filters.eventDate ? "Free (period)" : "Free now", item.periodAvailableQuantity],
                      ["Owned", item.totalQuantity],
                      [filters.eventDate ? "Booked" : "Out", filters.eventDate ? item.periodCommittedQuantity : item.rentedQuantity],
                    ].map(([label, value]) => (
                      <div key={label as string} className="px-1">
                        <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</dt>
                        <dd className="text-lg font-semibold tabular-nums text-slate-900 dark:text-white">{value}</dd>
                      </div>
                    ))}
                  </dl>

                  <div className="flex items-center justify-between gap-3 text-sm">
                    <p>
                      <span className="font-semibold tabular-nums text-slate-900 dark:text-white">{formatCurrency(item.rentalPrice, currencySettings)}</span>
                      <span className="text-slate-500 dark:text-slate-400"> / day</span>
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {item.damagedQuantity > 0 ? `${item.damagedQuantity} damaged · ` : ""}{item.utilizationRate}% in use
                    </p>
                  </div>

                  {canWrite || canDelete ? (
                    <div className="mt-auto flex gap-2 border-t border-slate-100 pt-3 dark:border-white/5">
                      {canWrite ? (
                        <button type="button" onClick={() => openEditEditor(item)} className={`${appBtnSecondary} flex-1`}>
                          <Pencil className="h-4 w-4" aria-hidden />
                          Edit
                        </button>
                      ) : null}
                      {canDelete ? (
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          disabled={deletingId === item.id}
                          className={`${appBtnDanger} !px-3`}
                          aria-label={`Delete ${item.name}`}
                        >
                          {deletingId === item.id ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Trash2 className="h-4 w-4" aria-hidden />}
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {isEditorOpen ? (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/50 backdrop-blur-[2px] sm:items-center sm:px-4 sm:py-6"
          role="presentation"
          onKeyDown={(event) => {
            if (event.key === "Escape") closeEditor();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="inventory-editor-title"
            className="animate-rise max-h-[95dvh] w-full max-w-5xl overflow-y-auto rounded-t-2xl border border-slate-200 bg-white shadow-2xl [animation-duration:180ms] sm:max-h-full sm:rounded-2xl dark:border-white/10 dark:bg-slate-900"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-slate-100 bg-white/95 px-5 py-4 backdrop-blur dark:border-white/10 dark:bg-slate-900/95">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{editingItem ? "Edit item" : "Add item"}</p>
                <h2 id="inventory-editor-title" className="truncate text-lg font-semibold text-slate-900 dark:text-white">
                  {editingItem?.name ?? "New inventory item"}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeEditor}
                disabled={saving}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed dark:hover:bg-white/10 dark:hover:text-white"
                aria-label="Close inventory form"
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              data-testid="inventory-form"
              className="grid gap-6 p-5 lg:grid-cols-[320px_minmax(0,1fr)]"
            >
              <div className="space-y-4">
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/5">
                  <div className="aspect-square relative">
                    {imagePreview ? (
                      <Image
                        src={imagePreview}
                        alt="Inventory preview"
                        fill
                        unoptimized
                        sizes="320px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <ImageIcon className="h-12 w-12 text-slate-300 dark:text-slate-600" aria-hidden />
                      </div>
                    )}
                  </div>
                </div>

                <label className={`${appBtnSecondary} w-full cursor-pointer focus-within:ring-2 focus-within:ring-cyan-500/60`}>
                  {uploadingImage ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  {uploadingImage ? "Uploading image..." : "Upload image"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="sr-only"
                    onChange={(event) =>
                      handleImageChange(event.target.files?.[0] ?? null)
                    }
                  />
                </label>

                <div className="rounded-2xl border border-slate-200 p-4 dark:border-white/10">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Free now (owned − out − damaged)</p>
                  <p className={`mt-1 text-3xl font-semibold tabular-nums ${quantityError ? "text-rose-600 dark:text-rose-300" : "text-slate-900 dark:text-white"}`}>
                    {availablePreview}
                  </p>
                  {quantityError ? <p className="mt-1 text-xs text-rose-600 dark:text-rose-300">Out and damaged can’t exceed units owned.</p> : null}
                </div>
              </div>

              <div className="space-y-5">
                {formError ? (
                  <div role="alert" className={appAlertError}>{formError}</div>
                ) : null}

                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="SKU">
                    <input
                      title="SKU"
                      value={form.sku}
                      onChange={(event) => updateForm("sku", event.target.value)}
                      required
                      className={appInput}
                    />
                  </Field>
                  <Field label="Name">
                    <input
                      title="Name"
                      value={form.name}
                      onChange={(event) => updateForm("name", event.target.value)}
                      required
                      className={appInput}
                    />
                  </Field>
                  <Field label="Category">
                    <input
                      title="Category"
                      value={form.category}
                      onChange={(event) =>
                        updateForm("category", event.target.value)
                      }
                      list="inventory-categories"
                      className={appInput}
                    />
                    <datalist id="inventory-categories">
                      {data.categories.map((category) => (
                        <option key={category} value={category} />
                      ))}
                    </datalist>
                  </Field>
                  <Field label="Status">
                    <select
                      title="Status"
                      value={form.status}
                      onChange={(event) =>
                        updateForm("status", event.target.value as InventoryStatus)
                      }
                      className={appInput}
                    >
                      {formStatusOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>

                <Field label="Description">
                  <textarea
                    title="Description"
                    value={form.description}
                    onChange={(event) =>
                      updateForm("description", event.target.value)
                    }
                    rows={4}
                    className={`${appTextarea} min-h-28 resize-y`}
                  />
                </Field>

                <div className="grid gap-4 md:grid-cols-3">
                  <Field label="Rental price (per day)">
                    <input
                      title="Rental price"
                      value={form.rentalPrice}
                      onChange={(event) =>
                        updateForm("rentalPrice", event.target.value)
                      }
                      type="number" onFocus={selectAllOnFocus}
                      min="0"
                      step="0.01"
                      className={appInput}
                    />
                  </Field>
                  <Field label="Cost price">
                    <input
                      title="Cost price"
                      value={form.costPrice}
                      onChange={(event) =>
                        updateForm("costPrice", event.target.value)
                      }
                      type="number" onFocus={selectAllOnFocus}
                      min="0"
                      step="0.01"
                      className={appInput}
                    />
                  </Field>
                  <Field label="Damage fee">
                    <input
                      title="Damage fee"
                      value={form.damageFee}
                      onChange={(event) =>
                        updateForm("damageFee", event.target.value)
                      }
                      type="number" onFocus={selectAllOnFocus}
                      min="0"
                      step="0.01"
                      className={appInput}
                    />
                  </Field>
                </div>

                <div className="grid gap-4 md:grid-cols-4">
                  <Field label="Total owned">
                    <input
                      title="Total owned"
                      value={form.totalQuantity}
                      onChange={(event) =>
                        updateForm("totalQuantity", event.target.value)
                      }
                      type="number" onFocus={selectAllOnFocus}
                      min="0"
                      step="1"
                      className={appInput}
                    />
                  </Field>
                  <Field label="Out with customers">
                    <input
                      title="Rented out"
                      value={form.rentedQuantity}
                      onChange={(event) =>
                        updateForm("rentedQuantity", event.target.value)
                      }
                      type="number" onFocus={selectAllOnFocus}
                      min="0"
                      step="1"
                      className={appInput}
                    />
                  </Field>
                  <Field label="Damaged">
                    <input
                      title="Damaged"
                      value={form.damagedQuantity}
                      onChange={(event) =>
                        updateForm("damagedQuantity", event.target.value)
                      }
                      type="number" onFocus={selectAllOnFocus}
                      min="0"
                      step="1"
                      className={appInput}
                    />
                  </Field>
                  <Field label="Low-stock alert at">
                    <input
                      title="Low stock at"
                      value={form.minimumThreshold}
                      onChange={(event) =>
                        updateForm("minimumThreshold", event.target.value)
                      }
                      type="number" onFocus={selectAllOnFocus}
                      min="0"
                      step="1"
                      className={appInput}
                    />
                  </Field>
                </div>

                <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end dark:border-white/10">
                  <button type="button" onClick={closeEditor} disabled={saving} className={appBtnSecondary}>
                    Cancel
                  </button>
                  <button type="submit" disabled={saving || quantityError} className={appBtnPrimary}>
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    {saving ? "Saving..." : editingItem ? "Save changes" : "Create item"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const id = React.useId();

  const child = React.isValidElement(children)
    ? React.cloneElement(children as any, { id, title: label, 'aria-labelledby': `${id}-label` })
    : children;

  return (
    <div className="block">
      <label id={`${id}-label`} className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
        {label}
      </label>
      {child}
    </div>
  );
}
