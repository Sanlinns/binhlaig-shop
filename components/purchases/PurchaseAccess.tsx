import "server-only";

import { redirect } from "next/navigation";

import Link from "next/link";
import Image from "next/image";

import type { ReactNode } from "react";

import {
  Loader2,
  ShieldAlert,
  LayoutDashboard,
  RefreshCw,
  AlertCircle,
} from "lucide-react";

import {
  requirePurchaseSession,
} from "@/lib/purchases/server";

import {
  POSApiError,
} from "@/lib/pos/server";

/* ========================================
   CONFIGURATION
======================================== */

const BRAND_LOGO = "/bg_darkmode.png";

/* ========================================
   TYPES
======================================== */

type PurchaseSession = Awaited<
  ReturnType<typeof requirePurchaseSession>
>;

type Props = {
  children: (
    session: PurchaseSession
  ) => ReactNode;
};

/* ========================================
   PURCHASE ACCESS
======================================== */

export default async function PurchaseAccess({
  children,
}: Props) {

  let session: PurchaseSession;

  try {

    /* ====================================
       SESSION & PERMISSION VALIDATION
    ==================================== */

    session =
      await requirePurchaseSession();

  } catch (error) {

    /* ====================================
       SESSION EXPIRED
    ==================================== */

    if (
      error instanceof POSApiError &&
      error.status === 401
    ) {
      redirect("/sign-in");
    }

    /* ====================================
       ERROR INFORMATION
    ==================================== */

    const status =
      error instanceof POSApiError
        ? error.status
        : 500;

    const code =
      error instanceof POSApiError
        ? error.code
        : "PURCHASE_ACCESS_ERROR";

    const denied = status === 403;

    const message =
      error instanceof POSApiError &&
      status < 500
        ? error.message
        : "ဝယ်စာရင်းစနစ်နှင့် ချိတ်ဆက်၍ မရပါ။ ပြန်လည်စမ်းသပ်ပေးပါ။";

    /* ====================================
       DEVELOPMENT LOG
    ==================================== */

    if (
      process.env.NODE_ENV ===
      "development"
    ) {
      console.error(
        "[Purchase Access Error]",
        {
          status,
          code,
          message:
            error instanceof Error
              ? error.message
              : "Unknown Error",
        }
      );
    }

    /* ====================================
       ACCESS ERROR SCREEN
    ==================================== */

    return (
      <main
        className="
          flex min-h-[60dvh]
          w-full min-w-0
          items-center justify-center
          p-4 sm:p-6
        "
      >
        <section
          className="
            w-full max-w-md
            space-y-5
            rounded-2xl
            bg-white p-6
            text-center
            shadow-sm
            ring-1 ring-black/5
            dark:bg-neutral-900
            dark:ring-white/10
            sm:p-8
          "
        >

          {/* BRAND LOGO */}

          <div className="flex justify-center">
            <Image
              src={BRAND_LOGO}
              alt="Binhlaig Logo"
              width={88}
              height={88}
              draggable={false}
              className="
                rounded-2xl
                object-contain
                select-none
              "
            />
          </div>

          {/* BRAND TITLE */}

          <div>
            <h1 className="text-xl font-bold">
              Binhlaig{" "}
              <span className="text-blue-600 dark:text-blue-400">
                Purchase
              </span>
            </h1>

            <p className="mt-1 text-xs text-neutral-500">
              Purchase Management System
            </p>
          </div>

          {/* ERROR ICON */}

          <div
            className="
              mx-auto grid size-16
              place-items-center
              rounded-full
              bg-red-500/10
              text-red-500
            "
          >
            {denied ? (
              <ShieldAlert size={32} />
            ) : (
              <AlertCircle size={32} />
            )}
          </div>

          {/* ERROR TITLE */}

          <h2
            className="
              text-lg font-semibold
              text-neutral-900
              dark:text-white
            "
          >
            {denied
              ? "Purchase Access Denied"
              : "Purchase Connection Error"}
          </h2>

          {/* ERROR MESSAGE */}

          <div
            role="alert"
            className="
              space-y-2 rounded-xl
              bg-red-500/5 p-4
              text-left
            "
          >
            <p
              className="
                whitespace-pre-wrap
                break-words
                text-sm leading-relaxed
                text-red-600
                dark:text-red-400
              "
            >
              {message}
            </p>

            {process.env.NODE_ENV ===
              "development" && (
              <div
                className="
                  space-y-1
                  break-all
                  font-mono text-[10px]
                  text-neutral-500
                "
              >
                <p>HTTP: {status}</p>

                <p>
                  Code: {code || "UNKNOWN"}
                </p>
              </div>
            )}
          </div>

          {/* ACTION BUTTONS */}

          <div
            className={`
              grid gap-3
              ${
                denied
                  ? "grid-cols-1"
                  : "grid-cols-2"
              }
            `}
          >

            {!denied && (
              <a
                href="/dashboard/purchases"
                className="
                  flex min-h-12
                  touch-manipulation
                  items-center
                  justify-center gap-2
                  rounded-xl
                  bg-blue-600
                  px-3 text-sm
                  font-semibold text-white
                  transition-colors
                  hover:bg-blue-700
                  active:scale-95
                "
              >
                <RefreshCw size={17} />

                Retry
              </a>
            )}

            <Link
              href="/dashboard"
              className="
                flex min-h-12
                touch-manipulation
                items-center
                justify-center gap-2
                rounded-xl
                bg-neutral-100
                px-3 text-sm
                font-semibold
                transition-colors
                hover:bg-neutral-200
                active:scale-95
                dark:bg-white/10
                dark:hover:bg-white/15
              "
            >
              <LayoutDashboard size={17} />

              Dashboard
            </Link>
          </div>

          {/* FOOTER */}

          <p
            className="
              text-[10px]
              tracking-wider
              text-neutral-400
            "
          >
            BINHLAIG SHOP · PURCHASE MANAGEMENT
          </p>

        </section>
      </main>
    );
  }

  /* ======================================
     ACCESS GRANTED
  ====================================== */

  return children(session);
}

