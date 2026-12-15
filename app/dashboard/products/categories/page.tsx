import { Suspense } from "react";
import { redirect } from "next/navigation";
import CategoryDashboard from "@/components/product-categories/CategoryDashboard";
import { getPOSSession, POSApiError } from "@/lib/pos/server";

async function CategoryContent() {
  try {
    await getPOSSession();
  } catch (error) {
    if (error instanceof POSApiError && error.status === 401) redirect("/sign-in");
    if (error instanceof POSApiError && error.status === 403) {
      return <p className="p-4 text-sm text-red-600" role="alert">Category စာရင်းကို ကြည့်ရှုရန် ခွင့်မရှိပါ။</p>;
    }
    throw error;
  }
  return <CategoryDashboard />;
}

export default function ProductCategoriesPage() {
  return <Suspense fallback={<p className="p-4 text-sm" role="status">Category စာရင်း ဖတ်နေပါသည်…</p>}><CategoryContent /></Suspense>;
}
