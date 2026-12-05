"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toastSuccess } from "@/components/ui/Toast";
import { appAlertError, appBtnPrimary, appBtnSecondary, appInput, appLabel, appTextarea } from "@/lib/appStyles";

const severities = [
  { value: "MINOR", label: "Minor", hint: "Cosmetic; still rentable" },
  { value: "MODERATE", label: "Moderate", hint: "Needs repair before renting" },
  { value: "SEVERE", label: "Severe", hint: "Not usable" },
];

export default function DamageForm({ inventoryItems }: { inventoryItems: { id: string; name: string }[] }) {
  const router = useRouter();
  const [inventoryItemId, setInventoryItemId] = useState(inventoryItems[0]?.id ?? "");
  const [quantity, setQuantity] = useState(1);
  const [severity, setSeverity] = useState("MINOR");
  const [notes, setNotes] = useState("");
  const [missing, setMissing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const payload = { inventoryItemId, quantity: Number(quantity), severity, notes, missing };
    const res = await fetch("/api/damage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }).catch(() => null);
    if (res?.ok) {
      toastSuccess("Damage reported.");
      router.push("/damage");
      return;
    }
    const body = res ? await res.json().catch(() => null) : null;
    const fields = body?.details?.fields ?? {};
    const first = Object.values(fields).flat()[0];
    setError((typeof first === "string" && first) || body?.message || "The damage report could not be saved.");
    setSaving(false);
  }

  if (inventoryItems.length === 0) {
    return <p className="text-sm text-slate-500 dark:text-slate-400">Add inventory items before reporting damage.</p>;
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_140px]">
        <label className={appLabel}>
          Item
          <select value={inventoryItemId} onChange={(e) => setInventoryItemId(e.target.value)} className={`${appInput} mt-1.5`} required>
            {inventoryItems.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
        </label>
        <label className={appLabel}>
          Quantity
          <input type="number" min={1} step={1} inputMode="numeric" value={quantity} onChange={(e) => setQuantity(Math.max(1, Math.floor(Number(e.target.value)) || 1))} className={`${appInput} mt-1.5`} required />
        </label>
      </div>

      <fieldset>
        <legend className={appLabel}>Severity</legend>
        <div className="mt-1.5 grid gap-2 sm:grid-cols-3">
          {severities.map((option) => (
            <label
              key={option.value}
              className={`cursor-pointer rounded-xl border px-3 py-2.5 transition ${
                severity === option.value
                  ? "border-cyan-500 bg-cyan-50 ring-1 ring-cyan-500 dark:bg-cyan-400/10"
                  : "border-slate-200 hover:border-slate-300 dark:border-white/10 dark:hover:border-white/20"
              }`}
            >
              <input type="radio" name="severity" value={option.value} checked={severity === option.value} onChange={() => setSeverity(option.value)} className="sr-only" />
              <span className="block text-sm font-medium text-slate-900 dark:text-white">{option.label}</span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">{option.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className={appLabel}>
        What happened? <span className="font-normal text-slate-400">(optional)</span>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className={`${appTextarea} mt-1.5`} />
      </label>

      <label className="flex items-start gap-3 rounded-xl border border-slate-200 px-3 py-2.5 dark:border-white/10">
        <input type="checkbox" checked={missing} onChange={(e) => setMissing(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-cyan-600" />
        <span>
          <span className="block text-sm font-medium text-slate-900 dark:text-white">Item is missing or lost</span>
          <span className="block text-xs text-slate-500 dark:text-slate-400">Use this when the item did not come back at all.</span>
        </span>
      </label>

      {error ? <p role="alert" className={appAlertError}>{error}</p> : null}

      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end dark:border-white/5">
        <button type="button" onClick={() => router.back()} className={appBtnSecondary}>Cancel</button>
        <button type="submit" disabled={saving || !inventoryItemId} className={appBtnPrimary}>{saving ? "Saving…" : "Report damage"}</button>
      </div>
    </form>
  );
}
