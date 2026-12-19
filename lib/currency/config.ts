export type ShopRegion = "MYANMAR" | "THAILAND" | "JAPAN";
export type CurrencyCode = "MMK" | "THB" | "JPY";
export type ShopCurrency = {
  region: ShopRegion; currencyCode: CurrencyCode; currencySymbol: string;
  currencyDecimalDigits: 0 | 2; currencyPosition: "BEFORE" | "AFTER";
  timezone: string; quickCashAmounts: readonly number[];
};
export const SHOP_CURRENCIES: Readonly<Record<ShopRegion, ShopCurrency>> = {
  MYANMAR: { region: "MYANMAR", currencyCode: "MMK", currencySymbol: "ကျပ်", currencyDecimalDigits: 0, currencyPosition: "AFTER", timezone: "Asia/Yangon", quickCashAmounts: [500,1000,2000,5000,10000,20000,50000] },
  THAILAND: { region: "THAILAND", currencyCode: "THB", currencySymbol: "฿", currencyDecimalDigits: 2, currencyPosition: "BEFORE", timezone: "Asia/Bangkok", quickCashAmounts: [20,50,100,500,1000] },
  JAPAN: { region: "JAPAN", currencyCode: "JPY", currencySymbol: "¥", currencyDecimalDigits: 0, currencyPosition: "BEFORE", timezone: "Asia/Tokyo", quickCashAmounts: [1000,2000,5000,10000] },
};
export function resolveShopCurrency(...sources: unknown[]): ShopCurrency {
  const rows = sources.filter((s): s is Record<string, unknown> => !!s && typeof s === "object");
  const region = rows.find(s => s.region != null)?.region;
  if (typeof region !== "string" || !Object.hasOwn(SHOP_CURRENCIES, region)) throw new Error("ဆိုင်၏ Region & Currency သတ်မှတ်ချက် မရှိပါ။ စီမံခန့်ခွဲသူကို ဆက်သွယ်ပါ။");
  const config = SHOP_CURRENCIES[region as ShopRegion];
  for (const row of rows) for (const field of ["region", "currencyCode", "currencyDecimalDigits", "currencyPosition", "timezone"] as const) {
    if (row[field] != null && row[field] !== config[field]) throw new Error("ဆိုင်၏ Region & Currency သတ်မှတ်ချက် မကိုက်ညီပါ။");
  }
  for (const row of rows) if (row.currencySymbol != null && row.currencySymbol !== config.currencySymbol && !(region === "MYANMAR" && row.currencySymbol === "Ks")) throw new Error("ဆိုင်၏ Currency Symbol မကိုက်ညီပါ။");
  return { ...config, quickCashAmounts: [...config.quickCashAmounts] };
}

// Receipt currency is historical data. A code-only receipt can be resolved
// through the same approved mapping without changing the active shop.
export function resolveReceiptCurrency(metadata: Record<string, unknown> | null, shop: ShopCurrency): ShopCurrency {
  if (!metadata) return shop;
  if (metadata.region == null && metadata.currencyCode == null) return resolveShopCurrency(metadata, shop);
  const config = Object.values(SHOP_CURRENCIES).find(c => c.currencyCode === metadata.currencyCode);
  return resolveShopCurrency(metadata, metadata.region == null ? config : undefined);
}
