import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { assertAuthOrigin, AuthError, authOrigin, authRequest } from "@/lib/auth";
import { getSession } from "@/lib/session";
import { cookieOptions, deviceCookie, tokenClaims } from "@/lib/shop-session";
import { POSApiError } from "./server";
import { POS_STAFF_COOKIE, POS_IDLE_TIMEOUT_MS, isPOSStaffRole, type POSStaffSession } from "./staff-types";

type PrivateSession = { public: POSStaffSession; token: string; ownerId: string; deviceId: string; shopCode: string };
function key() {
  const secret = process.env.SHOP_SESSION_SECRET ?? "";
  const value = Buffer.from(secret, "base64");
  if (value.length !== 32 || value.toString("base64") !== secret) throw new POSApiError("Session configuration မမှန်ပါ။", 503, "SESSION_CONFIG_MISSING");
  return value;
}
function context() { return Buffer.from(`binhlaig-pos-staff:v1:${authOrigin()}`); }
function seal(value: PrivateSession) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(context());
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
  const result = Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
  if (result.length > 3800) throw new POSApiError("Session အချက်အလက် မမှန်ပါ။", 502, "SESSION_TOO_LARGE");
  return result;
}
function open(value: string | undefined): PrivateSession | null {
  if (!value || value.length > 3800) return null;
  const secret = key();
  try {
    const bytes = Buffer.from(value, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", secret, bytes.subarray(0, 12));
    decipher.setAAD(context()); decipher.setAuthTag(bytes.subarray(12, 28));
    return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString());
  } catch { return null; }
}
export function assertPOSRequestOrigin(request: Request) {
  try { assertAuthOrigin(request); } catch (e) { if (e instanceof AuthError) throw new POSApiError(e.message, e.status, e.code); throw e; }
}
async function owner() {
  const session = await getSession();
  if (!session) throw new POSApiError("ဆိုင်အကောင့် ပြန်ဝင်ပေးပါ။", 401, "OWNER_SESSION_REQUIRED");
  return session;
}
async function verify(token: string, shopId: number, shopCode: string) {
  const response = await authRequest("/api/me/shop", { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) throw new POSApiError("Staff Session ကို အတည်မပြုနိုင်ပါ။", response.status, "STAFF_SESSION_REJECTED");
  const shop = await response.json();
  if (shop.shopId !== shopId || shop.shopCode !== shopCode || shop.businessType !== "MINI_SHOP") throw new POSApiError("ဤဆိုင်မှသာ ဝင်ရောက်နိုင်ပါသည်။", 403, "STAFF_FORBIDDEN");
}
async function write(value: PrivateSession) {
  (await cookies()).set(POS_STAFF_COOKIE, seal(value), { ...cookieOptions(), expires: new Date(value.public.expiresAt) });
}
export async function createPOSStaffSession(staffId: number, password: string): Promise<POSStaffSession> {
  const session = await owner();
  if (!Number.isSafeInteger(staffId) || staffId <= 0) throw new POSApiError("Staff ID မှန်ကန်စွာ ထည့်ပါ။", 400, "INVALID_STAFF_ID");
  if (typeof password !== "string" || !password.trim() || password.length > 256) throw new POSApiError("Staff စကားဝှက် ထည့်ပေးပါ။", 400, "PASSWORD_REQUIRED");
  const claims = tokenClaims(session.token);
  const deviceId = (await cookies()).get(deviceCookie)?.value;
  if (!claims?.shopCode || !deviceId) throw new POSApiError("ဆိုင်အကောင့် ပြန်ဝင်ပေးပါ။", 401, "OWNER_SESSION_REQUIRED");
  const response = await authRequest("/api/auth/staff/login", { method: "POST", headers: { "Content-Type": "application/json", Origin: authOrigin(), "X-Device-ID": deviceId, "X-Device-Name": "Binhlaig Mini Shop POS" }, body: JSON.stringify({ shopCode: claims.shopCode, staffId, password }) });
  if (!response.ok) throw new POSApiError("Staff ID သို့မဟုတ် စကားဝှက်ဖြင့် ဝင်ရောက်၍မရပါ။", response.status, "STAFF_LOGIN_REJECTED");
  const p = await response.json();
  const c = typeof p.token === "string" ? tokenClaims(p.token) : null;
  if (!c || c.type !== "STAFF" || typeof c.sid !== "string" || !c.sid || !Number.isSafeInteger(c.accountId) || c.accountId <= 0 || c.staffId !== staffId || p.staffId !== staffId || c.shopId !== session.shopId || p.shopId !== session.shopId || c.shopCode !== claims.shopCode || p.shopCode !== claims.shopCode || p.businessType !== "MINI_SHOP" || c.businessType !== "MINI_SHOP" || !isPOSStaffRole(p.role) || c.role !== p.role || typeof p.username !== "string" || !p.username.trim()) throw new POSApiError("ဤဝန်ထမ်းတွင် POS အသုံးပြုခွင့် မရှိပါ။", 403, "STAFF_FORBIDDEN");
  await verify(p.token, session.shopId, claims.shopCode);
  const now = new Date().toISOString();
  const pub: POSStaffSession = { staff: { id: c.accountId, staffId, fullName: p.username, shopId: session.shopId, role: p.role, imageUrl: typeof p.imageUrl === "string" ? p.imageUrl : null }, loginAt: now, lastActivityAt: now, expiresAt: new Date(Math.min(c.exp * 1000, session.session.expiresAt.getTime())).toISOString() };
  await write({ public: pub, token: p.token, ownerId: session.session.id, deviceId, shopCode: claims.shopCode });
  return pub;
}
async function read(): Promise<PrivateSession | null> {
  await connection();
  const session = await owner();
  const jar = await cookies();
  const value = open(jar.get(POS_STAFF_COOKIE)?.value);
  if (!value) return null;
  const now = Date.now(), p = value.public;
  if (value.ownerId !== session.session.id || value.deviceId !== jar.get(deviceCookie)?.value || p.staff.shopId !== session.shopId || !isPOSStaffRole(p.staff.role) || !Number.isFinite(Date.parse(p.expiresAt)) || Date.parse(p.expiresAt) <= now || !Number.isFinite(Date.parse(p.lastActivityAt)) || Date.parse(p.lastActivityAt) > now || now - Date.parse(p.lastActivityAt) >= POS_IDLE_TIMEOUT_MS || !tokenClaims(value.token)) return null;
  await verify(value.token, session.shopId, value.shopCode);
  return value;
}
export async function getPOSStaffSession() { return (await read())?.public ?? null; }
export async function requirePOSStaffSession() {
  const session = await getPOSStaffSession();
  if (!session) throw new POSApiError("Staff Session သက်တမ်းကုန်သွားပါပြီ။", 401, "STAFF_SESSION_EXPIRED");
  return session;
}
export async function touchPOSStaffSession() {
  const value = await read();
  if (!value) return null;
  value.public.lastActivityAt = new Date().toISOString();
  await write(value); return value.public;
}
export async function destroyPOSStaffSession() {
  const jar = await cookies();
  const value = open(jar.get(POS_STAFF_COOKIE)?.value);
  try {
    if (value) {
      const response = await authRequest("/api/auth/logout", { method: "POST", headers: { Authorization: `Bearer ${value.token}`, Origin: authOrigin() } });
      if (!response.ok && response.status !== 401) throw new POSApiError("Staff logout မအောင်မြင်ပါ။", response.status, "STAFF_LOGOUT_FAILED");
    }
  } finally { jar.set(POS_STAFF_COOKIE, "", { ...cookieOptions(), maxAge: 0 }); }
}
