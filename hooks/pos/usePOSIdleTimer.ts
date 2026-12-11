"use client";

import { useEffect, useRef } from "react";

type Options = {
  enabled: boolean;
  timeoutMs?: number;
  onIdle: () => void;
};

export default function usePOSIdleTimer({
  enabled,
  timeoutMs = 120_000,
  onIdle,
}: Options) {
  const onIdleRef = useRef(onIdle);

  useEffect(() => {
    onIdleRef.current = onIdle;
  }, [onIdle]);

  useEffect(() => {
    if (!enabled) return;

    let timer: ReturnType<typeof setTimeout>;

    let lastActivity = Date.now();

    let expired = false;

    function checkIdle() {
      if (expired) return;

      const elapsed =
        Date.now() - lastActivity;

      if (elapsed >= timeoutMs) {
        expired = true;

        onIdleRef.current();

        return;
      }

      clearTimeout(timer);

      timer = setTimeout(
        checkIdle,
        timeoutMs - elapsed
      );
    }

    function resetTimer() {
      if (expired) return;

      // Check expiration before accepting
      // any new user activity.
      if (
        Date.now() - lastActivity >=
        timeoutMs
      ) {
        checkIdle();
        return;
      }

      lastActivity = Date.now();

      clearTimeout(timer);

      timer = setTimeout(
        checkIdle,
        timeoutMs
      );
    }

    const events = [
      "pointerdown",
      "keydown",
      "touchstart",
      "wheel",
    ] as const;

    events.forEach((event) => {
      window.addEventListener(
        event,
        resetTimer,
        { passive: true }
      );
    });

    document.addEventListener(
      "visibilitychange",
      checkIdle
    );

    window.addEventListener(
      "focus",
      checkIdle
    );

    timer = setTimeout(
      checkIdle,
      timeoutMs
    );

    return () => {
      clearTimeout(timer);

      events.forEach((event) => {
        window.removeEventListener(
          event,
          resetTimer
        );
      });

      document.removeEventListener(
        "visibilitychange",
        checkIdle
      );

      window.removeEventListener(
        "focus",
        checkIdle
      );
    };
  }, [enabled, timeoutMs]);
}