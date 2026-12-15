import "server-only";
import { cookies } from "next/headers";
import { assertAuthOrigin, AuthError } from "@/lib/auth";
import { cookieOptions } from "@/lib/shop-session";
import { getPOSSession, POSApiError } from "./server";
import { POS_STAFF_COOKIE, type POSStaffSession } from "./staff-types";

export function assertPOSRequestOrigin(request: Request) {
  try { assertAuthOrigin(request); } catch (error) {
    if (error instanceof AuthError) throw new POSApiError(error.message, error.status, error.code);
    throw error;
  }
}

// The existing selector has no password/PIN and depended on durable attempt
// limits and single-active-session invalidation. A stateless cookie cannot
// preserve those controls. Do not authorize checkout using an ID lookup or an
// old staff cookie. Spring's password login is a different account workflow.
function unavailable(): never {
  throw new POSApiError(
    "Staff လုံခြုံရေး အတည်ပြုမှုကို လက်ရှိ API ဖြင့် မပံ့ပိုးနိုင်သေးပါ။ POS ကို ယာယီပိတ်ထားပါသည်။",
    503, "STAFF_AUTH_UNAVAILABLE",
  );
}

export async function createPOSStaffSession(staffId: number): Promise<POSStaffSession> {
  if (!Number.isSafeInteger(staffId) || staffId <= 0) throw new POSApiError("Staff ID မမှန်ပါ။", 400, "INVALID_STAFF_ID");
  await getPOSSession();
  return unavailable();
}

export async function getPOSStaffSession(): Promise<POSStaffSession | null> {
  return null;
}

export async function requirePOSStaffSession(): Promise<POSStaffSession> {
  await getPOSSession();
  return unavailable();
}

export async function touchPOSStaffSession(): Promise<POSStaffSession | null> {
  await getPOSSession();
  return unavailable();
}

export async function destroyPOSStaffSession() {
  (await cookies()).set(POS_STAFF_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
}
