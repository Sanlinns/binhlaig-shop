import "server-only";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { AuthError, authRequest } from "@/lib/auth";
import { getSession } from "@/lib/session";
import { validateSpringAccess } from "@/lib/spring-access";
import { authorize, visitorCookie } from "@/lib/pos/share";
import { assertPOSRequestOrigin } from "@/lib/pos/staff-session";
import { POSApiError } from "@/lib/pos/server";
import { FACE_UNAVAILABLE, type FaceStatus } from "./types";
import { getFaceFeatureConfig } from "./config";
import { faceMessage } from "./messages";
import { asRecord, faceErrorCode, isFaceStatusResponse, normalizeFaceSettings, normalizeFaceStatus, type FaceSettingsSnapshot } from "./normalize-status";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const base = "/api/staff/face";
const flag = () => getFaceFeatureConfig().frontendEnabled;
type Access = { token: string; sharedStaffId?: number };
class BackendError extends POSApiError {
  constructor(status: number, code: string) { super(faceMessage(code), status, code); }
}
async function requireFaceAccess(admin: boolean): Promise<Access> {
  const shared = (await cookies()).get(visitorCookie)?.value;
  if (shared) {
    if (admin) throw new POSApiError("ပိုင်ရှင် သို့မဟုတ် အုပ်ချုပ်သူသာ စီမံနိုင်ပါသည်။", 403, "FACE_ADMIN_REQUIRED");
    const access = await authorize(shared);
    return { token: access.token, sharedStaffId: access.staff.id };
  }
  const session = await getSession();
  if (!session) throw new POSApiError("အကောင့် ပြန်ဝင်ပေးပါ။", 401, "SESSION_REQUIRED");
  const profile = await validateSpringAccess(session.token, session.shopId);
  if (!["ADMIN", "OWNER"].includes(profile.role)) throw new POSApiError("ခွင့်ပြုချက် မရှိပါ။", 403, "FACE_ADMIN_REQUIRED");
  return { token: session.token };
}
// Only server-held credentials are forwarded. Never log biometric bodies/results.
async function upstream(access: Access, path: string, options: RequestInit = {}) {
  const requestHeaders = new Headers(options.headers);
  requestHeaders.set("Authorization", `Bearer ${access.token}`);
  requestHeaders.set("Accept", "application/json");
  const response = await authRequest(`${base}${path}`, {
    ...options, headers: requestHeaders,
  });
  const data: unknown = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const code = faceErrorCode(asRecord(data)?.code) ?? `SPRING_HTTP_${response.status}`;
    if (process.env.NODE_ENV === "development") console.warn("[Face API]", { operation: path.replace(/\d+/g, ":id"), status: response.status, code });
    throw new BackendError(response.status, code);
  }
  return { data, status: response.status };
}
const isAuthFailure = (error: unknown) => (error instanceof BackendError || error instanceof AuthError) && [401, 403].includes(error.status);
const errorCode = (error: unknown) => error instanceof POSApiError || error instanceof AuthError ? error.code ?? "FACE_BACKEND_UNAVAILABLE" : "FACE_BACKEND_UNAVAILABLE";

async function readSettings(access: Access, declaredSupport: boolean | null): Promise<{ snapshot: FaceSettingsSnapshot; data?: Record<string, unknown> }> {
  try {
    const data = (await upstream(access, "/settings")).data;
    let snapshot: FaceSettingsSnapshot;
    try { snapshot = normalizeFaceSettings(data); }
    catch { throw new BackendError(502, "FACE_INVALID_RESPONSE"); }
    return { snapshot, data: asRecord(data)! };
  } catch (error) {
    if (isAuthFailure(error)) throw error;
    const unsupported = error instanceof BackendError && [404, 405].includes(error.status);
    return { snapshot: { supported: unsupported ? false : declaredSupport, shopEnabled: null, version: null,
      errorCode: errorCode(error) } };
  }
}
async function statusFor(access: Access, staffId?: number): Promise<FaceStatus> {
  const options = { frontendEnabled: flag(), checkedAt: new Date().toISOString(), staffSelected: staffId !== undefined };
  try {
    const data = (await upstream(access, staffId ? `/${staffId}` : "/status")).data;
    if (!isFaceStatusResponse(data)) throw new BackendError(502, "FACE_INVALID_RESPONSE");
    let result = normalizeFaceStatus(data, { ...options, backendConnected: true });
    if (access.sharedStaffId === undefined && staffId === undefined) {
      // Optional capability: its absence/outage must not erase valid core diagnostics.
      const settings = await readSettings(access, result.settingsSupported);
      result = normalizeFaceStatus(data, { ...options, backendConnected: true, settings: settings.snapshot });
    }
    if (access.sharedStaffId !== undefined) {
      // Shared terminals receive health only, never shop management metadata.
      result.registeredCount = null; result.updatedAt = null; result.shopEnabled = null;
      result.settingEnabled = null; result.settingsVersion = null; result.canEnableShop = false;
    }
    return result;
  } catch (error) {
    if (isAuthFailure(error)) throw error;
    return normalizeFaceStatus(null, { ...options, backendConnected: error instanceof BackendError, transportCode: errorCode(error) });
  }
}

