import { Suspense } from "react";
import { redirect } from "next/navigation";

import StockInForm from
  "@/components/inventory/StockInForm";

import {
  loadInventory,
} from "@/lib/inventory/server";

import {
  POSApiError,
} from "@/lib/pos/server";

async function StockInContent() {
  try {
    const inventory =
      await loadInventory();

    return (
      <StockInForm
        initialData={inventory}
      />
    );

  } catch (error) {
    if (
      error instanceof POSApiError &&
      error.status === 401
    ) {
      redirect("/sign-in");
    }

    return (
      <div className="p-4 sm:p-6">
        <div
          role="alert"
          className="
            rounded-xl bg-red-500/10
            p-5 text-sm text-red-600
            dark:text-red-300
          "
        >
          <h2 className="font-semibold">
            Stock In Error
          </h2>

          <p className="mt-2">
            {error instanceof Error
              ? error.message
              : "Stock In Page ဖွင့်၍ မရပါ။"}
          </p>

          {error instanceof POSApiError && (
            <p className="mt-2 text-xs">
              HTTP {error.status}
              {error.code
                ? ` | ${error.code}`
                : ""}
            </p>
          )}
        </div>
      </div>
    );
  }
}

function StockInLoading() {
  return (
    <div
      role="status"
      className="
        flex min-h-[60vh]
        items-center justify-center
      "
    >
      <div className="space-y-3 text-center">
        <div
          className="
            mx-auto size-9 animate-spin
            rounded-full border-2
            border-blue-600
            border-t-transparent
          "
        />

        <p className="text-sm text-neutral-500">
          Loading Stock In...
        </p>
      </div>
    </div>
  );
}

export default function StockInPage() {
  return (
    <Suspense fallback={<StockInLoading />}>
      <StockInContent />
    </Suspense>
  );
}