import { requireSession } from "@/lib/session";
import { Suspense } from "react";


import CreateProductForm from "@/components/products/CreateProductForm";

async function CreateProductContent() {
  await requireSession();

  return <CreateProductForm />;
}

export default function CreateProductPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center">
          <div className="space-y-3 text-center">
            <div className="mx-auto size-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />

            <p className="text-sm text-neutral-500">
              Loading Product Workspace...
            </p>
          </div>
        </div>
      }
    >
      <CreateProductContent />
    </Suspense>
  );
}
