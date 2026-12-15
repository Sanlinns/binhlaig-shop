import { Suspense } from "react";
import { notFound } from "next/navigation";

import PurchaseAccess, {
  PurchaseLoading,
} from "@/components/purchases/PurchaseAccess";

import PurchaseDetailPage from
  "@/components/purchases/PurchaseDetailPage";

type Props = {
  params: Promise<{
    id: string;
  }>;
};

async function PurchaseContent({
  params,
}: Props) {
  const { id } = await params;

  const purchaseId = Number(id);

  if (
    !/^[1-9]\d*$/.test(id) ||
    !Number.isSafeInteger(purchaseId) ||
    purchaseId <= 0
  ) {
    notFound();
  }

  return (
    <PurchaseAccess>
      {() => (
        <PurchaseDetailPage
          purchaseId={purchaseId}
        />
      )}
    </PurchaseAccess>
  );
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<PurchaseLoading />}>
      <PurchaseContent {...props} />
    </Suspense>
  );
}