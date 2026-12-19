import "server-only";
import { resolveAuthenticatedCurrency } from "./currency/server";
import { AuthError, authOrigin, authRequest } from "./auth";
import { validateSpringAccess } from "./spring-access";
import { refreshRequestId, tokenClaims, type SessionData } from "./shop-session";

async function upstreamError(response: Response): Promise<never> {
  const payload = await response.json().catch(() => null);
  const reason = [payload?.code, payload?.message, payload?.detail].join(" ");
  if (/PLAN_EXPIRED|SUBSCRIPTION_EXPIRED|plan.{0,20}expired|သက်တမ်းကုန်/i.test(reason))
    throw new AuthError("သင့် POS Plan သက်တမ်းကုန်ဆုံးသွားပါပြီ။", 403, "PLAN_EXPIRED");
  if (/allowed Origin/i.test(reason)) throw new AuthError("ဆိုင်လိပ်စာကို API မှာ ခွင့်ပြုထားမှု စစ်ဆေးပါ။", 503, "ORIGIN_NOT_ALLOWED");
  if (/BUSINESS_TYPE/.test(reason)) throw new AuthError("Mini Shop အကောင့်ဖြင့်သာ ဝင်ရောက်နိုင်ပါသည်။", 403, "BUSINESS_TYPE_NOT_ALLOWED");
  if (response.status === 429) throw new AuthError("ခဏစောင့်ပြီးမှ ပြန်ဝင်ကြည့်ပါ။", 429, "TOO_MANY_REQUESTS");
  if (response.status === 409) throw new AuthError("ဆိုင်အတွက် Device အသုံးပြုခွင့် အရေအတွက် ပြည့်နေပါသည်။", 409, "DEVICE_LIMIT");
  if (response.status === 503) throw new AuthError("Server နှင့် ချိတ်ဆက်၍ မရပါ။ ခဏနေ ပြန်ကြိုးစားပါ။", 503, "SERVICE_UNAVAILABLE");
  if (response.status === 504) throw new AuthError("Server ချိတ်ဆက်မှု အချိန်ကြာမြင့်နေပါသည်။ ပြန်ကြိုးစားပါ။", 504, "CONNECTION_TIMEOUT");
  if ([400, 401, 403, 404].includes(response.status)) throw new AuthError("ဆိုင်ကုဒ်၊ အသုံးပြုသူအမည် သို့မဟုတ် စကားဝှက်ကို စစ်ဆေးပါ။", 401, "INVALID_CREDENTIALS");
  throw new AuthError("ဆိုင် API ကို ခဏနေ ပြန်ချိတ်ကြည့်ပါ။", 502, "SPRING_API_ERROR");
}

