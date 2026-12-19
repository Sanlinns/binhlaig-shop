import "server-only";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { AuthError } from "@/lib/auth";
import { getSession } from "@/lib/session";
import { validateSpringAccess } from "@/lib/spring-access";
import { authorize, visitorCookie } from "@/lib/pos/share";
import { assertPOSRequestOrigin } from "@/lib/pos/staff-session";
import { POSApiError } from "@/lib/pos/server";
import { FACE_UNAVAILABLE, type FaceStatus } from "./types";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export function faceStatus(): FaceStatus {
  const enabled = process.env.FACE_AUTH_ENABLED === "true";
  return {
    ok: true, enabled, available: false, backendReady: false,
    enrollmentSupported: false, settingsSupported: false, registeredCount: null, updatedAt: null,
    code: enabled ? "FACE_BACKEND_UNAVAILABLE" : "FACE_DISABLED", message: FACE_UNAVAILABLE,
  };
}

async function requireFaceAccess(admin: boolean) {
  const shared = (await cookies()).get(visitorCookie)?.value;
  // A paired terminal must never gain management access through an owner cookie.
  if (shared) {
    if (admin) throw new POSApiError("ပိုင်ရှင် သို့မဟုတ် အုပ်ချုပ်သူသာ စီမံနိုင်ပါသည်။", 403, "FACE_ADMIN_REQUIRED");
    await authorize(shared); // Includes expiry, revocation, shop and active staff checks.
    return;
  }
  const session = await getSession();
  if (!session) throw new POSApiError("Session သက်တမ်းကုန်ဆုံးပါပြီ။", 401, "SESSION_REQUIRED");
  const profile = await validateSpringAccess(session.token, session.shopId);
  if (!["ADMIN", "OWNER"].includes(profile.role)) throw new POSApiError("ခွင့်ပြုချက် မရှိပါ။", 403, "FACE_ADMIN_REQUIRED");
}

export async function faceStatusResponse() {
  try {
    await requireFaceAccess(false);
    return NextResponse.json(faceStatus(), { headers });
  } catch (error) { return faceError(error); }
}

export async function faceUnavailableResponse(request: Request, admin: boolean) {
  try {
    assertPOSRequestOrigin(request);
    await requireFaceAccess(admin);
    // No backend contract: reject before reading or retaining any biometric body.
    // A future adapter must stream-limit the body, validate JPEG magic/size and
    // bind staff, shop, consent and challenge before forwarding (see docs).
    const length = Number(request.headers.get("content-length") ?? 0);
    if (!Number.isFinite(length) || length < 0 || length > 2 * 1024 * 1024 + 65536) {
      throw new POSApiError("ပုံအရွယ်အစား 2 MB ထက် မကျော်ရပါ။", 413, "FACE_BODY_TOO_LARGE");
    }
    const media = request.headers.get("content-type")?.split(";")[0];
    if (media !== "application/json" && media !== "multipart/form-data") {
      throw new POSApiError("Request Format မမှန်ပါ။", 415, "INVALID_CONTENT_TYPE");
    }
    return NextResponse.json({ ok: false, code: faceStatus().code, message: FACE_UNAVAILABLE }, { status: 503, headers });
  } catch (error) { return faceError(error); }
}

function faceError(error: unknown) {
  const known = error instanceof POSApiError || error instanceof AuthError;
  return NextResponse.json({ ok: false, code: known ? error.code : "FACE_UNAVAILABLE", message: known ? error.message : FACE_UNAVAILABLE }, { status: known ? error.status : 503, headers });
}
