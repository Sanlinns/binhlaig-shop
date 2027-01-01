"use client";

import type { ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import DashboardHeader from "./dashboard-header";

type Props = { children: ReactNode; header: ReactNode; dock: ReactNode };

export default function DashboardShell({ children, header, dock }: Props) {
  const pathname = (usePathname() || "/dashboard").replace(/\/$/, "");
  const router = useRouter();
  const fullScreen = pathname === "/dashboard/products/check" ||
    pathname === "/dashboard/pos" || pathname.startsWith("/dashboard/pos/");
  if (fullScreen) {
    // POS and price checker retain their dedicated, full-viewport workspace.
    return <div className="relative isolate h-dvh w-full min-w-0 overflow-hidden bl-workspace">{children}</div>;
  }

  const purchaseList = pathname === "/dashboard/purchases";
  const productList = pathname === "/dashboard/products";
  const composing = pathname === "/dashboard/purchases/new" || pathname === "/dashboard/products/create";
  const legacySkin = !composing && !pathname.startsWith("/dashboard/products/barcodes") && !pathname.startsWith("/dashboard/settings/receipt") && !pathname.startsWith("/dashboard/staff/cards");
  function refresh() {
    if (purchaseList) {
      window.dispatchEvent(new CustomEvent("binhlaig:purchase-navigation", { detail: "refresh" }));
    } else {
      router.refresh();
    }
  }

  return (
    <div className="relative isolate min-h-dvh w-full overflow-x-clip bl-workspace bl-atmosphere">
      {purchaseList || productList || composing
        ? <DashboardHeader composing={composing} onRefresh={composing ? undefined : refresh}/>
        : header}
      <main data-bl-skin={legacySkin ? "true" : undefined} className="relative mx-auto min-w-0 max-w-[1920px] px-3 pt-4 pb-28 sm:px-6 sm:pt-5 lg:px-8 lg:pb-28">
        {children}
      </main>
      {/* The original layout supplies all existing dock items and permissions. */}
      {dock}
    </div>
  );
}
