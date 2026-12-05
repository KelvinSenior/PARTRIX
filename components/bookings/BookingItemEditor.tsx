"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock, Plus, RotateCcw, Save, Search, Trash2, Undo2 } from "lucide-react";
import type { BookingDTO } from "@/types/booking";
import type { InventoryItemDTO } from "@/types/inventory";
import type { SettingsDTO } from "@/types/settings";
import PremiumButton from "@/components/ui/PremiumButton";
import { appCard, appCardInner, appEyebrow } from "@/lib/appStyles";
import { formatAmount } from "@/lib/branding";

type Line = {
  key: string;
  bookingItemId?: string;
  inventoryItemId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  discount: number;
  notes: string;
  removed: boolean;
};

const inputClass =
  "mt-2 w-full rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-950 outline-none transition focus:border-cyan-500 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100";

function rentalDays(eventDate: string, returnDate: string) {
  if (!eventDate) return 1;
  const start = Date.parse(`${eventDate}T00:00:00Z`);
  const end = Date.parse(`${returnDate || eventDate}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end)) return 1;
  return Math.max(1, Math.floor((end - start) / 86_400_000) + 1);
}

function linesFromBooking(booking: BookingDTO): Line[] {
  return booking.bookingItems.map((item) => ({
    key: item.id,
    bookingItemId: item.id,
    inventoryItemId: item.inventoryItemId,
    name: item.inventoryItemName,
    unitPrice: item.unitPrice,
    quantity: item.quantity,
    discount: item.discount,
    notes: item.notes ?? "",
    removed: false,
  }));
}

/**
 * Edit a pending booking: change dates, quantities, discounts and notes, add
 * new items or remove existing ones. Changes are staged and saved together.
 * Render with `key={booking.updatedAt}` so it resets after each save.
 */
export default function BookingItemEditor({ booking, settings }: { booking: BookingDTO; settings: SettingsDTO }) {
  const router = useRouter();
  const canEdit = booking.status === "PENDING";
  const initialEventDate = booking.eventDate.slice(0, 10);
  const initialReturnDate = booking.returnDate?.slice(0, 10) ?? "";

  const [lines, setLines] = useState<Line[]>(() => linesFromBooking(booking));
  const [eventDate, setEventDate] = useState(initialEventDate);
  const [returnDate, setReturnDate] = useState(initialReturnDate);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [inventory, setInventory] = useState<InventoryItemDTO[]>([]);
  const [inventoryLoading, setInventoryLoading] = useState(false);
  const [inventoryError, setInventoryError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const days = rentalDays(eventDate, returnDate);
  const activeLines = lines.filter((line) => !line.removed);
  const lineTotal = (line: Line) => Math.max(0, line.unitPrice * line.quantity * days - line.discount);
  const itemsTotal = activeLines.reduce((sum, line) => sum + lineTotal(line), 0);

  const dirty = useMemo(() => {
    if (eventDate !== initialEventDate || returnDate !== initialReturnDate) return true;
    const original = new Map(booking.bookingItems.map((item) => [item.id, item]));
    return lines.some((line) => {
      if (!line.bookingItemId) return !line.removed;
      if (line.removed) return true;
      const item = original.get(line.bookingItemId);
      return !item || item.quantity !== line.quantity || item.discount !== line.discount || (item.notes ?? "") !== line.notes;
    });
  }, [booking.bookingItems, eventDate, initialEventDate, initialReturnDate, lines, returnDate]);

  // Load what can be added for the booking's dates whenever the picker is open.
  useEffect(() => {
    if (!pickerOpen || !eventDate) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ status: "AVAILABLE", availability: "all", sort: "name", eventDate });
    if (returnDate) params.set("returnDate", returnDate);
    if (booking.deliveryDate && booking.deliveryDate.slice(0, 10) <= eventDate) params.set("deliveryDate", booking.deliveryDate.slice(0, 10));

    setInventoryLoading(true);
    setInventoryError(null);
    fetch(`/api/inventory?${params.toString()}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Inventory availability could not be loaded.");
        return response.json();
      })
      .then((data) => setInventory(data.items ?? []))
      .catch((caught) => {
        if (!controller.signal.aborted) setInventoryError((caught as Error).message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setInventoryLoading(false);
      });
    return () => controller.abort();
  }, [pickerOpen, eventDate, returnDate, booking.deliveryDate]);

  const onBooking = new Set(activeLines.map((line) => line.inventoryItemId));
  const addable = inventory.filter((item) => {
    if (onBooking.has(item.id)) return false;
    const needle = search.trim().toLowerCase();
    return !needle || `${item.name} ${item.sku} ${item.category ?? ""}`.toLowerCase().includes(needle);
  });

  function updateLine(key: string, patch: Partial<Line>) {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));
    setSuccess(null);
  }

  function addItem(item: InventoryItemDTO) {
    // Re-adding something that was marked for removal just restores the original line.
    const removedLine = lines.find((line) => line.inventoryItemId === item.id && line.removed);
    if (removedLine) {
      updateLine(removedLine.key, { removed: false });
    } else {
      setLines((current) => [
        ...current,
        {
          key: `new-${item.id}`,
          inventoryItemId: item.id,
          name: item.name,
          unitPrice: item.rentalPrice,
          quantity: 1,
          discount: 0,
          notes: "",
          removed: false,
        },
      ]);
    }
    setSearch("");
    setSuccess(null);
  }

  function removeLine(line: Line) {
    if (line.bookingItemId) updateLine(line.key, { removed: true });
    else setLines((current) => current.filter((entry) => entry.key !== line.key));
  }

  function discard() {
    setLines(linesFromBooking(booking));
    setEventDate(initialEventDate);
    setReturnDate(initialReturnDate);
    setError(null);
    setSuccess(null);
  }

  async function save() {
    setError(null);
    setSuccess(null);
    if (!eventDate) return setError("Choose an event date.");
    if (returnDate && returnDate < eventDate) return setError("Return date must be on or after the event date.");
    if (activeLines.length === 0) return setError("A booking must contain at least one item.");
    const overDiscounted = activeLines.find((line) => line.discount > line.unitPrice * line.quantity * days);
    if (overDiscounted) return setError(`The discount on ${overDiscounted.name} is larger than its subtotal.`);

    setSaving(true);
    const response = await fetch(`/api/bookings/${booking.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "updateItems",
        items: activeLines.map((line) => ({
          ...(line.bookingItemId ? { bookingItemId: line.bookingItemId } : {}),
          inventoryItemId: line.inventoryItemId,
          quantity: Math.max(1, Math.floor(line.quantity) || 1),
          discount: Math.round((Number(line.discount) || 0) * 100) / 100,
          notes: line.notes.trim() || null,
        })),
        eventDate: new Date(`${eventDate}T00:00:00.000Z`).toISOString(),
        returnDate: returnDate ? new Date(`${returnDate}T00:00:00.000Z`).toISOString() : null,
      }),
    }).catch(() => null);

    const result = response ? await response.json().catch(() => null) : null;
    setSaving(false);

    if (!response?.ok) {
      setError(result?.message ?? "The booking could not be updated. Check your connection and try again.");
      return;
    }

    setSuccess("Booking updated.");
    setPickerOpen(false);
    router.refresh();
  }

  return (
    <section className={appCard}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className={appEyebrow}>Rented items</p>
          <h2 className="mt-2 text-xl font-semibold text-slate-900 dark:text-white">
            {canEdit ? "Items, quantities and pricing" : "Rented items"}
          </h2>
        </div>
        <div className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold ${canEdit ? "border-emerald-300/80 bg-emerald-50 text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-200" : "border-slate-300/80 bg-slate-100 text-slate-700 dark:border-zinc-500/25 dark:bg-zinc-500/20 dark:text-zinc-300"}`}>
          {canEdit ? null : <Lock className="h-3.5 w-3.5" aria-hidden />}
          {canEdit ? "Editable while pending" : "Locked"}
        </div>
      </div>

      <p className="mt-4 text-sm text-slate-600 dark:text-zinc-400">
        {canEdit
          ? "Add or remove items, or change dates, quantities, discounts and notes. Nothing is saved until you press Save changes."
          : "Items can only be changed while a booking is pending. Move it back to Pending to make changes."}
      </p>

      {error ? <div role="alert" className="mt-4 rounded-2xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-400/25 dark:bg-rose-400/10 dark:text-rose-200">{error}</div> : null}
      {success ? <div role="status" className="mt-4 rounded-2xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-200">{success}</div> : null}

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300">
          Event date
          <input type="date" value={eventDate} onChange={(event) => setEventDate(event.target.value)} disabled={!canEdit} className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-950 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100" />
        </label>
        <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300">
          Return date
          <input type="date" value={returnDate} min={eventDate} onChange={(event) => setReturnDate(event.target.value)} disabled={!canEdit} className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-950 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100" />
        </label>
      </div>
      <p className="mt-2 text-xs text-slate-500 dark:text-zinc-500">{days} rental day{days === 1 ? "" : "s"} · prices are per item per day</p>

      <div className="mt-5 space-y-3">
        {lines.map((line) => (
          <div key={line.key} className={`${appCardInner} space-y-3 ${line.removed ? "opacity-60" : ""}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className={`font-semibold text-slate-900 dark:text-white ${line.removed ? "line-through" : ""}`}>{line.name}</p>
                <p className="mt-1 text-xs text-slate-600 dark:text-zinc-500">
                  {formatAmount(line.unitPrice, settings)} per day
                  {line.removed ? " · will be removed" : ` · line total ${formatAmount(lineTotal(line), settings)}`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {!line.bookingItemId ? (
                  <span className="rounded-full border border-cyan-300/70 bg-cyan-50 px-2.5 py-1 text-xs font-semibold text-cyan-700 dark:border-cyan-400/20 dark:bg-cyan-400/10 dark:text-cyan-200">New</span>
                ) : null}
                {canEdit ? (
                  line.removed ? (
                    <button type="button" onClick={() => updateLine(line.key, { removed: false })} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-300 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-white/15 dark:text-zinc-200 dark:hover:bg-white/10">
                      <Undo2 className="h-3.5 w-3.5" aria-hidden /> Undo
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => removeLine(line)}
                      disabled={activeLines.length === 1}
                      title={activeLines.length === 1 ? "A booking needs at least one item" : undefined}
                      aria-label={`Remove ${line.name}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-300 px-3 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-rose-400/30 dark:text-rose-200 dark:hover:bg-rose-400/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden /> Remove
                    </button>
                  )
                ) : null}
              </div>
            </div>

            {!line.removed ? (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300">
                  Quantity
                  <input type="number" min="1" step="1" inputMode="numeric" value={line.quantity} onChange={(event) => updateLine(line.key, { quantity: Math.max(1, Math.floor(Number(event.target.value)) || 1) })} disabled={!canEdit} className={inputClass} />
                </label>
                <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300">
                  Discount
                  <input type="number" min="0" step="0.01" inputMode="decimal" value={line.discount} onChange={(event) => updateLine(line.key, { discount: Math.max(0, Number(event.target.value) || 0) })} disabled={!canEdit} className={inputClass} />
                </label>
                <label className="block text-sm font-medium text-slate-700 dark:text-zinc-300">
                  Notes
                  <input value={line.notes} maxLength={250} onChange={(event) => updateLine(line.key, { notes: event.target.value })} disabled={!canEdit} className={inputClass} />
                </label>
              </div>
            ) : null}
          </div>
        ))}
      </div>

      {canEdit ? (
        <div className="mt-4">
          {pickerOpen ? (
            <div className={`${appCardInner} space-y-3`}>
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">Add an item</p>
                <button type="button" onClick={() => setPickerOpen(false)} className="text-sm font-medium text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-100">Close</button>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" aria-hidden />
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name, SKU or category" aria-label="Search inventory to add" className="h-11 w-full rounded-xl border border-zinc-200 bg-white pl-10 pr-4 text-sm text-zinc-950 outline-none focus:border-cyan-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100" />
              </div>
              {inventoryLoading ? (
                <p className="flex items-center gap-2 text-sm text-slate-500 dark:text-zinc-400"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Checking availability for these dates…</p>
              ) : inventoryError ? (
                <p className="text-sm text-rose-600 dark:text-rose-300">{inventoryError}</p>
              ) : addable.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-zinc-400">{search ? "No items match your search." : "Every available item is already on this booking."}</p>
              ) : (
                <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
                  {addable.map((item) => {
                    const free = item.periodAvailableQuantity;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => addItem(item)}
                          disabled={free < 1}
                          className="flex w-full items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-left transition hover:border-cyan-400 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-cyan-400/40"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium text-slate-900 dark:text-white">{item.name}</span>
                            <span className="block text-xs text-slate-500 dark:text-zinc-400">{item.sku} · {formatAmount(item.rentalPrice, settings)} per day</span>
                          </span>
                          <span className="flex shrink-0 items-center gap-2">
                            <span className={`text-xs font-semibold ${free < 1 ? "text-rose-600 dark:text-rose-300" : "text-emerald-700 dark:text-emerald-300"}`}>{free < 1 ? "None free" : `${free} free`}</span>
                            {free > 0 ? <Plus className="h-4 w-4 text-cyan-600" aria-hidden /> : null}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              disabled={!eventDate}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-cyan-400/70 px-4 text-sm font-semibold text-cyan-700 transition hover:bg-cyan-50 disabled:opacity-50 dark:border-cyan-400/40 dark:text-cyan-200 dark:hover:bg-cyan-400/10"
            >
              <Plus className="h-4 w-4" aria-hidden /> Add item
            </button>
          )}
        </div>
      ) : null}

      <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-600 dark:text-zinc-400">
          Items total: <span className="font-semibold text-slate-900 dark:text-white">{formatAmount(itemsTotal, settings)}</span>
          <span className="block text-xs text-slate-500 dark:text-zinc-500">Delivery, setup fees and booking discount are added on save.</span>
        </p>
        {canEdit ? (
          <div className="flex gap-2">
            <PremiumButton type="button" variant="secondary" size="md" onClick={discard} disabled={!dirty || saving}>
              <RotateCcw className="h-4 w-4" aria-hidden /> Discard
            </PremiumButton>
            <PremiumButton type="button" variant="primary" size="md" onClick={() => void save()} isLoading={saving} disabled={!dirty}>
              <Save className="h-4 w-4" aria-hidden /> Save changes
            </PremiumButton>
          </div>
        ) : null}
      </div>
    </section>
  );
}
