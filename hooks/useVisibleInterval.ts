"use client";

import { useEffect, useRef } from "react";

/**
 * Runs `callback` immediately and then every `intervalMs`, but only while the
 * tab is visible (and `enabled`). When the tab becomes visible again it runs
 * once right away, so data is fresh without polling hidden tabs.
 */
export function useVisibleInterval(callback: () => void | Promise<void>, intervalMs: number, enabled = true) {
  const savedCallback = useRef(callback);

  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!enabled) return;

    let timer: number | undefined;
    const run = () => void savedCallback.current();
    const start = () => {
      window.clearInterval(timer);
      timer = window.setInterval(run, intervalMs);
    };
    const onVisibilityChange = () => {
      if (document.hidden) {
        window.clearInterval(timer);
        timer = undefined;
      } else {
        run();
        start();
      }
    };

    if (!document.hidden) {
      run();
      start();
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [intervalMs, enabled]);
}

/** Calls `onChange` with whether the media query matches now and whenever that changes. Returns an unsubscribe function. */
export function subscribeToMediaQuery(query: string, onChange: (matches: boolean) => void) {
  const media = window.matchMedia(query);
  const listener = () => onChange(media.matches);
  listener();
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}
