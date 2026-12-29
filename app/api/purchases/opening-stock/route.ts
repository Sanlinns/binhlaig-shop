import { connection, NextResponse } from "next/server";
import { requirePurchaseSession } from "@/lib/purchases/server";
import { POSApiError, springRequest } from "@/lib/pos/server";

function reply(data: unknown, status = 200) {
  return NextResponse.json(data, {status, headers: {"Cache-Control":"private, no-store"}});
}

export async function GET(request: Request) {
  await connection();
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) return reply({code:"INVALID_ID"},400);
  try {
    const {token,shopId} = await requirePurchaseSession();
    const draft = await springRequest("/api/purchases/"+id,token);
    if (Number(draft?.shopId)!==shopId || Number(draft?.id)!==Number(id) ||
        draft.status!=="DRAFT" || !Array.isArray(draft.items)) return reply({code:"DRAFT_CHANGED"},409);
    const ids = new Set(draft.items.map((item:{productId:number})=>Number(item.productId)));
    const rows: unknown = await springRequest("/api/products?availability=all",token);
    if (!Array.isArray(rows)) return reply({code:"INVALID_PRODUCTS"},502);
    const products = rows.filter(p=>p && ids.has(Number(p.id))).map(p=>{
      const raw = p.product_quantity_amount ?? p.remainingStock;
      const stock = raw == null || String(raw).trim()==="" ? null : Number(raw);
      return { id:Number(p.id), name:p.product_name, sku:p.sku, unit:p.unit, stock };
    });
    return reply({shopId,version:draft.version,products});
  } catch(e) {
    if(e instanceof POSApiError) return reply({code:e.code},e.status);
    return reply({code:"STOCK_LOAD_FAILED"},502);
  }
}
