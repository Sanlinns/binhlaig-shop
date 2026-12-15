import { NextResponse } from "next/server";
import { getPOSSession, springRequest, verifyPOSOrigin, POSApiError } from "@/lib/pos/server";
import { validateProductUnit } from "@/lib/product-units";

const MAX_IMAGE_SIZE = 3 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const PRODUCT_TYPES = ["FOOD", "DRINK", "SNACK", "OTHER"];
const noStore = { "Cache-Control": "private, no-store" };
function reply(message: string, status: number, code = "INVALID_PRODUCT_REQUEST", uncertain = false) {
  return NextResponse.json({ ok: false, message, code, uncertain }, { status, headers: noStore });
}
function validDecimal(value: string) {
  return /^\d+(\.\d{1,2})?$/.test(value) && value.split(".")[0].length <= 10 && Number.isFinite(Number(value)) && Number(value) >= 0;
}
const validId = (value: string) => /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value));

export async function POST(request: Request) {
  let submitted = false;
  let stage = "VALIDATION";
  try {
    verifyPOSOrigin(request);
    const { token } = await getPOSSession();
    if (!request.headers.get("content-type")?.startsWith("multipart/form-data")) return reply("Invalid request format.", 415);
    if (Number(request.headers.get("content-length") || 0) > MAX_IMAGE_SIZE + 65536) return reply("Upload size too large.", 413);
    let input: FormData;
    try { input = await request.formData(); } catch { return reply("Multipart FormData မမှန်ပါ။", 400); }
    const read = (key: string) => { const value = input.get(key); return typeof value === "string" ? value.trim() : ""; };
    const sku = read("sku");
    const productName = read("product_name");
    const productPrice = read("product_price");
    const quantity = read("product_quantity_amount") || "0";
    const discount = read("product_discount") || "0";
    const category = read("category") || "OTHER";
    const barcode = read("barcode");
    const note = read("note");
    const unit = validateProductUnit(read("unit"));
    const masterId = read("productMasterId");
    const rawMaster = input.get("productMasterId");
    if (rawMaster !== null && (typeof rawMaster !== "string" || !validId(masterId))) return reply("Product Master ID မမှန်ပါ။", 400);
    if (!sku || sku.length > 64) return reply("SKU / Product Code ကို စစ်ဆေးပါ။", 400);
    if (!productName || productName.length > 255) return reply("ကုန်ပစ္စည်းအမည် ထည့်ပေးပါ။", 400);
    if (!unit) return reply("ယူနစ်ရွေးချယ်ပါ။ စာလုံး ၃၀ ထက်မကျော်ရပါ။", 400);
    if (!validDecimal(productPrice)) return reply("ရောင်းဈေး မှားနေပါသည်။", 400);
    if (!validDecimal(quantity)) return reply("အဖွင့်လက်ကျန် မှားနေပါသည်။", 400);
    if (!validDecimal(discount)) return reply("လျှော့ဈေး မှားနေပါသည်။", 400);
    if (barcode.length > 64 || category.length > 64) return reply("Barcode သို့မဟုတ် Category ရှည်လွန်းပါသည်။", 400);
    const body = new FormData();
    body.set("sku", sku);
    body.set("product_name", productName);
    body.set("product_price", productPrice);
    body.set("product_quantity_amount", quantity);
    body.set("product_discount", discount);
    body.set("unit", unit);
    body.set("category", category);
    body.set("businessType", "SUPERMARKET");
    if (barcode) body.set("barcode", barcode);
    if (note) body.set("note", note);
    const image = input.get("image");
    if (image !== null && !(image instanceof File)) return reply("Image file မမှန်ပါ။", 400);
    if (image instanceof File && image.size > 0) {
      if (!IMAGE_TYPES.includes(image.type)) return reply("JPG, PNG သို့မဟုတ် WEBP ပုံသာ အသုံးပြုပါ။", 400);
      if (image.size > MAX_IMAGE_SIZE) return reply("Image size 3MB ထက်မကျော်ရပါ။", 400);
      body.set("image", image, image.name);
    }
    // Master lookup is a read-only preflight. Spring must independently enforce
    // the same shop, active category/master and snapshot policy transactionally.
    if (masterId) {
      stage = "MASTER_LOOKUP";
      const master: unknown = await springRequest(`/api/product-masters/${masterId}`, token, { method: "GET" });
      if (!master || typeof master !== "object") return reply("Product Master response မမှန်ပါ။", 502, "INVALID_MASTER_RESPONSE");
      const m = master as Record<string, unknown>;
      if (m.id !== Number(masterId) || typeof m.productName !== "string" || typeof m.unit !== "string" || typeof m.categoryCode !== "string" || typeof m.productType !== "string" || !PRODUCT_TYPES.includes(m.productType) || typeof m.active !== "boolean") return reply("Product Master DTO ကို စစ်ဆေးပါ။", 502, "INVALID_MASTER_RESPONSE");
      if (!m.active) return reply("Product Master ကို အသုံးပြု၍ မရပါ။", 409, "PRODUCT_MASTER_INACTIVE");
      if (m.productName !== productName || m.unit !== unit || m.categoryCode !== category || m.productType !== read("product_type")) return reply("Master အချက်အလက် ပြောင်းလဲထားပါသည်။ Master ကို ပြန်ရွေးပါ။", 409, "PRODUCT_MASTER_FIELD_MISMATCH");
      body.set("productMasterId", masterId);
      body.set("product_type", m.productType);
    }
    // Never forward a browser-provided image_path or shopId.
    stage = "SPRING_PRODUCT_CREATE";
    submitted = true;
    const product: unknown = await springRequest("/api/products", token, { method: "POST", body });
    if (masterId && (!product || typeof product !== "object" || !("productMasterId" in product) || product.productMasterId !== Number(masterId) || !("id" in product) || typeof product.id !== "number" || !Number.isSafeInteger(product.id) || product.id <= 0)) {
      return reply("Product သိမ်းပြီးဖြစ်နိုင်သော်လည်း Master ချိတ်ဆက်မှု အတည်မပြုနိုင်ပါ။ SKU ဖြင့် စစ်ဆေးပြီးမှ ဆက်လုပ်ပါ။", 502, "MASTER_LINK_UNCONFIRMED", true);
    }
    // Preserve the existing response wrapper for legacy clients.
    return NextResponse.json({ ok: true, message: "ကုန်ပစ္စည်း သိမ်းဆည်းပြီးပါပြီ။", product }, { status: 201, headers: noStore });
  } catch (error) {
    const status = error instanceof POSApiError ? error.status : 500;
    const code = error instanceof POSApiError ? error.code : "PRODUCT_CREATE_FAILED";
    const uncertain = submitted && ![400,401,403,404,405,409,413,415,422].includes(status);
    console.error("[Product Create API]", { stage, status, code, uncertain });
    const message = error instanceof POSApiError ? error.message : "Product သိမ်းဆည်းမှု မအောင်မြင်ပါ။";
    return reply(uncertain ? `${message} SKU ဖြင့် Product List ကို စစ်ဆေးပြီးမှ ပြန်ကြိုးစားပါ။` : message, status, code, uncertain);
  }
}