import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";

import { ArrowLeft, ShieldAlert } from "lucide-react";

import CreateStaffPage from "@/components/staff/CreateStaffPage";

import {
  getPOSSession,
  springRequest,
  POSApiError,
} from "@/lib/pos/server";

/* ========================================
   CREATE STAFF CONTENT
======================================== */

async function CreateStaffContent() {
  try {
    const { token } = await getPOSSession();

    const profile = await springRequest(
      "/api/me/profile",
      token
    );

    /* ========================================
       ADMIN PERMISSION
    ======================================== */

    if (
      !profile ||
      !["ADMIN", "OWNER"].includes(
        profile.role
      )
    ) {
      throw new POSApiError(
        "ဝန်ထမ်းအသစ် ထည့်သွင်းရန် ခွင့်ပြုချက်မရှိပါ။",
        403,
        "STAFF_PERMISSION_DENIED"
      );
    }

    /* ========================================
       SHOP ID VALIDATION
    ======================================== */

    const shopId = Number(profile.shopId);

    if (
      !Number.isSafeInteger(shopId) ||
      shopId <= 0
    ) {
      throw new POSApiError(
        "Shop ID မတွေ့ပါ။",
        400,
        "INVALID_SHOP_ID"
      );
    }

    return (
      <CreateStaffPage
        shopId={shopId}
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
          bg-white/75 p-5
          shadow-sm backdrop-blur-xl
          dark:bg-neutral-900/70
        "
      >
        <div
          className="
            flex size-12 items-center
            justify-center rounded-xl
            bg-red-500/10 text-red-500
          "
        >
          <ShieldAlert size={24} />
        </div>

        <h2
          className="
            mt-3 text-sm font-semibold
            text-red-500
          "
        >
          Create Staff Error
        </h2>

        <p
          className="
            mt-2 text-xs leading-6
            text-neutral-500
          "
        >
          {error instanceof POSApiError
            ? error.message
            : "ဝန်ထမ်းအသစ် ထည့်သွင်း၍ မရပါ။"}
        </p>

        {error instanceof POSApiError && (
          <p className="mt-2 font-mono text-[10px] text-neutral-500">
            HTTP {error.status}
            {" · "}
            {error.code ?? "STAFF_ERROR"}
          </p>
        )}

        <Link
          href="/dashboard/staff"
          className="
            mt-4 inline-flex items-center
            gap-2 rounded-lg
            bg-neutral-500/10
            px-4 py-2 text-xs
            transition-colors
            hover:bg-neutral-500/20
          "
        >
          <ArrowLeft size={15} />

          Back to Staff
        </Link>
      </section>
    );
  }
}

/* ========================================
   LOADING SKELETON
======================================== */

function CreateStaffLoading() {
  const skeleton = `
    animate-pulse rounded-xl
    bg-neutral-500/10
  `;

  return (
    <main
      className="
        mx-auto w-full max-w-[1450px]
        space-y-4 p-3 sm:p-5
      "
      aria-busy="true"
      aria-label="Loading staff creation page"
    >
      {/* Header */}

      <div
        className={`${skeleton} h-12`}
      />

      {/* Hero */}

      <div
        className={`${skeleton} h-36`}
      />

      {/* Main Layout */}

      <div
        className="
          grid min-w-0 gap-4
          xl:grid-cols-[1.4fr_0.9fr]
        "
      >
        {/* Form Loading */}

        <div className="min-w-0 space-y-4">
          <section
            className="
              rounded-2xl
              bg-white/75 p-4
              dark:bg-neutral-900/70
            "
          >
            <div
              className={`${skeleton} mb-4 h-8 w-52`}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              {Array.from(
                { length: 8 },
                (_, index) => (
                  <div
                    key={index}
                    className="space-y-2"
                  >
                    <div
                      className={`${skeleton} h-3 w-24`}
                    />

                    <div
                      className={`${skeleton} h-11`}
                    />
                  </div>
                )
              )}
            </div>
          </section>

          <div
            className={`${skeleton} h-60`}
          />

          <div
            className={`${skeleton} h-40`}
          />
        </div>

        {/* Profile Preview Loading */}

        <section
          className="
            h-fit rounded-2xl
            bg-white/75 p-4
            dark:bg-neutral-900/70
          "
        >
          <div
            className={`${skeleton} mb-4 h-8 w-40`}
          />

          <div
            className={`${skeleton} h-40`}
          />

          <div className="mt-4 space-y-3">
            {Array.from(
              { length: 5 },
              (_, index) => (
                <div
                  key={index}
                  className={`${skeleton} h-12`}
                />
              )
            )}
          </div>

          <div
            className={`${skeleton} mt-4 h-28`}
          />
        </section>
      </div>
    </main>
  );
}

/* ========================================
   CREATE STAFF PAGE
======================================== */

export default function StaffCreatePage() {
  return (
    <Suspense
      fallback={<CreateStaffLoading />}
    >
      <CreateStaffContent />
    </Suspense>
  );
}