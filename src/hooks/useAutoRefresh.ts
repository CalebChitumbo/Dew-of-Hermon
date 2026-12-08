"use client";

import { useEffect, useRef } from "react";

/**
 * Keep a dashboard's figures current without a manual reload.
 *
 * Calls `refresh` every `intervalMs` while the tab is visible, and straight
 * away whenever the tab regains focus or becomes visible again (switching back
 * from the scanner tab, unlocking the phone). Hidden tabs are left alone, and a
 * refresh never overlaps one still in flight.
 *
 * `refresh` should be quiet — no spinners or error toasts — since the user
 * didn't ask for it.
 */
export function useAutoRefresh(
  refresh: () => Promise<unknown> | void,
  intervalMs = 30_000
) {
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  useEffect(() => {
    let inFlight = false;
    const run = async () => {
      if (inFlight || document.visibilityState !== "visible") return;
      inFlight = true;
      try {
        await refreshRef.current();
      } finally {
        inFlight = false;
      }
    };

    const id = window.setInterval(run, intervalMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") run();
    };
    window.addEventListener("focus", run);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", run);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [intervalMs]);
}
