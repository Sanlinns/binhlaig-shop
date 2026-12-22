"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

type Props = {
  children: ReactNode;
  header: ReactNode;
  dock: ReactNode;
};

export default function DashboardShell({
  children,
  header,
  dock,
}: Props) {
  const pathname = usePathname();

  const isPOSPage =
    pathname === "/dashboard/products/check" ||
    pathname === "/dashboard/pos" ||
    pathname.startsWith("/dashboard/pos/");

  // Full-screen POS workspace
  if (isPOSPage) {
    return (
      <div
        className="
          relative
          h-dvh
          w-full
          min-w-0
          overflow-hidden
          bg-neutral-50
          text-neutral-950
          dark:bg-neutral-950
          dark:text-neutral-50
        "
      >
        {children}
      </div>
    );
  }

  // Normal dashboard workspace
  return (
    <div className="relative min-h-dvh">
      {header}

      <main className="min-w-0 p-4 pb-28">
        {children}
      </main>

      {dock}
    </div>
  );
}