import { Suspense } from "react";

import Image from "next/image";
import Link from "next/link";

import { redirect } from "next/navigation";

import {
  AlertCircle,
  Loader2,
  RefreshCw,
  LayoutDashboard,
} from "lucide-react";

import MiniShopPOS from "@/components/pos/MiniShopPOS";

import {
  getPOSSession,
  loadPOSProducts,
  POSApiError,
} from "@/lib/pos/server";

/* ========================================
   BRAND CONFIGURATION
======================================== */

const BRAND_LOGO = "/bg_darkmode.png";

/* ========================================
   POS BRAND LOGO
======================================== */

function POSBrandLogo() {
  return (
    <div
      className="
        relative size-24 shrink-0
        overflow-hidden rounded-[24px]
        shadow-lg
        sm:size-28
      "
    >
      <Image
        src={BRAND_LOGO}
        alt="Binhlaig Logo"
        fill
        sizes="112px"
        draggable={false}
        className="
          select-none
          object-contain
        "
      />
    </div>
  );
}

/* ========================================
   POS CONTENT
======================================== */

async function POSContent() {
  try {
    /* ====================================
       OWNER SESSION VALIDATION
    ==================================== */

    const { token, user } =
      await getPOSSession();

    /* ====================================
       LOAD PRODUCTS
    ==================================== */

    const products =
      await loadPOSProducts(token);

    /* ====================================
       POS REGISTER
    ==================================== */

    return (
      <MiniShopPOS
        initialProducts={products}
        cashierName={user.name}
      />
    );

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

    const message =
      error instanceof Error
        ? error.message
        : "POS Register ဖွင့်၍ မရပါ။";

    const code =
      error instanceof POSApiError
        ? error.code
        : "POS_CONNECTION_ERROR";

    const status =
      error instanceof POSApiError
        ? error.status
        : 500;

    /* ====================================
       ERROR LOG
    ==================================== */

    if (
      process.env.NODE_ENV ===
      "development"
    ) {
      console.error(
        "[POS Page Error]",
        {
          code,
          status,
          message,
        }
      );
    }

    /* ====================================
       CONNECTION ERROR SCREEN
    ==================================== */

    return (
      <div
        className="
          flex h-full min-h-0
          w-full min-w-0
          items-center justify-center
          overflow-y-auto p-4
          bg-neutral-50
          dark:bg-neutral-950
        "
      >
        <div
          className="
            w-full max-w-md
            space-y-5 rounded-2xl
            bg-white p-6
            text-center shadow-sm
            dark:bg-neutral-900
            sm:p-8
          "
        >

          {/* BRAND LOGO */}

          <div className="flex justify-center">
            <POSBrandLogo />
          </div>

          {/* BRAND NAME */}

          <div>
            <h1 className="text-xl font-bold">
              Binhlaig{" "}

              <span className="text-blue-600 dark:text-blue-400">
                POS
              </span>
            </h1>

            <p className="mt-1 text-xs text-neutral-500">
              Retail Register
            </p>
          </div>

          {/* ERROR ICON */}

          <div
            className="
              mx-auto flex size-14
              items-center justify-center
              rounded-full
              bg-red-500/10
              text-red-500
            "
          >
            <AlertCircle size={28} />
          </div>

          {/* ERROR TITLE */}

          <h2 className="text-lg font-semibold">
            {status === 403
              ? "POS Access Denied"
              : "POS Connection Error"}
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
                break-words
                text-sm leading-relaxed
                text-red-500
              "
            >
              {status >= 500 &&
              process.env.NODE_ENV !== "development"
                ? "POS Server နှင့် ချိတ်ဆက်၍ မရပါ။ ပြန်လည်စမ်းသပ်ပေးပါ။"
                : message}
            </p>

            {process.env.NODE_ENV ===
              "development" && (
              <div
                className="
                  space-y-1
                  break-all font-mono
                  text-[10px]
                  text-neutral-500
                "
              >
                <p>HTTP: {status}</p>

                <p>Code: {code}</p>
              </div>
            )}
          </div>

          {/* ACTION BUTTONS */}

          <div className="grid grid-cols-2 gap-3">

            {/* RETRY */}

            <a
              href="/dashboard/pos"
              className="
                flex min-h-12
                touch-manipulation
                items-center justify-center
                gap-2 rounded-xl
                bg-blue-600 px-3
                text-sm font-semibold
                text-white
                transition-colors
                hover:bg-blue-700
                active:scale-95
              "
            >
              <RefreshCw size={17} />

              Retry
            </a>

            {/* DASHBOARD */}

            <Link
              href="/dashboard"
              className="
                flex min-h-12
                touch-manipulation
                items-center justify-center
                gap-2 rounded-xl
                bg-neutral-100 px-3
                text-sm font-semibold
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

          <p className="text-[10px] text-neutral-400">
            Binhlaig Shop · Point of Sale
          </p>
        </div>
      </div>
    );
  }
}

/* ========================================
   POS LOADING SCREEN
======================================== */

function POSLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="
        relative flex h-full
        min-h-0 w-full min-w-0
        flex-col items-center
        justify-center overflow-hidden
        bg-neutral-50 p-6
        dark:bg-neutral-950
      "
    >

      {/* BACKGROUND GLOW */}

      <div
        aria-hidden="true"
        className="
          pointer-events-none
          absolute left-1/2 top-1/2
          size-72
          -translate-x-1/2
          -translate-y-1/2
          rounded-full
          bg-blue-500/10
          blur-[90px]
          dark:bg-blue-500/15
        "
      />

      {/* LOADING CONTENT */}

      <div
        className="
          relative z-10
          flex flex-col items-center
          gap-5
        "
      >

        {/* BINHLAIG LOGO */}

        <div className="relative">

          <div
            aria-hidden="true"
            className="
              absolute -inset-2
              rounded-[30px]
              bg-blue-500/20
              blur-xl
              motion-safe:animate-pulse
            "
          />

          <POSBrandLogo />

        </div>

        {/* BRAND NAME */}

        <div className="space-y-2 text-center">

          <h2
            className="
              text-2xl font-bold
              tracking-tight
              sm:text-3xl
            "
          >
            Binhlaig{" "}

            <span className="text-blue-600 dark:text-blue-400">
              POS
            </span>
          </h2>

          <p className="text-xs text-neutral-500">
            Retail Register
          </p>

        </div>

        {/* LOADING INDICATOR */}

        <div
          className="
            mt-2 flex
            items-center gap-2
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
            Loading POS Register...
          </span>
        </div>

        <p className="text-xs text-neutral-400">
          အရောင်းစနစ် ဖွင့်လှစ်နေပါသည်။
        </p>

        {/* LOADING PROGRESS ANIMATION */}

        <div
          aria-hidden="true"
          className="
            h-1 w-48
            overflow-hidden rounded-full
            bg-neutral-200
            dark:bg-neutral-800
          "
        >
          <div
            className="
              h-full w-full rounded-full
              bg-gradient-to-r
              from-blue-500
              via-cyan-400
              to-amber-400
              motion-safe:animate-pulse
            "
          />
        </div>

      </div>

      {/* FOOTER */}

      <p
        className="
          absolute bottom-6
          text-[10px] tracking-wider
          text-neutral-400
        "
      >
        BINHLAIG SHOP · POINT OF SALE
      </p>

    </div>
  );
}

/* ========================================
   POS PAGE
======================================== */

export default function POSPage() {
  return (
    <Suspense fallback={<POSLoading />}>
      <POSContent />
    </Suspense>
  );
}