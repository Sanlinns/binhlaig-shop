import { Suspense } from "react";

import PurchaseAccess, {
  PurchaseLoading,
} from "@/components/purchases/PurchaseAccess";

import CreatePurchasePage from "@/components/purchases/CreatePurchasePage";

/* ========================================
   NEW PURCHASE PAGE
======================================== */

export default function NewPurchasePage() {
  return (
    <Suspense fallback={<PurchaseLoading />}>
      <PurchaseAccess>
        {(session) => (
          <CreatePurchasePage
            timezone={
              session.timezone ||
              "Asia/Yangon"
            }
          />
        )}
      </PurchaseAccess>
    </Suspense>
  );
}