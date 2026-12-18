import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { assertAuthOrigin, AuthError, authOrigin } from "@/lib/auth";
import { getSession } from "@/lib/session";
import { cookieOptions, deviceCookie, tokenClaims } from "@/lib/shop-session";
import { POSApiError, springRequest } from "./server";
import { POS_STAFF_COOKIE, POS_IDLE_TIMEOUT_MS, isPOSStaffRole, type POSStaffSession } from "./staff-types";

type PrivateSession = { public: POSStaffSession; ownerId: string; deviceId: string };
function key() {
  const secret = process.env.SHOP_SESSION_SECRET ?? "";
  const value = Buffer.from(secret, "base64");
  if (value.length !== 32 || value.toString("base64") !== secret) throw new POSApiError("Session configuration မမှန်ပါ။", 503, "SESSION_CONFIG_MISSING");
  return value;
}
function context() { return Buffer.from(`binhlaig-pos-cashier:v3:${authOrigin()}`); }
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
async function lookup(session: Awaited<ReturnType<typeof owner>>, staffId: number) {
  const claims = tokenClaims(session.token);
  if (!claims || claims.type !== "USER" || !["ADMIN", "OWNER"].includes(claims.role)) throw new POSApiError("ဆိုင်အကောင့်တွင် ခွင့်ပြုချက် မရှိပါ။", 403, "OWNER_PERMISSION_REQUIRED");
  const records = await springRequest("/api/staff", session.token);
  if (!Array.isArray(records)) throw new POSApiError("Staff အချက်အလက် မမှန်ပါ။", 502, "INVALID_STAFF_RESPONSE");
  const matches = records.filter((r) => r.staffId === staffId);
  const r = matches.length === 1 ? matches[0] : null;
  if (!r || r.shopId !== session.shopId || r.status !== "ACTIVE" || !isPOSStaffRole(r.role) || !Number.isSafeInteger(r.id) || r.id <= 0 || !Number.isSafeInteger(r.staffId) || r.staffId <= 0 || typeof r.fullName !== "string" || !r.fullName.trim()) throw new POSApiError("ဤဆိုင်တွင် အသုံးပြုနိုင်သော Staff ID မတွေ့ပါ။", 403, "STAFF_UNAVAILABLE");
  return { id: r.id, staffId: r.staffId, fullName: r.fullName, shopId: r.shopId, role: r.role, imageUrl: typeof r.imageUrl === "string" ? r.imageUrl : null };
}
async function write(value: PrivateSession) {
  (await cookies()).set(POS_STAFF_COOKIE, seal(value), { ...cookieOptions(), expires: new Date(value.public.expiresAt) });
}
export async function createPOSStaffSession(staffId: number): Promise<POSStaffSession> {
  const session = await owner();
  if (!Number.isSafeInteger(staffId) || staffId <= 0) throw new POSApiError("Staff ID မှန်ကန်စွာ ထည့်ပါ။", 400, "INVALID_STAFF_ID");
  const deviceId = (await cookies()).get(deviceCookie)?.value;
  if (!deviceId) throw new POSApiError("ဆိုင်အကောင့် ပြန်ဝင်ပေးပါ။", 401, "OWNER_SESSION_REQUIRED");
  const staff = await lookup(session, staffId);
  const time = Date.now();
  const now = new Date(time).toISOString();
  const pub: POSStaffSession = { staff, loginAt: now, lastActivityAt: now, expiresAt: new Date(time + POS_IDLE_TIMEOUT_MS).toISOString() };
  await write({ public: pub, ownerId: session.session.id, deviceId });
  return pub;
}
async function read(): Promise<PrivateSession | null> {
  await connection();
  const session = await owner();
  const jar = await cookies();
  const value = open(jar.get(POS_STAFF_COOKIE)?.value);
  if (!value) return null;
  const now = Date.now(), p = value.public;
  if (value.ownerId !== session.session.id || value.deviceId !== jar.get(deviceCookie)?.value || p.staff.shopId !== session.shopId || !isPOSStaffRole(p.staff.role) || !Number.isFinite(Date.parse(p.expiresAt)) || Date.parse(p.expiresAt) <= now || !Number.isFinite(Date.parse(p.lastActivityAt)) || Date.parse(p.lastActivityAt) > now || now - Date.parse(p.lastActivityAt) >= POS_IDLE_TIMEOUT_MS) return null;
  const fresh = await lookup(session, p.staff.staffId);
  if (fresh.id !== p.staff.id || fresh.role !== p.staff.role || Date.now() >= Date.parse(p.expiresAt)) return null;
  value.public.staff = fresh;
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
  const now = Date.now();
  if (now >= Date.parse(value.public.expiresAt)) return null;
  value.public.lastActivityAt = new Date(now).toISOString();
  value.public.expiresAt = new Date(now + POS_IDLE_TIMEOUT_MS).toISOString();
  await write(value); return value.public;
}
export async function destroyPOSStaffSession() {
  (await cookies()).set(POS_STAFF_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
}
