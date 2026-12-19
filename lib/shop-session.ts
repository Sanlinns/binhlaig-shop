import "server-only";
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import { AuthError, authOrigin } from "./auth";

export const sessionCookie = "binhlaig_mini_shop_session";
export const deviceCookie = "binhlaig_mini_shop_device";

export type SessionData = {
  currency?: import("./currency/config").ShopCurrency;
  version: 1;
  id: string;
  token: string;
  refreshToken: string | null;
  expiresAt: number;
  accessExpiresAt: number;
  userId: number;
  username: string;
  shopId: number;
  businessType: "MINI_SHOP";
  role: string;
  deviceId: string;
};

function key() {
  const value = process.env.SHOP_SESSION_SECRET ?? "";
  const decoded = Buffer.from(value, "base64");
  if (decoded.length !== 32 || decoded.toString("base64") !== value) {
    throw new AuthError("SHOP_SESSION_SECRET တွင် random 32 bytes Base64 key လိုအပ်ပါသည်။", 503, "SESSION_CONFIG_MISSING");
  }
  return decoded;
}

function aad() {
  return Buffer.from(`binhlaig-mini-shop:v1:${authOrigin()}`);
}

export function sealSession(session: SessionData) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(aad());
  const data = Buffer.concat([cipher.update(JSON.stringify(session), "utf8"), cipher.final()]);
  const value = Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64url");
  if (value.length > 3800) throw new AuthError("Session အချက်အလက် အရွယ်အစား ကျော်လွန်နေပါသည်။", 502, "SESSION_TOO_LARGE");
  return value;
}

export function openSession(value: string | undefined, deviceId: string | undefined): SessionData | null {
  if (!value || !deviceId || value.length > 3800) return null;
  const secret = key();
  const additionalData = aad();
  try {
    const data = Buffer.from(value, "base64url");
    if (data.length < 29 || data.toString("base64url") !== value) return null;
    const decipher = createDecipheriv("aes-256-gcm", secret, data.subarray(0, 12));
    decipher.setAuthTag(data.subarray(12, 28));
    decipher.setAAD(additionalData);
    const s = JSON.parse(Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString("utf8")) as SessionData;
    if (s.version !== 1 || s.businessType !== "MINI_SHOP" || s.deviceId !== deviceId ||
        !Number.isSafeInteger(s.shopId) || s.shopId <= 0 || !Number.isSafeInteger(s.userId) || s.userId <= 0 ||
        typeof s.id !== "string" || !s.id || typeof s.token !== "string" || !s.token ||
        typeof s.username !== "string" || !s.username || typeof s.role !== "string" || !s.role ||
        !Number.isSafeInteger(s.expiresAt) || s.expiresAt <= Date.now() ||
        !Number.isSafeInteger(s.accessExpiresAt) || s.accessExpiresAt > s.expiresAt ||
        (s.refreshToken !== null && (typeof s.refreshToken !== "string" || !/^[A-Za-z0-9_-]+$/.test(s.refreshToken)))) return null;
    return s;
  } catch { return null; }
}

// Only inspect claims from Spring-issued credentials; verify the bearer with
// Spring's profile API before issuing any application session cookie.
export function tokenClaims(token: string) {
  try {
    if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) return null;
    const claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    return Number.isSafeInteger(claims.exp) && claims.exp * 1000 > Date.now() ? claims : null;
  } catch { return null; }
}

export function cookieOptions() {
  return { httpOnly: true, secure: process.env.NODE_ENV === "production" || authOrigin().startsWith("https://"), sameSite: "lax" as const, path: "/" };
}

export function refreshRequestId(session: SessionData) {
  // Stable across instances for one credential generation. The existing
  // backend database idempotency contract coordinates concurrent rotations.
  return createHmac("sha256", key()).update(JSON.stringify(["mini-shop-refresh-v1", session.id, session.refreshToken])).digest("hex");
}
