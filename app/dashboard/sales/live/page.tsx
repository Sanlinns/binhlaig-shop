import { Suspense } from "react";
import { redirect } from "next/navigation";

import LiveSalesDashboard from
  "@/components/sales/live/LiveSalesDashboard";

import { loadSales } from "@/lib/sales/server";

import { POSApiError } from "@/lib/pos/server";

async function LiveSalesContent() {
  try {
    const data = await loadSales();

    return (
      <LiveSalesDashboard
        initialData={data}
        initialTime={new Date().toISOString()}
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
      <div className="p-4">
        <div className="rounded-xl bg-red-500/10 p-4 text-xs text-red-500">
          <p className="font-semibold">
            Live Sales Error
          </p>

          <p className="mt-2">
            {error instanceof Error
              ? error.message
              : "Live Sales ဖွင့်၍ မရပါ။"}
          </p>

          {error instanceof POSApiError && (
            <p className="mt-2 font-mono text-[10px]">
              HTTP {error.status}
              {" | "}
              {error.code || "UNKNOWN"}
            </p>
          )}
        </div>
      </div>
    );
  }
}

function LiveSalesLoading() {
  return (
    <div className="space-y-3 p-3">
      <div className="h-8 w-56 animate-pulse rounded-lg bg-neutral-200 dark:bg-neutral-800" />

      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map(
          (_, index) => (
            <div
              key={index}
              className="h-20 animate-pulse rounded-xl bg-neutral-200/70 dark:bg-neutral-800/70"
            />
          )
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="h-72 animate-pulse rounded-xl bg-neutral-200/70 dark:bg-neutral-800/70 lg:col-span-2" />

        <div className="h-72 animate-pulse rounded-xl bg-neutral-200/70 dark:bg-neutral-800/70" />
      </div>

      <div className="h-64 animate-pulse rounded-xl bg-neutral-200/70 dark:bg-neutral-800/70" />
    </div>
  );
}

export default function LiveSalesPage() {
  return (
    <Suspense fallback={<LiveSalesLoading />}>
      <LiveSalesContent />
    </Suspense>
  );
}