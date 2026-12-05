"use client";

import { useEffect } from "react";
import ErrorState from "@/components/ui/ErrorState";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <ErrorState
      title="Something went wrong"
      description="This page could not be loaded. Try again, and if it keeps happening, check your connection or come back in a moment."
      onRetry={reset}
      extra={error.digest ? <p className="mt-3 font-mono text-xs text-slate-400">Reference: {error.digest}</p> : null}
    />
  );
}
