import { AuthError } from "@/lib/auth";
import { NextResponse } from "next/server";
import { assertPOSRequestOrigin, createPOSStaffSession } from "@/lib/pos/staff-session";
import { POSApiError } from "@/lib/pos/server";
import { parsePOSStaffId, POS_IDLE_TIMEOUT_MS } from "@/lib/pos/staff-types";
export async function POST(request: Request) {
  const started = performance.now();
  try {
    assertPOSRequestOrigin(request);
    if (!request.headers.get("content-type")?.startsWith("application/json")) throw new POSApiError("Request Format မမှန်ပါ။", 415, "INVALID_CONTENT_TYPE");
    const body = await request.json().catch(() => null);
    const staffId = parsePOSStaffId(body?.staffId);
    if (!staffId) throw new POSApiError("Staff ID မှန်ကန်စွာ ထည့်ပါ။", 400, "INVALID_STAFF_ID");
    const session = await createPOSStaffSession(staffId, typeof body?.password === "string" ? body.password : "");
    return NextResponse.json({ ok: true, staff: session.staff, session, idleTimeoutMs: POS_IDLE_TIMEOUT_MS }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const known = error instanceof POSApiError || error instanceof AuthError;
    const status = known ? error.status : 500;
    const code = known ? error.code : "STAFF_LOGIN_FAILED";
    console.error("[POS staff login]", { path: "/api/pos/staff/login", stage: "authentication", status, code, duration: performance.now() - started });
    return NextResponse.json({ ok: false, code, message: known ? error.message : "Staff Login မအောင်မြင်ပါ။" }, { status, headers: { "Cache-Control": "no-store" } });
  }
}
