import { Suspense, type ReactNode } from "react";

import { FloatingDock } from "@/components/ui/floating-dock";
import { dashboardNavItems } from "@/components/sidebar/dashboardNavItems";
import { requireSession } from "@/lib/session";
import DashboardHeader from "@/components/sidebar/dashboard-header";

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-dvh place-items-center p-4" role="status">
          အကောင့် စစ်ဆေးနေပါသည်…
        </div>
      }
    >
      <DashboardContent>{children}</DashboardContent>
    </Suspense>
  );
}

async function DashboardContent({ children }: { children: ReactNode }) {
  await requireSession();

  return (
    <div className="relative min-h-dvh">
      <DashboardHeader />
      <main className="p-4 pb-28">{children}</main>

      <div className="fixed bottom-6 left-1/2 z-50 hidden -translate-x-1/2 md:block">
        <FloatingDock items={dashboardNavItems} />
      </div>

      <div className="fixed bottom-6 right-6 z-50 md:hidden">
        <FloatingDock items={dashboardNavItems} />
      </div>
    </div>
  );
}