import { Suspense } from "react";
import { redirect } from "next/navigation";
import ShopDashboard from "@/components/dashboard/ShopDashboard";
import { loadDashboardOverview } from "@/lib/dashboard/server";
import { POSApiError } from "@/lib/pos/server";

async function DashboardContent() {
  try {
    return <ShopDashboard initialData={await loadDashboardOverview()} />;
  } catch (error) {
    if (error instanceof POSApiError && error.status === 401) redirect("/sign-in");
    return <div className="rounded-2xl border border-bl-border bg-red-500/10 p-5 text-sm text-bl-danger" role="alert">
      <p className="font-semibold">Dashboard ဖွင့်၍ မရပါ။</p>
      <p className="mt-1">{error instanceof POSApiError ? `${error.message} (HTTP ${error.status})` : "အချက်အလက် ရယူ၍ မရပါ။"}</p>
    </div>;
  }
}

export default function DashboardPage() {
  return (
    <Suspense fallback={
      <div role="status" aria-label="အနှစ်ချုပ် ပြင်ဆင်နေပါသည်" className="space-y-4 text-bl-muted">
        <p className="text-sm">အနှစ်ချုပ် ပြင်ဆင်နေပါသည်…</p>
        <div className="h-9 w-48 rounded-xl bg-bl-accent motion-safe:animate-pulse"/>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0,1,2,3].map(i=><div key={i} className="h-32 rounded-2xl bl-surface-frame motion-safe:animate-pulse"/>)}
        </div>
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
          <div className="h-80 rounded-2xl bl-surface-frame motion-safe:animate-pulse"/>
          <div className="h-80 rounded-2xl bl-surface-frame motion-safe:animate-pulse"/>
        </div>
      </div>
    }>
      <DashboardContent/>
    </Suspense>
  );
}
