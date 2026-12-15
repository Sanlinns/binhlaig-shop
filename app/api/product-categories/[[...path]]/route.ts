import { connection, NextResponse } from "next/server";
import { getPOSSession, springRequest, verifyPOSOrigin, POSApiError } from "@/lib/pos/server";

type Context = { params: Promise<{ path?: string[] }> };
const headers = { "Cache-Control": "private, no-store" };
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers });

async function handle(request: Request, context: Context) {
  await connection();

  let submitted = false;
  try {
    const path = (await context.params).path ?? [];
    const method = request.method;
    const id = path[0];
    const validId = typeof id === "string" && /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id));
    const base = path.length === 0;
    const item = path.length === 1 && validId;
    const availability = path.length === 2 && validId && path[1] === "availability";
    const allowed = (base && ["GET", "POST"].includes(method)) || (item && ["GET", "PUT", "DELETE"].includes(method)) || (availability && method === "PATCH");
    if (!allowed) return json({ ok: false, code: "CATEGORY_ROUTE_NOT_FOUND", message: "Category API လမ်းကြောင်း မမှန်ပါ။" }, 404);
    if (method !== "GET") verifyPOSOrigin(request);
    const { token } = await getPOSSession();
    let endpoint = "/api/product-categories" + (base ? "" : `/${path.join("/")}`);
    const options: RequestInit = { method };
    if (method === "GET" && base) {
      const source = new URL(request.url).searchParams;
      const query = new URLSearchParams();
      for (const key of ["page", "size", "search", "active"]) {
        const value = source.get(key);
        if (value === null) continue;
        if (key === "page" || key === "size") {
          const n = Number(value);
          if (!/^\d+$/.test(value) || !Number.isSafeInteger(n) || n > (key === "size" ? 100 : 1000000) || (key === "size" && n < 1)) return json({ ok: false, message: "Pagination မမှန်ပါ။" }, 400);
        }
        if (key === "active" && !["true", "false"].includes(value)) return json({ ok: false, message: "Active filter မမှန်ပါ။" }, 400);
        if (key === "search" && value.length > 255) return json({ ok: false, message: "Search စာသား ရှည်လွန်းပါသည်။" }, 400);
        query.set(key, value);
      }
      if (query.size) endpoint += `?${query.toString()}`;
    }
    if (["POST", "PUT", "PATCH"].includes(method)) {
      const raw = await request.text();
      if (raw.length > 16000) return json({ ok: false, message: "Request အရွယ်အစား ကြီးလွန်းပါသည်။" }, 413);
      let data: unknown;
      try { data = JSON.parse(raw); } catch { return json({ ok: false, message: "JSON မမှန်ပါ။" }, 400); }
      if (!data || typeof data !== "object" || Array.isArray(data)) return json({ ok: false, message: "Request အချက်အလက် မမှန်ပါ။" }, 400);
      const input = data as Record<string, unknown>;
      const body: Record<string, unknown> = {};
      if (availability) {
        if (typeof input.active !== "boolean") return json({ ok: false, message: "Active status မမှန်ပါ။" }, 400);
        body.active = input.active;
      } else {
        if (typeof input.name !== "string" || !input.name.trim() || Array.from(input.name.trim()).length > 120) return json({ ok: false, message: "Category အမည် စစ်ဆေးပါ။" }, 400);
        body.name = input.name.trim();
        if (typeof input.code !== "string" || !input.code.trim() || Array.from(input.code.trim().toUpperCase()).length > 64) return json({ ok: false, message: "Category code စစ်ဆေးပါ။" }, 400);
        body.code = input.code.trim().toUpperCase();
        if (input.description != null && (typeof input.description !== "string" || Array.from(input.description).length > 1000)) return json({ ok: false, message: "Description စစ်ဆေးပါ။" }, 400);
        body.description = typeof input.description === "string" ? input.description.trim() || null : null;
        if (typeof input.active === "boolean") body.active = input.active;
        if (method === "PUT" && Number.isSafeInteger(input.version) && Number(input.version) >= 0) body.version = input.version;
      }
      options.headers = { "Content-Type": "application/json" };
      options.body = JSON.stringify(body);
    }
    submitted = method !== "GET";
    const data: unknown = await springRequest(endpoint, token, options);
    if (method === "GET" && (data === null || typeof data !== "object")) throw new POSApiError("Category Response မမှန်ပါ။", 502, "INVALID_CATEGORY_RESPONSE");
    if (data && typeof data === "object" && "ok" in data && data.ok === false) throw new POSApiError("Category လုပ်ဆောင်ချက်ကို အတည်မပြုနိုင်ပါ။", 502, "INVALID_CATEGORY_RESPONSE");
    return json(data ?? { ok: true }, method === "POST" ? 201 : 200);
  } catch (error) {
    const status = error instanceof POSApiError ? error.status : 500;
    const code = error instanceof POSApiError ? error.code : "CATEGORY_REQUEST_FAILED";
    const message = error instanceof POSApiError ? error.message : "Category API နှင့် ချိတ်ဆက်၍ မရပါ။";
    console.error("[Product Category API]", { method: request.method, status, code, submitted });
    return json({ ok: false, message, code, uncertain: submitted && status >= 500 }, status);
  }
}
export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;