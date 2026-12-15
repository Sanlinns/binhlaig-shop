
import type { Metadata } from "next";

import { Suspense } from "react";

import PurchaseAccess, {
  PurchaseLoading,
} from "@/components/purchases/PurchaseAccess";

import PurchaseDashboard from
  "@/components/purchases/PurchaseDashboard";

/* ========================================
   PAGE METADATA
======================================== */

export const metadata: Metadata = {
  title: "Purchase Management | Binhlaig Shop",

  description:
    "ကုန်ပစ္စည်းဝယ်ယူမှု၊ ပေးသွင်းသူများ၊ ပေးချေငွေများနှင့် ဝယ်ယူစာရင်းများ စီမံခန့်ခွဲရန်။",
};

/* ========================================
   PURCHASE CONTENT
======================================== */

function PurchaseContent() {
  return (
    <PurchaseAccess>
      {() => (
        <PurchaseDashboard />
      )}
    </PurchaseAccess>
  );
}

/* ========================================
   PURCHASE DASHBOARD PAGE

   Authentication:
   PurchaseAccess

   API:
   PurchaseDashboard

   Loading:
   PurchaseLoading
======================================== */

export default function PurchasePage() {
  return (
    <Suspense
      fallback={<PurchaseLoading />}
    >
      <PurchaseContent />
    </Suspense>
  );
}
