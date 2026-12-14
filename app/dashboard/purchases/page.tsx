import { Suspense } from "react";

import PurchaseAccess, {
  PurchaseLoading,
} from "@/components/purchases/PurchaseAccess";

import PurchaseDashboard
  from "@/components/purchases/PurchaseDashboard";

/* ========================================
   PURCHASE PAGE
======================================== */

export default function PurchasePage() {
  return (
    <Suspense
      fallback={<PurchaseLoading />}
    >
      <PurchaseAccess>
        {() => <PurchaseDashboard />}
      </PurchaseAccess>
    </Suspense>
  );
}