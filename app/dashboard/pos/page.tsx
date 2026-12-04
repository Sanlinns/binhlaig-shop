import { Suspense } from "react";
import { redirect } from "next/navigation";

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

    return (
      <div className="p-6">
        <div className="rounded-xl bg-red-500/10 p-5 text-sm text-red-600 dark:text-red-300">
          {error instanceof Error
            ? error.message
            : "POS Register ဖွင့်၍ မရပါ။"}
        </div>
      </div>
    );
  }
}

export default function POSPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="space-y-3 text-center">
            <div className="mx-auto size-9 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />

            <p className="text-sm text-neutral-500">
              Loading POS Register...
            </p>
          </div>
        </div>
      }
    >
      <POSContent />
    </Suspense>
  );
}