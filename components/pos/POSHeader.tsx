"use client";

import BinhlaigLogo from "@/components/branding/BinhlaigLogo";
import {
  useEffect,
  useState,
} from "react";

import { useTheme } from "next-themes";

import {
  UserRound,
  LockKeyhole,
  Maximize,
  Minimize,
  Wifi,
  WifiOff,
  Timer,
  Sun,
  Moon,
} from "lucide-react";

import type {
  POSStaff,
} from "@/lib/pos/staff-types";

/* ========================================
   CONFIGURATION
======================================== */

/* ========================================
   TYPES
======================================== */

type Props = {
  staff: POSStaff;
  onLock: () => void;
};

/* ========================================
   COMMON STYLES
======================================== */

const actionClass = `
  flex min-h-12 min-w-12
  touch-manipulation
  items-center justify-center
  gap-2 rounded-xl px-3
  text-sm font-semibold
  bg-bl-accent text-bl-ink
  hover:bg-bl-blue/20
  active:scale-95
  transition-all
`;

/* ========================================
   POS HEADER
======================================== */

export default function POSHeader({
  staff,
  onLock,
}: Props) {
  const { resolvedTheme, setTheme } = useTheme();
  const [online, setOnline] =
    useState<boolean | null>(null);

  const [fullscreen, setFullscreen] =
    useState(false);

  const [
    fullscreenSupported,
    setFullscreenSupported,
  ] = useState(false);

  const [screenError, setScreenError] =
    useState("");

  const [failedImage, setFailedImage] =
    useState<string | null>(null);

  /* ======================================
     STAFF PROFILE IMAGE
  ====================================== */

  const staffImage =
    staff.imageUrl?.trim() || null;

  const showStaffImage =
    Boolean(staffImage) &&
    failedImage !== staffImage;

  /* ======================================
     NETWORK & FULLSCREEN
  ====================================== */

  useEffect(() => {
    function updateNetwork() {
      setOnline(navigator.onLine);
    }

    function updateFullscreen() {
      setFullscreen(
        Boolean(document.fullscreenElement)
      );
    }

    setFullscreenSupported(
      Boolean(document.fullscreenEnabled) &&
      typeof document.documentElement
        .requestFullscreen === "function"
    );

    updateNetwork();

    updateFullscreen();

    window.addEventListener(
      "online",
      updateNetwork
    );

    window.addEventListener(
      "offline",
      updateNetwork
    );

    document.addEventListener(
      "fullscreenchange",
      updateFullscreen
    );

    return () => {
      window.removeEventListener(
        "online",
        updateNetwork
      );

      window.removeEventListener(
        "offline",
        updateNetwork
      );

      document.removeEventListener(
        "fullscreenchange",
        updateFullscreen
      );
    };
  }, []);

  /* ======================================
     TOGGLE FULLSCREEN
  ====================================== */

  async function toggleFullscreen() {
    setScreenError("");

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();

        return;
      }

      await document.documentElement
        .requestFullscreen();

    } catch {
      setScreenError(
        "ဒီ Browser မှာ Full-screen ဖွင့်၍ မရပါ။"
      );
    }
  }

  /* ======================================
     RENDER
  ====================================== */

  return (
    <header
      className="
        shrink-0 space-y-2
        rounded-2xl bl-panel p-3
        print:hidden
      "
    >
      <div
        className="
          flex flex-wrap items-center
          justify-between gap-3
        "
      >
        {/* =================================
            BINHLAIG BRAND LOGO
        ================================= */}

        <div className="flex shrink-0 items-center gap-3">

          <div
            className="
              relative
              size-12 shrink-0
              overflow-hidden
              rounded-xl
              shadow-sm
              sm:size-14
            "
          >
            <BinhlaigLogo
              alt="Binhlaig Logo"
              fill
              sizes="56px"
              draggable={false}
              className="
                select-none
                object-contain
              "
            />
          </div>

          {/* BRAND TEXT */}

          <div className="min-w-0">

            <h1
              className="
                whitespace-nowrap
                text-base font-bold
                tracking-tight
                text-neutral-950
                dark:text-white
              "
            >
              Binhlaig{" "}

              <span className="text-blue-600 dark:text-blue-400">
                POS
              </span>
            </h1>

            <p
              className="
                mt-0.5
                whitespace-nowrap
                text-xs
                text-neutral-500
                dark:text-neutral-400
              "
            >
              ငွေရှင်းစက်
            </p>

          </div>
        </div>

        {/* =================================
            CONNECTION STATUS
        ================================= */}

        <div
          className="
            hidden items-center gap-4
            md:flex
          "
        >
          {/* NETWORK STATUS */}

          <div
            className={`
              flex items-center gap-2
              text-xs font-medium
              ${
                online === true
                  ? "text-emerald-600 dark:text-emerald-400"
                  : online === false
                    ? "text-red-500"
                    : "text-neutral-500"
              }
            `}
          >
            {online === false ? (
              <WifiOff size={17} />
            ) : (
              <Wifi size={17} />
            )}

            {online === null
              ? "စစ်ဆေးနေသည်..."
              : online
                ? "လိုင်းချိတ်ဆက်ထားသည်"
                : "လိုင်းပြတ်နေသည်"}
          </div>

          {/* AUTO LOCK STATUS */}

          <div
            className="
              flex items-center gap-2
              text-xs text-neutral-500
              dark:text-neutral-400
            "
          >
            <Timer size={17} />

            ၂ မိနစ် မသုံးလျှင် လော့ခ်ချမည်
          </div>
        </div>

        {/* =================================
            STAFF PROFILE & ACTIONS
        ================================= */}

        <div
          className="
            flex min-w-0 items-center
            gap-2 sm:gap-3
          "
        >
          {/* =================================
              STAFF PROFILE
          ================================= */}

          <div
            className="
              flex min-w-0
              items-center gap-2
            "
          >
            <div className="relative shrink-0">

              {/* STAFF IMAGE */}

              <div
                className="
                  flex size-11 shrink-0
                  items-center justify-center
                  overflow-hidden rounded-full
                  bg-blue-500/10
                  text-blue-600
                  ring-2 ring-blue-500/15
                  dark:text-blue-400
                "
              >
                {showStaffImage && staffImage ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    key={`${staff.id}:${staffImage}`}
                    src={staffImage}
                    alt={staff.fullName}
                    draggable={false}
                    onError={() => {
                      setFailedImage(staffImage);
                    }}
                    className="
                      h-full w-full
                      select-none
                      object-cover
                      object-center
                    "
                  />
                ) : (
                  <UserRound size={23} />
                )}
              </div>

              {/* ACTIVE SESSION INDICATOR */}

              <span
                title="Staff session unlocked"
                className="
                  absolute bottom-0 right-0
                  size-3 rounded-full
                  border-2 border-white
                  bg-emerald-500
                  dark:border-neutral-900
                "
              />
            </div>

            {/* STAFF INFORMATION */}

            <div className="min-w-0">
              <p
                title={staff.fullName}
                className="
                  max-w-40 truncate
                  text-sm font-semibold
                "
              >
                {staff.fullName}
              </p>

              <p
                className="
                  truncate text-xs
                  text-neutral-500
                  dark:text-neutral-400
                "
              >
                ID: {staff.staffId}

                {" · "}

                {staff.role}
              </p>
            </div>
          </div>

          <button type="button" aria-label="အလင်း / အမှောင် ပြောင်းရန်"
            className={actionClass}
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
            <Moon size={20} className="dark:hidden" aria-hidden="true"/>
            <Sun size={20} className="hidden dark:block" aria-hidden="true"/>
          </button>

          {/* =================================
              FULLSCREEN BUTTON
          ================================= */}

          {fullscreenSupported && (
            <button
              type="button"
              onClick={() => {
                void toggleFullscreen();
              }}
              title={
                fullscreen
                  ? "Exit Full Screen"
                  : "Full Screen"
              }
              aria-label={
                fullscreen
                  ? "Exit Full Screen"
                  : "Full Screen"
              }
              aria-pressed={fullscreen}
              className={actionClass}
            >
              {fullscreen ? (
                <Minimize size={20} />
              ) : (
                <Maximize size={20} />
              )}
            </button>
          )}

          {/* =================================
              LOCK POS BUTTON
          ================================= */}

          <button
            type="button"
            onClick={onLock}
            title="Lock POS"
            aria-label="Lock POS"
            className="
              flex min-h-12 min-w-12
              touch-manipulation
              items-center justify-center
              gap-2 rounded-xl px-3
              bg-amber-500/10
              text-sm font-semibold
              text-amber-600
              transition-all
              hover:bg-amber-500/20
              active:scale-95
              dark:text-amber-400
            "
          >
            <LockKeyhole size={20} />

            <span className="hidden sm:inline">
              လော့ခ်ချရန်
            </span>
          </button>

        </div>
      </div>

      {/* =================================
          FULLSCREEN ERROR
      ================================= */}

      {screenError && (
        <p
          role="alert"
          className="
            rounded-lg
            bg-amber-500/10
            px-3 py-2
            text-xs text-amber-600
            dark:text-amber-400
          "
        >
          {screenError}
        </p>
      )}
    </header>
  );
} 