"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { appBtnGhost, appBtnSecondary, appInput } from "@/lib/appStyles";

export default function DateFilter({ start: initialStart, end: initialEnd }: { start?: string; end?: string }) {
  const router = useRouter();
  const [start, setStart] = useState(initialStart ?? "");
  const [end, setEnd] = useState(initialEnd ?? "");
  const active = Boolean(initialStart || initialEnd);

  function apply(nextStart = start, nextEnd = end) {
    const params = new URLSearchParams();
    if (nextStart) params.set("start", nextStart);
    if (nextEnd) params.set("end", nextEnd);
    const query = params.toString();
    router.push(query ? `${window.location.pathname}?${query}` : window.location.pathname);
  }

  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        apply();
      }}
    >
      <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
        From
        <input value={start} onChange={(e) => setStart(e.target.value)} type="date" max={end || undefined} className={`${appInput} mt-1 !h-10 w-auto`} />
      </label>
      <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
        To
        <input value={end} onChange={(e) => setEnd(e.target.value)} type="date" min={start || undefined} className={`${appInput} mt-1 !h-10 w-auto`} />
      </label>
      <button type="submit" className={appBtnSecondary}>Apply</button>
      {active ? (
        <button
          type="button"
          className={appBtnGhost}
          onClick={() => {
            setStart("");
            setEnd("");
            apply("", "");
          }}
        >
          Clear
        </button>
      ) : null}
    </form>
  );
}
