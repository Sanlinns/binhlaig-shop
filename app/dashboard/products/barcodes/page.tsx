import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/session";
import BarcodeDashboard, { type BarcodeProduct } from "@/components/products/barcodes/BarcodeDashboard";

async function BarcodeContent() {
  const { token } = await requireSession();
  const base = process.env.SPRING_API_BASE_URL;
  if (!base) return <p role="alert" className="p-6 text-red-600">Spring API လိပ်စာ သတ်မှတ်ပေးပါ။</p>;

  let response: Response;
  try {
    response = await fetch(new URL("/api/products", base), {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return <p role="alert" className="p-6 text-red-600">Spring API ချိတ်ဆက်မှု မရပါ။</p>;
  }
  if (response.status === 401) redirect("/sign-in");
  if (!response.ok) return <p role="alert" className="p-6 text-red-600">ကုန်ပစ္စည်းစာရင်း ဖတ်၍ မရပါ။</p>;

  const data: unknown = await response.json().catch(() => null);
  if (!Array.isArray(data) || data.some(row => !row || !Number.isSafeInteger(row.id) || row.id <= 0 || typeof row.product_name !== "string")) {
    return <p role="alert" className="p-6 text-red-600">Product API response မှားနေပါသည်။</p>;
  }
  const products: BarcodeProduct[] = data.map(row => ({
    id: String(row.id),
    name: row.product_name,
    sku: typeof row.sku === "string" ? row.sku : "",
    barcode: typeof row.barcode === "string" ? row.barcode.trim() : "",
    category: typeof row.category === "string" ? row.category : "",
    unit: typeof row.unit === "string" ? row.unit : "",
    price: typeof row.product_price === "number" && Number.isFinite(row.product_price) && row.product_price >= 0 ? row.product_price : null,
  }));
  return <BarcodeDashboard products={products}/>;
}

export default function BarcodePage() {
  return <Suspense fallback={<p role="status" className="p-6">Barcode Studio ဖွင့်နေပါသည်…</p>}><BarcodeContent/></Suspense>;
}
