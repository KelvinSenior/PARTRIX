"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { appBtnSecondary } from "@/lib/appStyles";

export default function SettingsRefreshButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <button type="button" onClick={() => startTransition(() => router.refresh())} disabled={pending} className={appBtnSecondary}>
      <RefreshCw className={`h-4 w-4 ${pending ? "animate-spin" : ""}`} aria-hidden />
      {pending ? "Refreshing…" : "Refresh"}
    </button>
  );
}
