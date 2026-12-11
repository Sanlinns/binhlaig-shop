"use client";

import {
  useEffect,
  useState,
} from "react";

import {
  Store,
  UserRound,
  LockKeyhole,
  Maximize,
  Minimize,
  Wifi,
  WifiOff,
  Timer,
} from "lucide-react";

import type {
  POSStaff,
} from "@/lib/pos/staff-types";

type Props = {
  staff: POSStaff;
  onLock: () => void;
};

const actionClass = `
  flex min-h-12 min-w-12
  touch-manipulation
  items-center justify-center
  gap-2 rounded-xl px-3
  text-sm font-semibold
  bg-neutral-100
  hover:bg-neutral-200
  dark:bg-white/5
  dark:hover:bg-white/10
  active:scale-95
`;

export default function POSHeader({
  staff,
  onLock,
}: Props) {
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
      document.fullscreenEnabled &&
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

  return (
    <header
      className="
        shrink-0 space-y-2
        rounded-xl bg-white
        p-3 ring-1 ring-black/5
        dark:bg-neutral-900
        dark:ring-white/10
        print:hidden
      "
    >
      <div
        className="
          flex flex-wrap items-center
          justify-between gap-3
        "
      >
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div
            className="
              grid size-11 shrink-0
              place-items-center
              rounded-xl bg-blue-600
              text-white
            "
          >
            <Store size={24} />
          </div>

          <div>
            <h1 className="text-base font-bold">
              Binhlaig POS
            </h1>

            <p className="text-xs text-neutral-500">
              Retail Register
            </p>
          </div>
        </div>

        {/* Connection Status */}
        <div
          className="
            hidden items-center gap-4
            md:flex
          "
        >
          <div
            className={`
              flex items-center gap-2
              text-xs font-medium
              ${
                online === true
                  ? "text-emerald-600"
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
              ? "Checking..."
              : online
                ? "Network Online"
                : "Offline"}
          </div>

          <div
            className="
              flex items-center gap-2
              text-xs text-neutral-500
            "
          >
            <Timer size={17} />

            Auto Lock 2 min
          </div>
        </div>

        {/* Staff Profile & Actions */}
        <div
          className="
            flex min-w-0 items-center
            gap-2 sm:gap-3
          "
        >
          <div
            className="
              flex min-w-0
              items-center gap-2
            "
          >
            <div
              className="
                flex size-10 shrink-0
                items-center justify-center
                overflow-hidden rounded-full
                bg-blue-500/10
                text-blue-600
              "
            >
              {staff.imageUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={staff.imageUrl}
                  alt=""
                  draggable={false}
                  className="
                    h-full w-full object-cover
                  "
                />
              ) : (
                <UserRound size={22} />
              )}
            </div>

            <div className="min-w-0">
              <p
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
                "
              >
                ID: {staff.staffId}
                {" · "}
                {staff.role}
              </p>
            </div>
          </div>

          {fullscreenSupported && (
            <button
              type="button"
              onClick={() => {
                void toggleFullscreen();
              }}
              aria-label={
                fullscreen
                  ? "Exit Full Screen"
                  : "Full Screen"
              }
              className={actionClass}
            >
              {fullscreen ? (
                <Minimize size={20} />
              ) : (
                <Maximize size={20} />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onLock}
            className={`
              ${actionClass}
              bg-amber-500/10
              text-amber-600
              dark:text-amber-400
            `}
          >
            <LockKeyhole size={20} />

            <span className="hidden sm:inline">
              Lock POS
            </span>
          </button>
        </div>
      </div>

      {screenError && (
        <p
          role="alert"
          className="text-xs text-amber-600"
        >
          {screenError}
        </p>
      )}
    </header>
  );
}