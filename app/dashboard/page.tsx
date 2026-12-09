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
    return <div className="m-3 rounded-xl bg-red-500/10 p-4 text-sm text-red-600 dark:text-red-400" role="alert">
      <p className="font-semibold">Dashboard ဖွင့်၍ မရပါ။</p>
      <p className="mt-1">{error instanceof POSApiError ? `${error.message} (HTTP ${error.status})` : "အချက်အလက် ရယူ၍ မရပါ။"}</p>
    </div>;
  }
}

export default function DashboardPage() {
  return <Suspense fallback={<div className="space-y-3 p-3"><div className="h-8 w-48 animate-pulse rounded-lg bg-neutral-500/10"/><div className="h-40 animate-pulse rounded-xl bg-neutral-500/10"/><div className="h-64 animate-pulse rounded-xl bg-neutral-500/10"/><p className="text-xs text-neutral-500">Loading dashboard...</p></div>}><DashboardContent /></Suspense>;
}