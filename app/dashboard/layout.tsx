import {
  Suspense,
  type ReactNode,
} from "react";

import { FloatingDock } from "@/components/ui/floating-dock";

import { dashboardNavItems } from "@/components/sidebar/dashboardNavItems";

import { requireSession } from "@/lib/session";

import DashboardHeader from "@/components/sidebar/dashboard-header";

import DashboardShell from "@/components/sidebar/DashboardShell";

type Props = {
  children: ReactNode;
};

export default function DashboardLayout({
  children,
}: Props) {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardContent>
        {children}
      </DashboardContent>
    </Suspense>
  );
}

async function DashboardContent({
  children,
}: Props) {
  await requireSession();

  return (
    <DashboardShell
      header={<DashboardHeader />}
      dock={
        <>
          {/* Desktop Dock */}
          <div
            className="
              fixed bottom-6 left-1/2
              z-50 hidden -translate-x-1/2
              md:block
            "
          >
            <FloatingDock
              items={dashboardNavItems}
            />
          </div>

          {/* Mobile Dock */}
          <div
            className="
              fixed bottom-6 right-6
              z-50 md:hidden
            "
          >
            <FloatingDock
              items={dashboardNavItems}
            />
          </div>
        </>
      }
    >
      {children}
    </DashboardShell>
  );
}

function DashboardLoading() {
  return (
    <div
      role="status"
      className="
        grid min-h-dvh
        place-items-center
        bg-neutral-50
        p-4
        dark:bg-neutral-950
      "
    >
      <div className="space-y-4 text-center">
        <div
          className="
            mx-auto size-10
            animate-spin rounded-full
            border-2 border-blue-600
            border-t-transparent
          "
        />

        <p className="text-sm text-neutral-500">
          အကောင့် စစ်ဆေးနေပါသည်...
        </p>
      </div>
    </div>
  );
}