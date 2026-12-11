import type { ReactNode } from "react";

export default function POSLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div
      className="
        flex
        h-dvh
        min-h-0
        w-full
        min-w-0
        flex-col
        overflow-auto
        overscroll-none
        bg-neutral-50
        dark:bg-neutral-950
      "
    >
      {children}
    </div>
  );
}