export async function faceSettingsResponse(request: Request) {
  try {
    if (request.method !== "GET") assertPOSRequestOrigin(request);
    const access = await requireFaceAccess(true);
    if (request.method === "GET") return NextResponse.json(await statusFor(access), { headers });
    const data = await jsonBody(request);
    if (Object.keys(data).some(key => !["enabled", "version"].includes(key)) || typeof data.enabled !== "boolean" ||
      (data.version !== undefined && (typeof data.version !== "number" || !Number.isSafeInteger(data.version) || data.version < 0))) {
      throw new POSApiError(faceMessage("FACE_SETTINGS_INVALID"), 400, "FACE_SETTINGS_INVALID");
    }
    // Disabling is always allowed, including with the frontend flag off or broken AI.
    if (data.enabled) {
      const status = await statusFor(access);
      if (!status.canEnableShop) {
        const code = !status.frontendEnabled ? "FACE_DISABLED" : status.settingsErrorCode ??
          (status.errorCode && status.errorCode !== "FACE_SHOP_DISABLED" && status.errorCode !== "FACE_READY" ? status.errorCode : "FACE_SERVICE_UNAVAILABLE");
        throw new POSApiError(faceMessage(code), 503, code);
      }
    }
    let result;
    try { result = await upstream(access, "/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }); }
    catch (error) {
      if (error instanceof BackendError && [404, 405].includes(error.status)) {
        return NextResponse.json({ ok: false, settingsSupported: false, code: "FACE_SETTINGS_UNSUPPORTED", message: faceMessage("FACE_SETTINGS_UNSUPPORTED") }, { status: error.status, headers });
      }
      throw error;
    }
    let settings;
    try { settings = normalizeFaceSettings(result.data); } catch { throw new BackendError(502, "FACE_INVALID_RESPONSE"); }
    if (settings.supported !== true || settings.shopEnabled !== data.enabled) throw new BackendError(502, "FACE_INVALID_RESPONSE");
    // Readiness/metadata are refreshed separately by the client after confirmed persistence.
    return NextResponse.json({ ok: true, settingsSupported: true, shopEnabled: settings.shopEnabled, version: settings.version }, { headers });
  } catch (error) { return faceError(error); }
}
function id(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) throw new POSApiError("ဝန်ထမ်းနံပါတ် မမှန်ပါ။", 400, "INVALID_STAFF_ID");
  return value;
}
export async function faceStatusResponse(request?: Request) {
  try {
    const access = await requireFaceAccess(false);
    const query = request ? new URL(request.url).searchParams.get("staffId") : null;
    if (query !== null && access.sharedStaffId !== undefined) throw new POSApiError("ခွင့်ပြုချက် မရှိပါ။", 403, "FACE_ADMIN_REQUIRED");
    const staffId = query === null ? undefined : id(Number(query));
    return NextResponse.json(await statusFor(access, staffId), { headers });
  } catch (error) { return faceError(error); }
}
async function jsonBody(request: Request): Promise<Record<string, unknown>> {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") throw new POSApiError("တောင်းဆိုမှုပုံစံ မမှန်ပါ။", 415, "INVALID_CONTENT_TYPE");
  const reader = request.body?.getReader();
  if (!reader) throw new POSApiError("အချက်အလက် မပါဝင်ပါ။", 400, "INVALID_REQUEST");
  const chunks: Uint8Array[] = []; let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 4096) { await reader.cancel(); throw new POSApiError("အချက်အလက်ပမာဏ များလွန်းပါသည်။", 413, "FACE_BODY_TOO_LARGE"); }
      chunks.push(value);
    }
    const bytes = new Uint8Array(length); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    const data: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error();
    return data as Record<string, unknown>;
  } catch (error) {
    if (error instanceof POSApiError) throw error;
    throw new POSApiError("အချက်အလက် မမှန်ပါ။", 400, "INVALID_REQUEST");
  } finally { reader.releaseLock(); }
}
export async function faceMutationResponse(request: Request, operation: "register" | "challenge" | "verify" | "delete" | "settings") {
  if (operation === "settings") return faceSettingsResponse(request);
  try {
    assertPOSRequestOrigin(request);
    const access = await requireFaceAccess(["register", "delete", "settings"].includes(operation));
    if (operation === "delete") {
      const data = await jsonBody(request);
      if (Object.keys(data).some(key => key !== "staffId")) throw new POSApiError("အချက်အလက် မမှန်ပါ။", 400, "INVALID_REQUEST");
      const staffId = id(data.staffId);
      const result = await upstream(access, `/${staffId}`, { method: "DELETE" });
      if (result.status !== 204) throw new BackendError(502, "FACE_INVALID_RESPONSE");
      return NextResponse.json({ ok: true }, { headers });
    }
    if (!flag()) throw new POSApiError(faceMessage("FACE_DISABLED"), 503, "FACE_DISABLED");
    // Reject captures before reading any image: no approved PAD evidence protocol exists.
    if (operation === "register" || operation === "verify") {
      const status = await statusFor(access);
      if (status.errorCode && status.errorCode !== "FACE_READY") throw new POSApiError(faceMessage(status.errorCode), 503, status.errorCode);
      const code = status.backendEnabled === false ? "FACE_AUTH_DISABLED" : operation === "verify" ? "FACE_POS_HANDOFF_UNSUPPORTED" : "FACE_CAPTURE_UNSUPPORTED";
      throw new POSApiError(faceMessage(code), 503, code);
    }
    const data = await jsonBody(request);
    if (Object.keys(data).some(key => !["staffId", "purpose", "consent"].includes(key))) throw new POSApiError("အချက်အလက် မမှန်ပါ။", 400, "INVALID_REQUEST");
    const staffId = id(data.staffId);
    if (data.purpose !== "ENROLL" && data.purpose !== "VERIFY") throw new POSApiError("အတည်ပြုရည်ရွယ်ချက် မမှန်ပါ။", 400, "INVALID_REQUEST");
    if (typeof data.consent !== "boolean" || (data.purpose === "ENROLL" && data.consent !== true)) throw new POSApiError(faceMessage("FACE_CONSENT_REQUIRED"), 400, "FACE_CONSENT_REQUIRED");
    if (access.sharedStaffId !== undefined && (data.purpose === "ENROLL" || staffId !== access.sharedStaffId)) throw new POSApiError("ခွင့်ပြုချက် မရှိပါ။", 403, "FACE_FORBIDDEN");
    const result = (await upstream(access, "/challenge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ staffId, purpose: data.purpose, consent: data.consent }) })).data;
    if (!result || typeof result !== "object" || !("challenge" in result) || typeof result.challenge !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(result.challenge) ||
      !("staffId" in result) || result.staffId !== staffId || !("purpose" in result) || result.purpose !== data.purpose || !("expiresInSeconds" in result) || result.expiresInSeconds !== 60) throw new BackendError(502, "FACE_INVALID_RESPONSE");
    return NextResponse.json({ ok: true, challenge: result.challenge, staffId, purpose: result.purpose, expiresInSeconds: result.expiresInSeconds }, { headers });
  } catch (error) { return faceError(error); }
}
function faceError(error: unknown) {
  const known = error instanceof POSApiError || error instanceof AuthError;
  return NextResponse.json({ ok: false, code: known ? error.code : "FACE_UNAVAILABLE", message: known ? error.message : FACE_UNAVAILABLE }, { status: known ? error.status : 503, headers });
}
