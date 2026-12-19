import "server-only";
import { resolveAuthenticatedCurrency } from "./currency/server";
import { connection } from "next/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AuthError } from "./auth";
import { validateSpringAccess } from "./spring-access";
import { cookieOptions, deviceCookie, openSession, sealSession, sessionCookie, type SessionData } from "./shop-session";
import { POS_STAFF_COOKIE } from "./pos/staff-types";

export async function getSession() {
  await connection();
  const jar = await cookies();
  const data = openSession(jar.get(sessionCookie)?.value, jar.get(deviceCookie)?.value);
  if (!data || data.accessExpiresAt <= Date.now()) return null;
  let currency;
  try {
    const profile = await validateSpringAccess(data.token, data.shopId);
    if (profile.id !== data.userId || profile.username !== data.username) return null;
    currency = await resolveAuthenticatedCurrency(data.token, data.shopId, profile, data.currency);
  } catch (error) {
    if (error instanceof AuthError && error.status === 401) return null;
    throw error;
  }
  return { currency, token: data.token, user: { id: String(data.userId), name: data.username }, session: { id: data.id, expiresAt: new Date(data.accessExpiresAt) }, shopId: data.shopId, businessType: data.businessType };
}

export async function requireSession() {
  const session = await getSession();
  if (!session) {
    const present = (await cookies()).has(sessionCookie);
    redirect(present ? "/sign-in?expired=1" : "/sign-in");
  }
  return session;
}

export async function createSession(data: SessionData) {
  const jar = await cookies();
  const sealed = sealSession(data);
  jar.set(POS_STAFF_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
  jar.set(sessionCookie, sealed, { ...cookieOptions(), expires: new Date(data.expiresAt) });
  jar.set(deviceCookie, data.deviceId, { ...cookieOptions(), maxAge: 60 * 60 * 24 * 365 });
}

export async function clearSession() {
  const jar = await cookies();
  const retired = [sessionCookie, deviceCookie, POS_STAFF_COOKIE, "binhlaig_shop_spring", "binhlaig_shop_access", "binhlaig_shop_refresh", "binhlaig_shop_device"];
  for (const cookie of jar.getAll()) {
    if (cookie.name.startsWith("binhlaig_mini_shop.") || cookie.name.startsWith("__Secure-binhlaig_mini_shop.")) retired.push(cookie.name);
  }
  for (const name of new Set(retired)) jar.set(name, "", { ...cookieOptions(), maxAge: 0 });
}
