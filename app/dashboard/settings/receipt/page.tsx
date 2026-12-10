import { Suspense } from "react";

import { redirect } from "next/navigation";

import ReceiptSettings from
  "@/components/settings/receipt/ReceiptSettings";

import { loadReceiptSettings } from
  "@/lib/receipt-settings/server";

import { POSApiError } from "@/lib/pos/server";

async function ReceiptSettingsContent() {
  try {
    const settings = await loadReceiptSettings();

    return (
      <ReceiptSettings
        initialSettings={settings}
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
      <div
        role="alert"
        className="
          rounded-2xl bg-red-500/10
          p-5 text-red-600
          dark:text-red-400
        "
      >
        <h2 className="font-semibold">
          Receipt Settings ဖွင့်၍ မရပါ။
        </h2>

        <p className="mt-2 text-sm">
          {error instanceof POSApiError
            ? `${error.message} (HTTP ${error.status})`
            : "အချက်အလက် ရယူ၍ မရပါ။"}
        </p>
      </div>
    );
  }
}

function ReceiptSettingsLoading() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="h-12 w-64 rounded-xl bg-slate-500/10" />

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <div className="h-64 rounded-2xl bg-slate-500/10" />

          <div className="h-48 rounded-2xl bg-slate-500/10" />
        </div>

        <div className="h-[500px] rounded-2xl bg-slate-500/10" />
      </div>

      <p className="text-xs text-slate-500">
        Receipt Settings loading...
      </p>
    </div>
  );
}

export default function ReceiptSettingsPage() {
  return (
    <Suspense
      fallback={<ReceiptSettingsLoading />}
    >
      <ReceiptSettingsContent />
    </Suspense>
  );
}