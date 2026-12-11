import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";

import { loadStaff } from "@/lib/staff/server";
import { POSApiError } from "@/lib/pos/server";

import StaffCardPage from "@/components/staff/StaffCardPage";

type Props = {
  searchParams: Promise<{
    staffId?: string;
  }>;
};

/* ========================================
   STAFF CARD CONTENT
======================================== */

async function StaffCardContent({
  searchParams,
}: Props) {
  try {
    const params = await searchParams;

    const staff = await loadStaff();

    const members = staff
      .filter(
        (item) =>
          item.status === "ACTIVE" &&
          typeof item.staffId === "number" &&
          Number.isSafeInteger(item.staffId) &&
          item.staffId > 0
      )
      .map((item) => ({
        id: item.id,
        staffId: item.staffId!,
        fullName: item.fullName,
        role: item.role,
        branch: item.branch,
        phone: item.phone,
        status: item.status,
        imageUrl: item.imageUrl,
      }));

    return (
      <StaffCardPage
        initialStaff={members}
        initialStaffId={
          params.staffId || ""
        }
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
      <section className="space-y-4 rounded-xl bg-red-500/10 p-5">
        <h2 className="font-bold text-red-500">
          Staff Card Error
        </h2>

        <p className="text-sm text-neutral-500">
          {error instanceof POSApiError
            ? error.message
            : "ဝန်ထမ်းအချက်အလက် ရယူ၍ မရပါ။"}
        </p>

        <Link
          href="/dashboard/staff"
          className="inline-flex rounded-xl bg-neutral-500/10 px-4 py-2 text-sm"
        >
          Back to Staff
        </Link>
      </section>
    );
  }
}

/* ========================================
   LOADING
======================================== */

function Loading() {
  return (
    <div className="flex min-h-[70dvh] items-center justify-center">
      <div className="space-y-3 text-center">
        <div className="mx-auto size-10 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />

        <p className="text-sm text-neutral-500">
          Loading Staff Card...
        </p>
      </div>
    </div>
  );
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <StaffCardContent {...props} />
    </Suspense>
  );
}