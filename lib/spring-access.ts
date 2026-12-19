import "server-only";
import { AuthError, authRequest } from "./auth";

export type SpringProfile = { id: number; shopId: number; username: string; role: string; businessType: string; active: boolean; region?: unknown; timezone?: unknown; currencyCode?: unknown; currencySymbol?: unknown; currencyDecimalDigits?: unknown; currencyPosition?: unknown };

export async function validateSpringAccess(token: string, expectedShopId: number): Promise<SpringProfile> {
  const response = await authRequest("/api/me/profile", { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } });
  if (!response.ok) throw new AuthError(
    response.status === 401 ? "Session သက်တမ်းကုန်ဆုံးပါပြီ။ အကောင့်ပြန်ဝင်ပေးပါ။" : "ဆိုင်အကောင့်ကို အတည်ပြု၍ မရပါ။",
    [401, 403, 429, 503, 504].includes(response.status) ? response.status : 502, "PROFILE_REJECTED",
  );
  const p = await response.json().catch(() => null);
  if (p?.businessType !== "MINI_SHOP") throw new AuthError("Mini Shop အကောင့်ဖြင့်သာ ဝင်ရောက်နိုင်ပါသည်။", 403, "BUSINESS_TYPE_NOT_ALLOWED");
  if (!Number.isSafeInteger(p.id) || p.id <= 0 || p.shopId !== expectedShopId || p.active === false ||
      typeof p.username !== "string" || !p.username.trim() || typeof p.role !== "string" || !p.role) {
    throw new AuthError("ဆိုင်အကောင့် အချက်အလက် မမှန်ပါ။", 502, "INVALID_PROFILE");
  }
  return p;
}
