import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";

import StaffDashboard from "@/components/staff/StaffDashboard";

import { loadStaff } from "@/lib/staff/server";

import { POSApiError } from "@/lib/pos/server";

/* ========================================
   STAFF CONTENT
======================================== */

async function StaffContent() {
  try {
    const staff = await loadStaff();

    return (
      <StaffDashboard
        initialStaff={staff}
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
      <section
        className="
          m-3 rounded-xl
          bg-red-500/10 p-4
        "
      >
        <h2 className="text-sm font-semibold text-red-500">
          Staff Management Error
        </h2>

        <p className="mt-2 text-xs text-neutral-500">
          {error instanceof POSApiError
            ? error.message
            : "ဝန်ထမ်းစာရင်း ရယူ၍ မရပါ။"}
        </p>

        <Link
          href="/dashboard"
          className="
            mt-4 inline-flex rounded-lg
            bg-neutral-500/10
            px-3 py-2 text-xs
          "
        >
          Back to Dashboard
        </Link>
      </section>
    );
  }
}

/* ========================================
   LOADING SKELETON
======================================== */

function StaffLoading() {
  return (
    <div className="space-y-3 p-3">
      <div className="h-10 animate-pulse rounded-xl bg-neutral-500/10" />

      <div className="grid grid-cols-3 gap-3">
        {Array.from({ length: 3 }).map(
          (_, index) => (
            <div
              key={index}
              className="
                h-20 animate-pulse
                rounded-xl bg-neutral-500/10
              "
            />
          )
        )}
      </div>

      <div className="h-80 animate-pulse rounded-xl bg-neutral-500/10" />
    </div>
  );
}

/* ========================================
   STAFF PAGE
======================================== */

export default function StaffPage() {
  return (
    <Suspense fallback={<StaffLoading />}>
      <StaffContent />
    </Suspense>
  );
}