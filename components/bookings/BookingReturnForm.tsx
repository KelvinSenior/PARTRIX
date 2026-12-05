"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { BookingDTO } from "@/types/booking";
import { appAlertError, appAlertSuccess, appBtnPrimary, appCard, appCardInner, appInput } from "@/lib/appStyles";
import { RefreshCcw } from "lucide-react";
import NumberInput from "@/components/ui/NumberInput";

export default function BookingReturnForm({ booking }: { booking: BookingDTO }) {
  const router = useRouter();
  const [returnQuantities, setReturnQuantities] = useState<Record<string, number>>(
    booking.bookingItems.reduce((acc, item) => {
      acc[item.id] = 0;
      return acc;
    }, {} as Record<string, number>),
  );
  const [damagedQuantities, setDamagedQuantities] = useState<Record<string, number>>(
    booking.bookingItems.reduce((acc, item) => {
      acc[item.id] = 0;
      return acc;
    }, {} as Record<string, number>),
  );
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const returnItems = useMemo(
    () =>
      booking.bookingItems
        .map((item) => ({
          bookingItemId: item.id,
          quantity: returnQuantities[item.id] ?? 0,
          damagedQuantity: damagedQuantities[item.id] ?? 0,
          available: item.quantity - item.returnedQuantity,
        }))
        .filter((entry) => entry.quantity > 0),
    [booking.bookingItems, returnQuantities, damagedQuantities],
  );

  const canReturn = returnItems.length > 0;

  function updateQuantity(bookingItemId: string, value: number) {
    const quantity = Math.max(0, value);
    setReturnQuantities((current) => ({
      ...current,
      [bookingItemId]: quantity,
    }));
    setDamagedQuantities((current) => ({
      ...current,
      [bookingItemId]: Math.min(current[bookingItemId] ?? 0, quantity),
    }));
  }

  function updateDamagedQuantity(bookingItemId: string, value: number) {
    setDamagedQuantities((current) => ({
      ...current,
      [bookingItemId]: Math.min(
        returnQuantities[bookingItemId] ?? 0,
        Math.max(0, value),
      ),
    }));
  }

  async function handleReturn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);

    try {
      const response = await fetch(`/api/bookings/${booking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "return", returnItems }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result?.message ?? "Unable to process return.");
      }

      setMessage("Return processed successfully.");
      setReturnQuantities(
        booking.bookingItems.reduce((acc, item) => {
          acc[item.id] = 0;
          return acc;
        }, {} as Record<string, number>),
      );
      setDamagedQuantities(
        booking.bookingItems.reduce((acc, item) => {
          acc[item.id] = 0;
          return acc;
        }, {} as Record<string, number>),
      );
      router.refresh();
    } catch (err: any) {
      setError(err.message ?? "Failed to process return.");
    } finally {
      setLoading(false);
    }
  }

  const allReturned = booking.bookingItems.every(i => i.returnedQuantity >= i.quantity);

  return (
    <section id="returns" className={`${appCard} scroll-mt-24`} aria-labelledby="returns-heading">
      <div className="mb-4">
        <h2 id="returns-heading" className="text-base font-semibold text-slate-900 dark:text-white">Record returns</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Enter how many of each item came back, and how many of those are damaged.</p>
      </div>

      <form onSubmit={handleReturn} className="space-y-4">
        {booking.bookingItems.map((item) => {
          const availableToReturn = item.quantity - item.returnedQuantity;
          if (availableToReturn <= 0) return null;

          return (
            <div key={item.id} className={`${appCardInner} space-y-3`}>
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">{item.inventoryItemName}</p>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-zinc-400">
                  Booked: <span className="font-medium text-slate-800 dark:text-zinc-200">{item.quantity}</span> &middot; Returned: <span className="font-medium text-slate-800 dark:text-zinc-200">{item.returnedQuantity}</span>
                </p>
              </div>
              <div className="grid gap-3 grid-cols-1 sm:grid-cols-3">
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                  Returned now
                  <NumberInput
                    min={0}
                    max={availableToReturn}
                    integer
                    value={returnQuantities[item.id] ?? 0}
                    onValueChange={(value) => updateQuantity(item.id, value)}
                    className={`${appInput} mt-1`}
                  />
                </label>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                  Of which damaged
                  <NumberInput
                    min={0}
                    max={returnQuantities[item.id] ?? 0}
                    integer
                    value={damagedQuantities[item.id] ?? 0}
                    onValueChange={(value) => updateDamagedQuantity(item.id, value)}
                    className={`${appInput} mt-1`}
                  />
                </label>
                <div className="flex flex-col justify-center rounded-xl bg-white px-3 py-2 text-xs text-slate-500 dark:bg-white/5 dark:text-slate-400">
                  <span>Still out</span>
                  <span className="text-lg font-semibold tabular-nums text-slate-900 dark:text-white">{availableToReturn}</span>
                </div>
              </div>
            </div>
          );
        })}

        {message && (
          <div role="status" className={appAlertSuccess}>{message}</div>
        )}

        {error && (
          <div role="alert" className={appAlertError}>{error}</div>
        )}

        {allReturned ? (
          <p className="py-2 text-center text-sm font-medium text-emerald-700 dark:text-emerald-400">
            All items have been fully returned.
          </p>
        ) : (
          <button
            type="submit"
            disabled={!canReturn || loading}
            className={`${appBtnPrimary} w-full gap-2`}
          >
            <RefreshCcw className="h-4 w-4" />
            {loading ? "Processing return..." : "Process return"}
          </button>
        )}
      </form>
    </section>
  );
}