async function sessionFromResponse(response: Response, deviceId: string, previous?: SessionData): Promise<SessionData> {
  if (!response.ok) return upstreamError(response);
  const p = await response.json().catch(() => null);
  if (typeof p?.businessType !== "string" || !p.businessType.trim()) throw new AuthError("ဆိုင်လုပ်ငန်းအမျိုးအစား သတ်မှတ်ထားခြင်း မရှိပါ။", 403, "BUSINESS_TYPE_MISSING");
  if (p.businessType !== "MINI_SHOP") throw new AuthError("Mini Shop အကောင့်ဖြင့်သာ ဝင်ရောက်နိုင်ပါသည်။", 403, "BUSINESS_TYPE_NOT_ALLOWED");
  const claims = typeof p.token === "string" ? tokenClaims(p.token) : null;
  if (!claims || claims.type !== "USER" || typeof claims.sid !== "string" || !claims.sid ||
      !Number.isSafeInteger(p.shopId) || p.shopId <= 0 || typeof p.username !== "string" || !p.username.trim()) {
    throw new AuthError("ဆိုင် API မှ Session အချက်အလက် မမှန်ပါ။", 502, "INVALID_SESSION_DATA");
  }
  // The backend verifies signature, revocation, current account and shop.
  const profile = await validateSpringAccess(p.token, p.shopId);
  if (claims.shopId !== p.shopId || claims.accountId !== profile.id || profile.username !== p.username ||
      (previous && (previous.id !== claims.sid || previous.userId !== profile.id || previous.shopId !== p.shopId))) {
    throw new AuthError("Session အချက်အလက် မကိုက်ညီပါ။", 502, "SESSION_IDENTITY_MISMATCH");
  }
  let refreshToken: string | null = null;
  let expiresAt = claims.exp * 1000;
  const refreshCookies = response.headers.getSetCookie().filter((c) => c.startsWith("pos_refresh="));
  if (refreshCookies.length > 1) throw new AuthError("Refresh Cookie မမှန်ပါ။", 502, "INVALID_REFRESH_COOKIE");
  if (refreshCookies.length === 1) {
    const c = refreshCookies[0];
    const token = /^pos_refresh=([A-Za-z0-9_-]+);/.exec(c)?.[1];
    const age = /;\s*Max-Age=(\d+)(?:;|$)/i.exec(c)?.[1];
    if (!token || !age || !Number.isSafeInteger(Number(age)) || Number(age) <= 0 || !/;\s*HttpOnly(?:;|$)/i.test(c))
      throw new AuthError("Refresh Cookie မမှန်ပါ။", 502, "INVALID_REFRESH_COOKIE");
    refreshToken = token;
    expiresAt = Date.now() + Number(age) * 1000;
  }
  if (previous && !refreshToken) throw new AuthError("Refresh Cookie မရရှိပါ။ ပြန်ဝင်ပေးပါ။", 502, "REFRESH_COOKIE_MISSING");
  if (previous) expiresAt = Math.min(previous.expiresAt, expiresAt);
  const currency = await resolveAuthenticatedCurrency(p.token, p.shopId, p, profile, previous?.currency);
  return {
    currency,
    version: 1, id: claims.sid, token: p.token, refreshToken, expiresAt,
    accessExpiresAt: Math.min(claims.exp * 1000, expiresAt), userId: profile.id,
    username: profile.username, shopId: profile.shopId, businessType: "MINI_SHOP", role: profile.role, deviceId,
  };
}

export async function springSignIn(input: unknown, deviceId: string) {
  const data = input as Record<string, unknown> | null;
  const shopCode = typeof data?.shopCode === "string" ? data.shopCode.trim().toUpperCase() : "";
  const username = typeof data?.username === "string" ? data.username.trim() : "";
  const password = typeof data?.password === "string" ? data.password : "";
  if (!shopCode || !username || !password.trim() || shopCode.length > 100 || username.length > 200 || password.length > 256) {
    throw new AuthError("ဆိုင်ကုဒ်၊ အသုံးပြုသူအမည်နှင့် စကားဝှက်ကို စစ်ဆေးပါ။", 400, "INVALID_INPUT");
  }
  const response = await authRequest("/api/auth/login", {
    method: "POST", headers: { "Content-Type": "application/json", Origin: authOrigin(), "X-Device-ID": deviceId, "X-Device-Name": "Binhlaig Mini Shop Web" },
    body: JSON.stringify({ shopCode, username, password }),
  });
  return sessionFromResponse(response, deviceId);
}

export async function refreshSession(session: SessionData) {
  if (!session.refreshToken || session.expiresAt <= Date.now()) throw new AuthError("Session သက်တမ်းကုန်ဆုံးပါပြီ။ အကောင့်ပြန်ဝင်ပေးပါ။", 401, "SESSION_EXPIRED");
  const response = await authRequest("/api/auth/refresh/idempotent", {
    method: "POST", headers: { Origin: authOrigin(), Cookie: `pos_refresh=${session.refreshToken}`, "X-Device-ID": session.deviceId, "X-Device-Name": "Binhlaig Mini Shop Web", "X-Refresh-Request-ID": refreshRequestId(session) },
  });
  // Never fall back to the replay-sensitive legacy refresh endpoint.
  if (response.headers.get("X-Refresh-Contract") !== "database-idempotency-v1") {
    throw new AuthError("Session ပြန်လည်ချိတ်ဆက်မှုကို Server မှ ပံ့ပိုးမထားပါ။ အကောင့်ပြန်ဝင်ပေးပါ။", 503, "REFRESH_CONTRACT_UNAVAILABLE");
  }
  if (response.status === 401) throw new AuthError("Session သက်တမ်းကုန်ဆုံးပါပြီ။ အကောင့်ပြန်ဝင်ပေးပါ။", 401, "SESSION_EXPIRED");
  return sessionFromResponse(response, session.deviceId, session);
}
