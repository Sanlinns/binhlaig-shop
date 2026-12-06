import { Suspense } from "react";
import { redirect } from "next/navigation";

import Link from "next/link";

import SalesDashboard from "@/components/sales/SalesDashboard";

import { loadSales } from "@/lib/sales/server";
import { POSApiError } from "@/lib/pos/server";

async function SalesContent() {
  try {
    const data = await loadSales();

    return (
      <SalesDashboard
        initialData={data}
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
      <div className="p-6">
        <div className="space-y-3 rounded-2xl bg-red-500/10 p-5 text-sm text-red-600 dark:text-red-400">
          <h2 className="font-semibold">
            Sales Page Error
          </h2>

          <p>
            {error instanceof Error
              ? error.message
              : "အရောင်းစာရင်း ဖွင့်၍ မရပါ။"}
          </p>

          {error instanceof POSApiError && (
            <div className="space-y-1 font-mono text-xs">
              <p>HTTP Status: {error.status}</p>

              <p>
                Error Code: {error.code || "UNKNOWN"}
              </p>
            </div>
          )}

          <Link
            href="/dashboard/pos"
            className="inline-flex rounded-lg bg-red-500/10 px-4 py-2 font-medium"
          >
            Back to POS Register
          </Link>
        </div>
      </div>
    );
  }
}

function SalesLoading() {
  return (
    <div className="space-y-5 p-5">
      <div className="h-12 w-64 animate-pulse rounded-xl bg-neutral-200 dark:bg-neutral-800" />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-36 animate-pulse rounded-2xl bg-neutral-200/70 dark:bg-neutral-800/70"
          />
        ))}
      </div>

      <div className="h-16 animate-pulse rounded-2xl bg-neutral-200/70 dark:bg-neutral-800/70" />

      <div className="h-96 animate-pulse rounded-2xl bg-neutral-200/70 dark:bg-neutral-800/70" />

      <p className="text-center text-xs text-neutral-500">
        Loading Sales Records...
      </p>
    </div>
  );
}

export default function SalesPage() {
  return (
    <Suspense fallback={<SalesLoading />}>
      <SalesContent />
    </Suspense>
  );
}