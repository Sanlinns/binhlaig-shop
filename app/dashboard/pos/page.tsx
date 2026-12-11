import { Suspense } from "react";

import { redirect } from "next/navigation";

import {
  AlertCircle,
  Loader2,
} from "lucide-react";

import Link from "next/link";

import MiniShopPOS from "@/components/pos/MiniShopPOS";

import {
  getPOSSession,
  loadPOSProducts,
  POSApiError,
} from "@/lib/pos/server";

async function POSContent() {
  try {
    const { token, user } =
      await getPOSSession();

    const products =
      await loadPOSProducts(token);

    return (
      <MiniShopPOS
        initialProducts={products}
        cashierName={user.name}
      />
    );
  } catch (error) {
    if (
      error instanceof POSApiError &&
      error.status === 401
    ) {
      redirect("/sign-in");
    }

    const message =
      error instanceof Error
        ? error.message
        : "POS Register ဖွင့်၍ မရပါ။";

    return (
      <div
        className="
          flex h-full min-h-0
          items-center justify-center
          p-4
        "
      >
        <div
          className="
            w-full max-w-md
            space-y-5 rounded-2xl
            bg-white p-6
            text-center shadow-sm
            dark:bg-neutral-900
          "
        >
          <AlertCircle
            className="mx-auto size-12 text-red-500"
          />

          <h2 className="text-xl font-semibold">
            POS Connection Error
          </h2>

          <p
            role="alert"
            className="
              break-words
              text-sm text-red-500
            "
          >
            {message}
          </p>

          <div className="grid grid-cols-2 gap-3">
            <a
              href="/dashboard/pos"
              className="
                flex min-h-12
                items-center justify-center
                rounded-xl bg-blue-600
                text-sm font-semibold
                text-white
              "
            >
              Retry
            </a>

            <Link
              href="/dashboard"
              className="
                flex min-h-12
                items-center justify-center
                rounded-xl bg-neutral-100
                text-sm font-semibold
                dark:bg-white/10
              "
            >
              Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }
}

function POSLoading() {
  return (
    <div
      role="status"
      className="
        flex h-full min-h-0
        flex-col items-center
        justify-center gap-4
      "
    >
      <div
        className="
          flex size-20
          items-center justify-center
          rounded-2xl
          bg-blue-500/10
        "
      >
        <Loader2
          className="
            size-10 animate-spin
            text-blue-600
            dark:text-blue-400
          "
        />
      </div>

      <div className="space-y-2 text-center">
        <h2 className="text-xl font-bold">
          Binhlaig POS
        </h2>

        <p className="text-sm text-neutral-500">
          Loading POS Register...
        </p>
      </div>
    </div>
  );
}

export default function POSPage() {
  return (
    <Suspense fallback={<POSLoading />}>
      <POSContent />
    </Suspense>
  );
}