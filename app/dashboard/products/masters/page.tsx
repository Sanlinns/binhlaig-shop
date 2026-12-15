import { Suspense } from "react";
import { redirect } from "next/navigation";
import ProductMasterDashboard from "@/components/product-masters/ProductMasterDashboard";
import { getPOSSession, POSApiError } from "@/lib/pos/server";

async function MasterContent() {
  try {
    await getPOSSession();
  } catch (error) {
    if (error instanceof POSApiError && error.status === 401) redirect("/sign-in");
    if (error instanceof POSApiError && error.status === 403) {
      return <p className="p-4 text-sm text-red-600" role="alert">Product Master စာရင်းကို ကြည့်ရှုရန် ခွင့်မရှိပါ။</p>;
    }
    throw error;
  }
  return <ProductMasterDashboard />;
}

export default function ProductMastersPage() {
  return <Suspense fallback={<p className="p-4 text-sm" role="status">Product Master စာရင်း ဖတ်နေပါသည်…</p>}><MasterContent /></Suspense>;
}
