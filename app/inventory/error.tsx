"use client";

import { useEffect } from "react";
import ErrorState from "@/components/ui/ErrorState";

export default function SectionError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("inventory page error:", error);
  }, [error]);

  return (
    <ErrorState
      title="We couldn’t load inventory"
      description="Something went wrong while loading this page. Your data is safe; try again in a moment."
      onRetry={reset}
      extra={error.digest ? <p className="mt-3 font-mono text-xs text-slate-400">Reference: {error.digest}</p> : null}
    />
  );
}
