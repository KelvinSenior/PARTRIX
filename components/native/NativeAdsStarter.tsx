"use client";

import { useEffect } from "react";
import { startAds } from "@/lib/native";

/** Starts AdMob (consent first) in the Android app for Free workspaces. Renders nothing. */
export default function NativeAdsStarter({ enabled }: { enabled: boolean }) {
  useEffect(() => {
    if (!enabled) return;
    // Let the first screen settle before a consent form can appear.
    const timer = window.setTimeout(() => void startAds(), 1500);
    return () => window.clearTimeout(timer);
  }, [enabled]);

  return null;
}
