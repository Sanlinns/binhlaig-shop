export type Currency = "MMK" | "JPY" | "THB";

export type StoreInput = {
  name: string;
  slug: string;
  description: string;
  logoUrl: string;
  coverImageUrl: string;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
};

export type MarketStore = Omit<StoreInput, "description" | "logoUrl" | "coverImageUrl"> & {
  id: string;
  shopId: string;
  description: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  currency: Currency;
  status: string;
  published: boolean;
};

export type MarketProduct = {
  id: string;
  name: string;
  price: number | null;
  unit: string | null;
  category: string | null;
  imagePath: string | null;
  published: boolean;
};

export type ProductPage = {
  items: MarketProduct[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

export type ActionResult = { ok: true } | { ok: false; message: string };

export const EMPTY_STORE: StoreInput = {
  name: "", slug: "", description: "", logoUrl: "", coverImageUrl: "",
  deliveryEnabled: true, pickupEnabled: true,
};

export function validCurrency(value: unknown): value is Currency {
  return value === "MMK" || value === "JPY" || value === "THB";
}

export function validId(value: unknown): value is string {
  return typeof value === "string" && /^[1-9]\d{0,18}$/.test(value) &&
    BigInt(value) <= BigInt("9223372036854775807");
}

export function validImage(value: string) {
  if (!value) return true;
  if (value.length > 512 || /[\s\\]/.test(value)) return false;
  if (/^\/uploads\/[a-zA-Z0-9_./-]+$/.test(value)) {
    return !value.split("/").some(part => part === ".." || part === ".");
  }
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch { return false; }
}

export function validateStore(input: unknown): StoreInput {
  if (!input || typeof input !== "object") throw new Error("ဆိုင်အချက်အလက် မှားနေပါသည်။");
  const raw = input as Record<string, unknown>;
  const field = (key: string) => {
    if (typeof raw[key] !== "string") throw new Error("ဆိုင်အချက်အလက် မှားနေပါသည်။");
    return raw[key].trim();
  };
  const name = field("name"), slug = field("slug"), description = field("description");
  const logoUrl = field("logoUrl"), coverImageUrl = field("coverImageUrl");
  if (!name || name.length > 180) throw new Error("ဆိုင်အမည် ဖြည့်ပါ (အများဆုံး 180)။");
  if (slug.length > 80 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error("URL အမည်ကို စာလုံးအသေး၊ နံပါတ်နှင့် hyphen ဖြင့် ရေးပါ။");
  if (description.length > 2000) throw new Error("ဖော်ပြချက် စာလုံး 2000 ထက်မပိုရပါ။");
  if (!validImage(logoUrl) || !validImage(coverImageUrl)) throw new Error("ပုံလင့်ခ်သည် HTTPS သို့မဟုတ် /uploads/ လမ်းကြောင်း ဖြစ်ရပါမည်။");
  if (typeof raw.deliveryEnabled !== "boolean" || typeof raw.pickupEnabled !== "boolean") {
    throw new Error("ပို့ဆောင်မှု ရွေးချယ်ချက် မှားနေပါသည်။");
  }
  return { name, slug, description, logoUrl, coverImageUrl, deliveryEnabled: raw.deliveryEnabled, pickupEnabled: raw.pickupEnabled };
}
