import "server-only";
import { AuthError, authRequest } from "@/lib/auth";
import { resolveShopCurrency } from "./config";

// /api/receipt-settings/my-shop is already used by this application.
// Its shopId must match before accepting metadata for legacy sessions.
export async function resolveAuthenticatedCurrency(token: string, shopId: number, ...sources: unknown[]) {
  try {
    const hasRegion = sources.some(source => source && typeof source === "object" && "region" in source && source.region != null);
    if (!hasRegion) {
      const response = await authRequest("/api/receipt-settings/my-shop", { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } });
      if (!response.ok) throw new AuthError("ဆိုင်၏ သတ်မှတ်ချက်များကို ရယူ၍ မရပါ။ နောက်မှ ပြန်ကြိုးစားပါ။", response.status === 401 ? 401 : 503, "SHOP_SETTINGS_UNAVAILABLE");
      const settings = await response.json().catch(() => null);
      if (settings?.shopId !== shopId) throw new Error("ဆိုင်၏ Region & Currency သတ်မှတ်ချက် မရရှိပါ။");
      sources.push(settings);
    }
    return resolveShopCurrency(...sources);
  } catch (error) {
    if (error instanceof AuthError) throw error;
    throw new AuthError(error instanceof Error ? error.message : "Currency configuration missing", 409, "SHOP_CURRENCY_CONFIGURATION");
  }
}
