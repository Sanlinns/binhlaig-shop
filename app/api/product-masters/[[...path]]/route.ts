import { connection, NextResponse } from "next/server";
import { getPOSSession, springRequest, verifyPOSOrigin, POSApiError } from "@/lib/pos/server";
import { validateProductUnit } from "@/lib/product-units";

type Context = { params: Promise<{ path?: string[] }> };
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
const validId = (s: string) => /^[1-9]\d*$/.test(s) && Number.isSafeInteger(Number(s));
const bad = (message: string, status = 400) => json({ ok: false, message, code: "INVALID_MASTER_REQUEST" }, status);
const MAX_IMAGE = 3 * 1024 * 1024;
async function handle(request: Request, context: Context) {
  await connection();

  let submitted = false;
  try {
    const path = (await context.params).path ?? [];
    const method = request.method;
    const base = path.length === 0;
    const item = path.length === 1 && validId(path[0]);
    const availability = path.length === 2 && validId(path[0]) && path[1] === "availability";
    if (!((base && ["GET", "POST"].includes(method)) || (item && ["GET", "PUT", "DELETE"].includes(method)) || (availability && method === "PATCH"))) return bad("Product Master API လမ်းကြောင်း မမှန်ပါ။", 404);
    if (method !== "GET") verifyPOSOrigin(request);
    const { token } = await getPOSSession();
    let endpoint = "/api/product-masters" + (base ? "" : `/${path.join("/")}`);
    const options: RequestInit = { method };
    if (method === "GET" && base) {
      const source = new URL(request.url).searchParams;
      const q = new URLSearchParams();
      for (const key of ["page", "size", "search", "categoryId", "active"]) {
        const value = source.get(key);
        if (value === null) continue;
        if (key === "categoryId" && !validId(value)) return bad("Category ID မမှန်ပါ။");
        if (key === "active" && !["true", "false"].includes(value)) return bad("Active filter မမှန်ပါ။");
        if (key === "search" && value.length > 255) return bad("Search စာသား ရှည်လွန်းပါသည်။");
        if (["page", "size"].includes(key) && (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) > (key === "size" ? 100 : 1000000) || (key === "size" && Number(value) < 1))) return bad("Pagination မမှန်ပါ။");
        q.set(key, value);
      }
      if (q.size) endpoint += `?${q}`;
    }
    if (method === "POST" || method === "PUT") {
      const length = Number(request.headers.get("content-length") || 0);
      if (length > MAX_IMAGE + 65536) return bad("Upload အရွယ်အစား ကြီးလွန်းပါသည်။", 413);
      let incoming: FormData;
      try { incoming = await request.formData(); } catch { return bad("Multipart FormData မမှန်ပါ။"); }
      const read = (key: string) => { const v = incoming.get(key); return typeof v === "string" ? v.trim() : ""; };
      const name = read("productName"), categoryId = read("categoryId"), unit = validateProductUnit(read("unit")), note = read("note"), productType = read("productType") || "OTHER";
      if (!name || Array.from(name).length > 255 || !validId(categoryId) || !unit || note.length > 2000 || !["FOOD", "DRINK", "SNACK", "OTHER"].includes(productType)) return bad("Product name၊ Category၊ Unit သို့မဟုတ် Product Type ကို စစ်ဆေးပါ။");
      const body = new FormData();
      body.set("productName", name); body.set("categoryId", categoryId); body.set("unit", unit); body.set("productType", productType); body.set("note", note);
      const image = incoming.get("image");
      const remove = read("removeImage");
      if (remove && !["true", "false"].includes(remove)) return bad("removeImage မမှန်ပါ။");
      if (image !== null && (!(image instanceof File) || !image.size || image.size > MAX_IMAGE || !["image/jpeg", "image/png", "image/webp"].includes(image.type))) return bad("JPG၊ PNG၊ WebP ပုံ 3 MB အောက်သာ ထည့်ပါ။");
      if (remove === "true" && (image || method !== "PUT")) return bad("Image action မမှန်ပါ။");
      if (image instanceof File) body.set("image", image, image.name);
      if (method === "PUT" && remove === "true") body.set("removeImage", "true");
      const version = read("version");
      if (method === "PUT" && version) { if (!/^\d+$/.test(version) || !Number.isSafeInteger(Number(version))) return bad("Version မမှန်ပါ။"); body.set("version", version); }
      options.body = body;
    }
    if (method === "PATCH") {
      let data: unknown;
      try { const raw = await request.text(); if (raw.length > 1024) return bad("Request ကြီးလွန်းပါသည်။", 413); data = JSON.parse(raw); } catch { return bad("JSON မမှန်ပါ။"); }
      if (!data || typeof data !== "object" || !("active" in data) || typeof data.active !== "boolean") return bad("Active status မမှန်ပါ။");
      options.headers = { "Content-Type": "application/json" }; options.body = JSON.stringify({ active: data.active });
    }
    submitted = method !== "GET";
    const result: unknown = await springRequest(endpoint, token, options);
    if ((method === "GET" || method === "POST" || method === "PUT") && (!result || typeof result !== "object")) throw new POSApiError("Master API Response မမှန်ပါ။", 502, "INVALID_MASTER_RESPONSE");
    if (result && typeof result === "object" && "ok" in result && result.ok === false) throw new POSApiError("Master API Response ကို အတည်မပြုနိုင်ပါ။", 502, "INVALID_MASTER_RESPONSE");
    return json(result ?? { ok: true }, method === "POST" ? 201 : 200);
  } catch (error) {
    const status = error instanceof POSApiError ? error.status : 500;
    const code = error instanceof POSApiError ? error.code : "MASTER_REQUEST_FAILED";
    const message = error instanceof POSApiError ? error.message : "Product Master API နှင့် ချိတ်ဆက်၍ မရပါ။";
    console.error("[Product Master API]", { method: request.method, status, code, submitted });
    return json({ ok: false, code, message, uncertain: submitted && status >= 500 }, status);
  }
}
export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;