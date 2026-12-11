"use client";

import { useEffect } from "react";

export default function useScreenWakeLock(
  enabled: boolean = true
) {
  useEffect(() => {
    if (!enabled) return;

    if (!("wakeLock" in navigator)) {
      return;
    }

    let wakeLock: WakeLockSentinel | null =
      null;

    let disposed = false;
    let requesting = false;

    async function requestWakeLock() {
      if (
        disposed ||
        requesting ||
        document.visibilityState !== "visible"
      ) {
        return;
      }

      if (
        wakeLock &&
        !wakeLock.released
      ) {
        return;
      }

      requesting = true;

      try {
        const lock =
          await navigator.wakeLock.request(
            "screen"
          );

        if (disposed) {
          await lock.release();
          return;
        }

        wakeLock = lock;
      } catch (error) {
        console.warn(
          "[POS Wake Lock]",
          error
        );
      } finally {
        requesting = false;
      }
    }

    function handleVisibility() {
      if (
        document.visibilityState ===
        "visible"
      ) {
        void requestWakeLock();
      }
    }

    void requestWakeLock();

    document.addEventListener(
      "visibilitychange",
      handleVisibility
    );

    window.addEventListener(
      "pointerdown",
      requestWakeLock
    );

    return () => {
      disposed = true;

      document.removeEventListener(
        "visibilitychange",
        handleVisibility
      );

      window.removeEventListener(
        "pointerdown",
        requestWakeLock
      );

      if (wakeLock) {
        void wakeLock.release().catch(
          () => {}
        );
      }
    };
  }, [enabled]);
}