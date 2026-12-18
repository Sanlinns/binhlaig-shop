"use client";

import {
  useState,
  useEffect,
  useRef,
  useCallback,
  type ReactNode,
} from "react";

import { terminalUrl } from "./terminal-url";
import POSLockScreen from "./POSLockScreen";

import useScreenWakeLock
  from "@/hooks/pos/useScreenWakeLock";

import {
  POS_IDLE_TIMEOUT_MS,
  type POSStaff,
  type POSStaffSession,
} from "@/lib/pos/staff-types";

/* ========================================
   CONFIGURATION
======================================== */

const ACTIVITY_THROTTLE_MS = 5_000;

const SESSION_CHECK_INTERVAL_MS = 15_000;

/* ========================================
   TYPES
======================================== */

export type POSStaffGuardControls = {
  staff: POSStaff;

  locked: boolean;

  onLock: () => void;

  setRequiredStaffId:
    (staffId: number | null) => void;
};

type Props = {
  children: (
    controls: POSStaffGuardControls
  ) => ReactNode;
};

type SessionResponse = {
  ok: boolean;
  authenticated?: boolean;
  session?: POSStaffSession | null;
  remainingMs?: number;
  message?: string;
};

/* ========================================
   COMPONENT
======================================== */

export default function POSStaffGuard({
  children,
}: Props) {
  const [staff, setStaff] =
    useState<POSStaff | null>(null);

  const [locked, setLocked] =
    useState(true);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const [reason, setReason] =
    useState(
      "အရောင်းစတင်ရန် Staff ID ထည့်သွင်းပါ။"
    );

  const [
    requiredStaffId,
    setRequiredStaffId,
  ] = useState<number | null>(null);

  const requiredStaffRef =
    useRef<number | null>(null);

  const sessionRef =
    useRef<POSStaffSession | null>(null);

  const lockedRef = useRef(true);

  const busyRef = useRef(false);

  const generationRef = useRef(0);

  const deadlineRef = useRef(0);

  const lastActivityRef = useRef(0);

  const lastSentRef = useRef(0);

  const activityPendingRef =
    useRef(false);

  /* ======================================
     KEEP SCREEN AWAKE

     Lock screen အပါအဝင် POS Page
     ဖွင့်ထားစဉ် Screen Wake Lock ရယူရန်
  ====================================== */

  useScreenWakeLock(true);

  const updateRequiredStaffId =
    useCallback((value: number | null) => {
      requiredStaffRef.current = value;

      setRequiredStaffId(value);
    }, []);

  /* ======================================
     APPLY SERVER SESSION
  ====================================== */

  const applySession = useCallback(
    (
      session: POSStaffSession,
      remainingMs: number,
      requestDuration = 0
    ) => {
      sessionRef.current = session;

      const safeRemaining = Math.max(
        0,
        Math.min(
          POS_IDLE_TIMEOUT_MS,
          remainingMs - requestDuration
        )
      );

      deadlineRef.current =
        Date.now() + safeRemaining;

      setStaff(session.staff);
    },
    []
  );

  /* ======================================
     LOCK POS
  ====================================== */

  const lockPOS = useCallback(
    async (message: string) => {
      if (lockedRef.current) return;

      // Lock immediately before network request.
      lockedRef.current = true;

      generationRef.current += 1;

      sessionRef.current = null;

      deadlineRef.current = 0;

      setLocked(true);

      setReason(message);

      setError("");

      busyRef.current = true;

      setBusy(true);

      try {
        const response = await fetch(
          terminalUrl("/api/pos/staff/logout"),
          {
            method: "POST",
            cache: "no-store",
            signal: AbortSignal.timeout(8000),
          }
        );

        if (!response.ok) {
          throw new Error(
            "Staff logout not confirmed"
          );
        }
      } catch {
        // Keep local POS locked even if
        // the network request fails.
        setError(
          "Server Logout ကို အတည်မပြုနိုင်သေးပါ။ Staff ID ပြန်ထည့်၍ Session အသစ်ဖွင့်ပါ။"
        );
      } finally {
        busyRef.current = false;

        setBusy(false);
      }
    },
    []
  );

  /* ======================================
     STAFF LOGIN
  ====================================== */

  const login = useCallback(
    async (staffId: string) => {
      if (
        busyRef.current ||
        !lockedRef.current
      ) {
        return;
      }

      const expected =
        requiredStaffRef.current;

      if (
        expected !== null &&
        Number(staffId) !== expected
      ) {
        setError(
          `မပြီးဆုံးသေးသော အရောင်းအတွက် Staff ID ${expected} ဖြင့် ပြန်ဝင်ပေးပါ။`
        );

        return;
      }

      busyRef.current = true;

      setBusy(true);

      setError("");

      const generation =
        ++generationRef.current;

      const startedAt = Date.now();

      try {
        const response = await fetch(
          terminalUrl("/api/pos/staff/login"),
          {
            method: "POST",

            headers: {
              "Content-Type":
                "application/json",
            },

            cache: "no-store",

            body: JSON.stringify({
              staffId,
            }),

            signal:
              AbortSignal.timeout(12_000),
          }
        );

        const data = await response
          .json()
          .catch(() => null);

        if (
          !response.ok ||
          !data?.ok ||
          !data?.session?.staff
        ) {
          throw new Error(
            data?.message ||
              "Staff Login ဝင်၍ မရပါ။"
          );
        }

        const session =
          data.session as POSStaffSession;

        if (
          session.staff.staffId !==
          Number(staffId)
        ) {
          throw new Error(
            "Staff Session မကိုက်ညီပါ။"
          );
        }

        if (
          generation !==
          generationRef.current
        ) {
          return;
        }

        const serverDuration =
          Date.parse(session.expiresAt) -
          Date.parse(session.lastActivityAt);

        if (
          !Number.isFinite(serverDuration) ||
          serverDuration <=
            Date.now() - startedAt
        ) {
          throw new Error(
            "Staff Session သက်တမ်းကုန်ဆုံးပါပြီ။"
          );
        }

        applySession(
          session,
          serverDuration,
          Date.now() - startedAt
        );

        lastActivityRef.current = Date.now();

        lastSentRef.current = Date.now();

        lockedRef.current = false;

        setLocked(false);
      } catch (error) {
        setError(
          error instanceof Error
            ? error.message
            : "Staff Login Error"
        );
      } finally {
        busyRef.current = false;

        setBusy(false);
      }
    },
    [applySession]
  );

  /* ======================================
     CHECK SERVER SESSION

     GET Request does not extend the session.
  ====================================== */

  const checkSession = useCallback(
    async () => {
      if (lockedRef.current) return;

      if (
        Date.now() >= deadlineRef.current
      ) {
        void lockPOS(
          "Staff Session သက်တမ်းကုန်ဆုံးပါပြီ။"
        );

        return;
      }

      const generation =
        generationRef.current;

      const startedAt = Date.now();

      try {
        const response = await fetch(
          terminalUrl("/api/pos/staff/session"),
          {
            method: "GET",

            cache: "no-store",

            signal:
              AbortSignal.timeout(8000),
          }
        );

        const data =
          (await response.json()) as SessionResponse;

        // Ignore responses from previous sessions.
        if (
          lockedRef.current ||
          generation !==
            generationRef.current
        ) {
          return;
        }

        if (
          !response.ok ||
          !data.ok ||
          !data.authenticated ||
          !data.session ||
          !Number.isFinite(data.remainingMs)
        ) {
          void lockPOS(
            "Staff Session မရှိတော့ပါ။"
          );

          return;
        }

        const current = sessionRef.current;

        // Another tab may have switched staff.
        if (
          !current ||
          current.staff.id !==
            data.session.staff.id ||
          current.loginAt !==
            data.session.loginAt
        ) {
          void lockPOS(
            "Staff Session ပြောင်းလဲသွားပါသည်။"
          );

          return;
        }

        // Do not let an older response overwrite
        // a more recent activity response.
        if (
          activityPendingRef.current || Date.parse(
            data.session.lastActivityAt
          ) <
          Date.parse(
            current.lastActivityAt
          )
        ) {
          return;
        }

        applySession(
          data.session,
          data.remainingMs!,
          Date.now() - startedAt
        );
      } catch {
        if (
          !lockedRef.current &&
          generation ===
            generationRef.current
        ) {
          void lockPOS(
            "Staff Session ကို အတည်မပြုနိုင်ပါ။"
          );
        }
      }
    },
    [applySession, lockPOS]
  );

  /* ======================================
     REPORT REAL USER ACTIVITY
  ====================================== */

  const sendActivity = useCallback(
    async () => {
      if (
        lockedRef.current ||
        activityPendingRef.current
      ) {
        return;
      }

      if (
        lastActivityRef.current <=
        lastSentRef.current
      ) {
        return;
      }

      if (
        Date.now() >= deadlineRef.current
      ) {
        void lockPOS(
          "Staff Session သက်တမ်းကုန်ဆုံးပါပြီ။"
        );

        return;
      }

      activityPendingRef.current = true;

      const generation =
        generationRef.current;

      const startedAt = Date.now();

      lastSentRef.current = startedAt;

      try {
        const response = await fetch(
          terminalUrl("/api/pos/staff/activity"),
          {
            method: "POST",

            cache: "no-store",

            signal:
              AbortSignal.timeout(8000),
          }
        );

        const data =
          (await response.json()) as SessionResponse;

        if (
          lockedRef.current ||
          generation !==
            generationRef.current
        ) {
          return;
        }

        const current = sessionRef.current;

        if (
          !response.ok ||
          !data.ok ||
          !data.session ||
          !Number.isFinite(data.remainingMs) ||
          data.session.staff.id !==
            current?.staff.id ||
          data.session.loginAt !==
            current?.loginAt
        ) {
          void lockPOS(
            "Staff ID ပြန်ထည့်ပေးပါ။"
          );

          return;
        }

        applySession(
          data.session,
          data.remainingMs!,
          Date.now() - startedAt
        );
      } catch {
        if (
          !lockedRef.current &&
          generation ===
            generationRef.current
        ) {
          void lockPOS(
            "Server Connection ပြတ်တောက်နေပါသည်။"
          );
        }
      } finally {
        activityPendingRef.current = false;
      }
    },
    [applySession, lockPOS]
  );

  /* ======================================
     IDLE TIMER AND EVENT LISTENERS
  ====================================== */

  useEffect(() => {
    if (locked) return;

    function handleActivity(event: Event) {
      if (!event.isTrusted || document.visibilityState !== "visible") return;
      if (
        lockedRef.current ||
        Date.now() >= deadlineRef.current ||
        Date.now() - lastActivityRef.current
          >= POS_IDLE_TIMEOUT_MS
      ) {
        // Prevent an expired terminal from
        // accepting the first click or key.
        event.preventDefault();

        event.stopImmediatePropagation();

        void lockPOS(
          "အသုံးမပြုသောကြောင့် POS Lock ဖြစ်သွားပါသည်။"
        );

        return;
      }



      lastActivityRef.current = Date.now();

      if (
        Date.now() - lastSentRef.current
          >= ACTIVITY_THROTTLE_MS
      ) {
        void sendActivity();
      }
    }

    const events = [
      "pointerdown",
      "keydown",
      "wheel",
      "input",
      "touchstart",
      "pointerup",
      "click",
      "touchmove",
    ] as const;

    for (const event of events) {
      window.addEventListener(
        event,
        handleActivity,
        {
          capture: true,
          passive: false,
        }
      );
    }

    const timer = window.setInterval(() => {
      if (lockedRef.current) return;

      const now = Date.now();

      const idle =
        now - lastActivityRef.current;

      if (
        idle >= POS_IDLE_TIMEOUT_MS ||
        now >= deadlineRef.current
      ) {
        void lockPOS(
          "၂ မိနစ် အသုံးမပြုသောကြောင့် POS Lock ဖြစ်သွားပါသည်။"
        );

        return;
      }

      // Flush previously recorded activity.
      // No actual activity = no renewal.
      if (
        lastActivityRef.current >
          lastSentRef.current &&
        now - lastSentRef.current >=
          ACTIVITY_THROTTLE_MS
      ) {
        void sendActivity();
      }
    }, 500);

    const sessionTimer = window.setInterval(
      () => {
        if (
          document.visibilityState ===
          "visible"
        ) {
          void checkSession();
        }
      },
      SESSION_CHECK_INTERVAL_MS
    );

    function handleVisibility() {
      if (
        document.visibilityState === "visible"
      ) {
        void checkSession();
      }
    }

    document.addEventListener(
      "visibilitychange",
      handleVisibility
    );

    window.addEventListener(
      "focus",
      handleVisibility
    );

    return () => {
      window.clearInterval(timer);

      window.clearInterval(sessionTimer);

      for (const event of events) {
        window.removeEventListener(
          event,
          handleActivity,
          true
        );
      }

      document.removeEventListener(
        "visibilitychange",
        handleVisibility
      );

      window.removeEventListener(
        "focus",
        handleVisibility
      );
    };
  }, [
    locked,
    lockPOS,
    sendActivity,
    checkSession,
  ]);

  /* ======================================
     RENDER
  ====================================== */

  return (
    <>
      {/*
        Keep MiniShopPOS mounted when locked.

        Cart / pending checkout state must
        not be destroyed by the lock screen.
      */}

      {staff && (
        <div
          inert={locked}
          aria-hidden={locked}
          className={
            locked
              ? "invisible pointer-events-none h-full min-h-0"
              : "h-full min-h-0 w-full min-w-0"
          }
        >
          {children({
            staff,

            locked,

            onLock: () => {
              void lockPOS(
                "POS ကို Lock လုပ်ထားပါသည်။"
              );
            },

            setRequiredStaffId:
              updateRequiredStaffId,
          })}
        </div>
      )}

      {locked && (
        <POSLockScreen
          busy={busy}
          error={error}
          reason={reason}
          requiredStaffId={requiredStaffId}
          onLogin={login}
        />
      )}
    </>
  );
}