import { connection, NextResponse } from "next/server";
import { getPOSSession, loadPOSProducts, POSApiError } from "@/lib/pos/server";

const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  await connection();
  try {
    const { token } = await getPOSSession();
    const products = await loadPOSProducts(token, "all");
    // Only the fields required for read-only product checking; never purchase costs.
    return NextResponse.json({
      products: products.map(({ id, name, sku, barcode, category, unit, price, stock, available, image }) =>
        ({ id, name, sku, barcode, category, unit, price, stock, available, image })),
      checkedAt: new Date().toISOString(),
    }, { headers });
  } catch (error) {
    const status = error instanceof POSApiError ? error.status : 500;
    return NextResponse.json({ message: status === 401 ? "Session သက်တမ်းကုန်ဆုံးပါပြီ။" :
      status === 403 ? "ကုန်ပစ္စည်းစာရင်း ကြည့်ရန် ခွင့်မရှိပါ။" :
      "ကုန်ပစ္စည်းစာရင်း ရယူ၍ မရပါ။" }, { status, headers });
  }
}