import "server-only";
import { POSApiError, springRequest } from "@/lib/pos/server";
import { validCurrency, validId, type MarketStore, type ProductPage, type StoreInput, type Currency } from "./type";

const base = "/api/market/merchant";
const invalid = () => new POSApiError("Online Market API response မမှန်ပါ။", 502, "MARKET_INVALID_RESPONSE");
const object = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw invalid();
  return value as Record<string, unknown>;
};
const string = (value: unknown): string => {
  if (typeof value !== "string") throw invalid();
  return value;
};
const nullable = (value: unknown): string | null => value == null ? null : string(value);
const bool = (value: unknown): boolean => {
  if (typeof value !== "boolean") throw invalid();
  return value;
};
const integer = (value: unknown): number => {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) throw invalid();
  return value;
};
function parseStore(data: unknown): MarketStore {
  const s = object(data);
  if (!validId(s.id) || !validId(s.shopId) || !validCurrency(s.currency)) throw invalid();
  const slug = string(s.slug);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw invalid();
  return {
    id: s.id, shopId: s.shopId, currency: s.currency, slug, name: string(s.name),
    description: nullable(s.description), logoUrl: nullable(s.logoUrl), coverImageUrl: nullable(s.coverImageUrl),
    status: string(s.status), published: bool(s.published), deliveryEnabled: bool(s.deliveryEnabled), pickupEnabled: bool(s.pickupEnabled),
  };
}

export async function loadStore(token: string): Promise<MarketStore | null> {
  try { return parseStore(await springRequest(base + "/store", token)); }
  catch (error) {
    if (error instanceof POSApiError && error.status === 404 && /online store not registered/i.test(error.message)) return null;
    throw error;
  }
}

export async function loadProducts(token: string, page: number, search: string): Promise<ProductPage> {
  const query = new URLSearchParams({ page: String(page), size: "24", search });
  const data = object(await springRequest(base + "/products?" + query, token));
  if (!Array.isArray(data.items)) throw invalid();
  const items = data.items.map((value) => {
    const p = object(value);
    if (!validId(p.id)) throw invalid();
    const price = p.price == null ? null : p.price;
    if (price !== null && (typeof price !== "number" || !Number.isFinite(price))) throw invalid();
    return { id: p.id, name: string(p.name), price, unit: nullable(p.unit), category: nullable(p.category), imagePath: nullable(p.imagePath), published: bool(p.published) };
  });
  return { items, page: integer(data.page), size: integer(data.size), totalElements: integer(data.totalElements), totalPages: integer(data.totalPages) };
}

const json = (method: string, data: unknown): RequestInit => ({
  method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
});
export async function writeStore(token: string, mode: "create" | "update", input: StoreInput, currency: Currency) {
  return parseStore(await springRequest(base + "/store", token, json(mode === "create" ? "POST" : "PATCH", { ...input, currency })));
}
export async function writeStorePublication(token: string, published: boolean) {
  const store = parseStore(await springRequest(base + "/store/publication", token, json("PATCH", { published })));
  if (store.published !== published) throw invalid();
}
export async function writeProductPublication(token: string, id: string, published: boolean) {
  const result = object(await springRequest(base + "/products/" + id + "/publication", token, json("PUT", { published })));
  if (result.productId !== id || result.published !== published) throw invalid();
}

export function marketError(error: unknown, mutation = false): string {
  if (error instanceof POSApiError) {
    if (error.status === 401) return "Session သက်တမ်းကုန်ဆုံးပါပြီ။ ပြန်ဝင်ပါ။";
    if (error.status === 403) return "ဆိုင်ပိုင်ရှင်ခွင့်ပြုချက် သို့မဟုတ် Online Market အသုံးပြုခွင့် မရှိပါ။";
    if (error.status === 409) return "ဆိုင်အမည် URL ထပ်နေခြင်း၊ သို့မဟုတ် ပစ္စည်း၏ လက်ကျန်၊ စျေးနှုန်း၊ ယူနစ်နှင့် ရောင်းချနိုင်မှုကို စစ်ဆေးပါ။";
    if (error.status === 400) return "ဖြည့်ထားသော အချက်အလက်ကို ပြန်စစ်ပါ။";
    if (error.status === 404) return "ဆိုင်၊ ကုန်ပစ္စည်း သို့မဟုတ် Market API မတွေ့ပါ။";
    if (error.status === 503) return error.code === "MARKET_UNAVAILABLE" ? "Online Market is unavailable because its backend configuration is disabled or invalid. Ask the administrator to check Market configuration and restart Spring Boot." : "The POS backend is unavailable. Check its connection and configuration.";
  }
  return mutation ? "လုပ်ဆောင်ချက် အောင်မြင်ကြောင်း မအတည်ပြုနိုင်ပါ။ စာမျက်နှာ Refresh လုပ်ပြီး အခြေအနေ ပြန်စစ်ပါ။" : "Online Market အချက်အလက် ရယူ၍ မရပါ။ ခဏနေ ပြန်ကြိုးစားပါ။";
}