/* ========================================
   PURCHASE LOADING SCREEN
======================================== */

export function PurchaseLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="
        relative flex
        min-h-[60dvh]
        w-full min-w-0
        flex-col items-center
        justify-center
        overflow-hidden p-6
      "
    >

      {/* BACKGROUND GLOW */}

      <div
        aria-hidden="true"
        className="
          pointer-events-none
          absolute left-1/2 top-1/2
          size-64
          -translate-x-1/2
          -translate-y-1/2
          rounded-full
          bg-blue-500/10
          blur-[90px]
          dark:bg-blue-500/20
        "
      />

      {/* LOADING CONTENT */}

      <div
        className="
          relative z-10
          flex flex-col
          items-center gap-5
        "
      >

        {/* BRAND LOGO */}

        <div className="relative">

          <div
            aria-hidden="true"
            className="
              absolute -inset-2
              rounded-3xl
              bg-blue-500/20
              blur-xl
              motion-safe:animate-pulse
            "
          />

          <Image
            src={BRAND_LOGO}
            alt="Binhlaig Logo"
            width={96}
            height={96}
            draggable={false}
            className="
              relative rounded-2xl
              object-contain
              select-none
            "
          />

        </div>

        {/* TITLE */}

        <div className="space-y-2 text-center">
          <h2
            className="
              text-2xl font-bold
              tracking-tight
            "
          >
            Binhlaig{" "}

            <span className="text-blue-600 dark:text-blue-400">
              Purchase
            </span>
          </h2>

          <p
            className="
              text-xs text-neutral-500
              dark:text-neutral-400
            "
          >
            Purchase Management System
          </p>
        </div>

        {/* LOADING SPINNER */}

        <div
          className="
            flex items-center gap-2
            text-blue-600
            dark:text-blue-400
          "
        >
          <Loader2
            aria-hidden="true"
            className="
              size-5
              motion-safe:animate-spin
            "
          />

          <span className="text-sm font-medium">
            Loading Purchase Management...
          </span>
        </div>

        <p className="text-xs text-neutral-400">
          ဝယ်ယူစာရင်းစနစ် ဖွင့်လှစ်နေပါသည်။
        </p>

        {/* LOADING BAR */}

        <div
          aria-hidden="true"
          className="
            h-1 w-48
            overflow-hidden
            rounded-full
            bg-neutral-200
            dark:bg-neutral-800
          "
        >
          <div
            className="
              h-full w-full
              rounded-full
              bg-linear-to-r
              from-blue-600
              via-cyan-400
              to-amber-400
              motion-safe:animate-pulse
            "
          />
        </div>

      </div>

    </div>
  );
}