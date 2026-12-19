// Local isolated contract tests. No real credentials, cameras, images or backend.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let checks = 0;
function check(actual, expected, message) { assert.equal(actual, expected, message ?? "face contract assertion"); checks++; }
function load(path, mocks = {}, globals = {}) {
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(source, { exports, require: key => key in mocks ? mocks[key] : require(key), Error, Request, Response, Headers, URL, TextDecoder, AbortController, AbortSignal, DOMException, setTimeout, clearTimeout, performance, console, ...globals });
  return exports;
}
const types = load("lib/face/types.ts");
const messages = load("lib/face/messages.ts", { "./types": types });
const normalizer = load("lib/face/normalize-status.ts", { "./types": types, "./messages": messages });
const { assessFace } = load("lib/face/guidance.ts");
const box = { x: .35, y: .3, width: .3, height: .4 };
check(assessFace([], 150), "none");
check(assessFace([box, box], 150), "multiple");
check(assessFace([box], 20), "dark");
check(assessFace([{ ...box, height: .8 }], 150), "close");
check(assessFace([{ ...box, height: .2 }], 150), "far");
check(assessFace([{ ...box, x: 0 }], 150), "outside");
check(assessFace([box], 150, { ...box, x: .3 }), "moving");
check(assessFace([box], 150, box), "steady");

class POSApiError extends Error { constructor(message, status, code) { super(message); this.status = status; this.code = code; } }
let session = { token: "private", shopId: 10 };
let role = "OWNER", shared, revoked = false, originOK = true, flag = "true";
let backendStatus = 200, backendCode = "FACE_LIVENESS_UNAVAILABLE", connected = true, invalid = false;
let callsToSpring = []; let settingsStatus = 404, settingsData = { enabled: false, shopEnabled: false, version: 0 }, settingsWrites = 0;
const dto = { enabled: false, available: false, registered: false, registeredAt: null,
  modelReadiness: { enabled: false, available: false, detectionModel: "DISABLED", embeddingModel: "DISABLED", livenessModel: "DISABLED" } };
const server = load("lib/face/server.ts", {
  "server-only": {}, "next/headers": { cookies: async () => ({ get: () => shared ? { value: shared } : undefined }) },
  "next/server": { NextResponse: { json: (data, init) => Response.json(data, init) } },
  "@/lib/auth": { AuthError: class extends Error {}, authRequest: async (path, options) => {
    callsToSpring.push({ path, options });
    if (!connected) throw new Error("offline");
    if (backendStatus !== 200) return Response.json({ code: backendCode, message: "Do not display raw upstream diagnostics" }, { status: backendStatus });
    if (path.endsWith("/settings")) {
      if (settingsStatus !== 200) return Response.json({ code: `SPRING_HTTP_${settingsStatus}` }, { status: settingsStatus });
      if (options.method === "PUT") {
        const body = JSON.parse(options.body);
        if (body.version !== undefined && body.version !== settingsData.version) return Response.json({ code: "FACE_SETTINGS_CONFLICT" }, { status: 409 });
        settingsWrites++;
        settingsData = { ...settingsData, enabled: body.enabled, shopEnabled: body.enabled, version: settingsData.version + 1 };
      }
      return Response.json(settingsData);
    }
    if (options.method === "DELETE") return new Response(null, { status: 204 });
    if (path.endsWith("/challenge")) {
      const body = JSON.parse(options.body);
      return Response.json({ challenge: "a".repeat(43), staffId: body.staffId, purpose: body.purpose, expiresInSeconds: 60 });
    }
    return Response.json(invalid ? { available: true } : dto);
  } },
  "@/lib/session": { getSession: async () => session },
  "@/lib/spring-access": { validateSpringAccess: async () => ({ role, shopId: 10 }) },
  "@/lib/pos/share": { visitorCookie: "pair", authorize: async () => {
    if (revoked) throw new POSApiError("Revoked", 403, "LINK_INVALID");
    return { token: "shared-private", staff: { id: 42 } };
  } },
  "@/lib/pos/staff-session": { assertPOSRequestOrigin: () => { if (!originOK) throw new POSApiError("Origin", 403, "INVALID_REQUEST_ORIGIN"); } },
  "@/lib/pos/server": { POSApiError }, "./types": types,
  "./config": { getFaceFeatureConfig: () => ({ frontendEnabled: flag === "true" }) },
  "./messages": messages, "./normalize-status": normalizer,
}, { process: { env: { get FACE_AUTH_ENABLED() { return flag; } } }, TextDecoder });
const req = (data = {}, headers = {}) => new Request("https://shop.test/api/face/challenge", {
  method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(data),
});
const selected = () => new Request("https://shop.test/api/face/status?staffId=42");
for (flag of [undefined, "false", "true"]) {
  const response = await server.faceStatusResponse();
  const status = await response.json();
  check(response.status, 200);
  check(status.available, false);
  check(status.backendConnected, true, "connection succeeds even when backend feature disabled");
  check(status.backendEnabled, false);
  check(status.enabled, flag === "true");
  check(status.registered, null, "module status is not per-staff metadata");
  check(status.registeredCount, null, "contract does not provide a total");
  check(status.updatedAt, null, "local check time must not be presented as backend update time");
  check(Number.isFinite(Date.parse(status.checkedAt)), true);
  check(status.code, null, "disabled DTO is not an actual backend error code");
  check(response.headers.get("cache-control"), "private, no-store");
}
flag = "true"; dto.enabled = true; dto.available = true;
dto.modelReadiness = { enabled: true, available: true, detectionModel: "READY", embeddingModel: "READY", livenessModel: "READY" };
let status = await (await server.faceStatusResponse()).json();
check(status.available, true, "actual top-level backend availability is reflected");
check(status.backendReady, true);
check(status.enrollmentSupported, null, "legacy contract has no enrollment capability field"); check(status.canEnroll, false, "no approved PAD capture protocol");
check(status.verificationSupported, null, "missing verification capability is unknown"); check(status.canUnlock, false, "generic readiness cannot authorize an incompatible POS handoff");
check(status.settingsSupported, false, "no persistent endpoint in supplied contract");
check(status.settingEnabled, null);
flag = "false";
check((await (await server.faceStatusResponse()).json()).available, false, "frontend flag gates availability");
flag = "true"; dto.available = false;
check((await (await server.faceStatusResponse()).json()).backendReady, null, "legacy unavailable status cannot invent the missing prerequisite state");
dto.registered = true; dto.registeredAt = "2026-12-19T10:00:00+09:00";
status = await (await server.faceStatusResponse(selected())).json();
check(status.registered, true); check(status.registeredAt, dto.registeredAt);
check(callsToSpring.at(-1).path, "/api/staff/face/42");
check(callsToSpring.at(-1).options.headers.get("Authorization"), "Bearer private");
check(JSON.stringify(status).includes("private"), false, "no credentials in responses");
backendStatus = 503;
status = await (await server.faceStatusResponse()).json();
check(status.backendConnected, true, "HTTP failure still establishes backend connectivity");
check(status.code, backendCode); check(status.available, false);
check(status.message.includes("Do not display"), false);
backendStatus = 404; backendCode = "SPRING_HTTP_404";
check((await (await server.faceStatusResponse()).json()).code, "SPRING_HTTP_404");
backendStatus = 200; connected = false;
status = await (await server.faceStatusResponse()).json();
check(status.backendConnected, false); check(status.backendEnabled, null); check(status.available, false);
connected = true; invalid = true;
check((await (await server.faceStatusResponse()).json()).code, "FACE_INVALID_RESPONSE");
invalid = false;
for (const operation of ["register", "verify"]) {
  let bodyRead = false;
  const response = await server.faceMutationResponse({ headers: new Headers(), get body() { bodyRead = true; throw new Error("must not read"); } }, operation);
  check(response.status, 503); check(bodyRead, false, "unsupported PAD must not read biometric captures");
  check(response.headers.get("set-cookie"), null, "no boolean or detection-based authentication");
}
check((await server.faceMutationResponse(req({ enabled: true }), "settings")).status, 503, "missing settings API cannot pretend to persist enablement");
const challenge = { staffId: 42, purpose: "ENROLL", consent: true };
let response = await server.faceMutationResponse(req(challenge), "challenge");
check(response.status, 200); check((await response.json()).staffId, 42);
check(callsToSpring.at(-1).path, "/api/staff/face/challenge");
check(JSON.parse(callsToSpring.at(-1).options.body).consent, true);
check((await server.faceMutationResponse(req({ ...challenge, consent: false }), "challenge")).status, 400);
check((await server.faceMutationResponse(req({ ...challenge, shopId: 999 }), "challenge")).status, 400);
check((await server.faceMutationResponse(req({ ...challenge, staffId: "42" }), "challenge")).status, 400);
check((await server.faceMutationResponse(req({ ...challenge, purpose: "OTHER" }), "challenge")).status, 400);
check((await server.faceMutationResponse(req(challenge, { "content-type": "text/plain" }), "challenge")).status, 415);
check((await server.faceMutationResponse(req({ junk: "x".repeat(5000) }), "challenge")).status, 413, "actual streamed bytes capped without trusting content-length");
response = await server.faceMutationResponse(req({ staffId: 42 }), "delete");
check(response.status, 200); check(callsToSpring.at(-1).path, "/api/staff/face/42");
check(callsToSpring.at(-1).options.method, "DELETE");
flag = "false";
check((await server.faceMutationResponse(req({ staffId: 42 }), "delete")).status, 200, "withdrawal works with face disabled");
flag = "true";
backendStatus = 503; backendCode = "FACE_LIVENESS_UNAVAILABLE";
response = await server.faceMutationResponse(req(challenge), "challenge");
check(response.status, 503); check((await response.json()).code, backendCode);
backendStatus = 401;
check((await server.faceStatusResponse()).status, 401, "upstream auth failures must not be treated as optional service outage");
backendStatus = 200;
session = null;
check((await server.faceStatusResponse()).status, 401);
check((await server.faceMutationResponse(req(challenge), "challenge")).status, 401);
session = { token: "private", shopId: 10 }; role = "CASHIER";
check((await server.faceMutationResponse(req({ staffId: 42 }), "delete")).status, 403);
role = "OWNER"; shared = "paired";
for (const op of ["register", "delete", "settings"]) check((await server.faceMutationResponse(req({ staffId: 42 }), op)).status, 403, "paired browser cannot manage even with owner cookie");
check((await server.faceStatusResponse(selected())).status, 403, "no per-staff metadata on shared POS");
check((await server.faceMutationResponse(req(challenge), "challenge")).status, 403, "shared enrollment forbidden");
check((await server.faceMutationResponse(req({ staffId: 99, purpose: "VERIFY", consent: false }), "challenge")).status, 403, "shared subject bound to assigned database PK");
check((await server.faceMutationResponse(req({ staffId: 42, purpose: "VERIFY", consent: false }), "challenge")).status, 200);
check(callsToSpring.at(-1).options.headers.get("Authorization"), "Bearer shared-private");
revoked = true;
check((await server.faceStatusResponse()).status, 403);
check((await server.faceMutationResponse(req(challenge), "challenge")).status, 403);
shared = undefined; revoked = false; originOK = false;
for (const op of ["register", "delete", "settings", "verify", "challenge"]) check((await server.faceMutationResponse(req(challenge), op)).status, 403);
originOK = true;
// Old/new contract compatibility, diagnostics and authoritative settings writes.
const modern = {
  ...dto, ok: true, enabled: false, serverEnabled: false, available: false,
  backendReady: false, authenticationReady: false, enrollmentSupported: false, verificationSupported: false,
  settingsSupported: true, shopEnabled: false, registeredCount: 0, updatedAt: "2026-12-20T09:30:00+09:00", version: 0,
  code: "FACE_AUTH_DISABLED", message: "upstream text and paths must not be exposed",
  modelReadiness: { enabled: false, available: false, detectionModel: "DISABLED", embeddingModel: "DISABLED", livenessModel: "DISABLED" },
};
const observed = "2026-12-20T10:00:00+09:00";
const normalize = (input, frontendEnabled = true, extra = {}) => normalizer.normalizeFaceStatus(input, { frontendEnabled, backendConnected: true, checkedAt: observed, ...extra });
for (const frontendEnabled of [false, true]) for (const backendEnabled of [false, true]) {
  const mapped = normalize({ ...modern, enabled: backendEnabled, serverEnabled: backendEnabled }, frontendEnabled);
  check(mapped.frontendEnabled, frontendEnabled); check(mapped.backendEnabled, backendEnabled);
  check(mapped.available, false); check(mapped.canEnableShop, false);
  check(mapped.blockers.some(item => item.code === "FACE_DISABLED"), !frontendEnabled);
  check(mapped.blockers.some(item => item.code === "FACE_AUTH_DISABLED"), !backendEnabled || modern.code === "FACE_AUTH_DISABLED");
}
let mapped = normalize(modern, false);
check(mapped.registeredCount, 0, "zero is preserved independently of enablement");
check(mapped.updatedAt, modern.updatedAt); check(mapped.checkedAt, observed);
check(mapped.message.includes("paths"), false);
check(mapped.errorCode, "FACE_AUTH_DISABLED");
check(mapped.backendConnected, true);
const legacy = { enabled: false, available: false, registered: false, registeredAt: null };
mapped = normalize(legacy);
for (const field of ["registeredCount", "updatedAt", "backendReady", "authenticationReady", "shopEnabled", "settingsSupported", "enrollmentSupported", "verificationSupported", "registered"]) check(mapped[field], null, `legacy missing ${field} stays unknown`);
check(normalize({ ...modern, registeredCount: -1 }).registeredCount, null);
check(normalize({ ...modern, registeredCount: "0" }).registeredCount, null);
check(normalize({ ...modern, updatedAt: "not a date" }).updatedAt, null);
check(normalize({ ...modern, updatedAt: null }).updatedAt, null);
check(normalize({ ...modern, code: "/private/secret", message: "stack trace" }).errorCode, null);
check(normalize({ ...modern, registered: true }, true).registered, null, "module registered value never becomes a staff result");
const withMissingModels = { ...modern, serverEnabled: true, code: "FACE_ENCRYPTION_UNAVAILABLE", modelReadiness: { enabled: true, available: false, detectionModel: "MISSING", embeddingModel: "NOT_CONFIGURED", livenessModel: "NOT_VALIDATED" } };
mapped = normalize(withMissingModels, false);
for (const code of ["FACE_DISABLED", "FACE_DETECTION_MISSING", "FACE_EMBEDDING_MISSING", "FACE_LIVENESS_UNAVAILABLE", "FACE_ENCRYPTION_UNAVAILABLE"]) check(mapped.blockers.some(item => item.code === code), true, "all actionable blockers coexist");
check(mapped.canEnableShop, false);
const prerequisitesReady = { ...modern, enabled: true, serverEnabled: true, backendReady: true, code: "FACE_SHOP_DISABLED",
  modelReadiness: { enabled: true, available: true, detectionModel: "READY", embeddingModel: "READY", livenessModel: "READY" } };
mapped = normalize(prerequisitesReady);
check(mapped.canEnableShop, true, "backendReady excludes shop opt-in, avoiding a circular enablement requirement");
check(mapped.authenticationReady, false, "not yet enabled for shop");
check(mapped.canEnroll, false); check(mapped.canUnlock, false, "POS compatibility is independent of backend verification capability");
check(normalize({ ...prerequisitesReady, backendReady: false }).canEnableShop, false);
check(normalize({ ...prerequisitesReady, code: "FACE_LIVENESS_UNAVAILABLE" }).canEnableShop, false);
check(normalize({ ...prerequisitesReady, modelReadiness: { ...prerequisitesReady.modelReadiness, detectionModel: "NOT_VALIDATED" } }).canEnableShop, false);
check(normalize(prerequisitesReady, false).canEnableShop, false);
const config = load("lib/face/config.ts", { "server-only": {} }, { process: { env: { get FACE_AUTH_ENABLED() { return flag; } } } });
for (flag of [undefined, "false", "true", "TRUE", "1", ""]) check(config.getFaceFeatureConfig().frontendEnabled, flag === "true");
flag = "true";
const settingsReq = data => new Request("https://shop.test/api/face/settings", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
const settingsGet = () => new Request("https://shop.test/api/face/settings");
const oldDTO = structuredClone(dto);
Object.assign(dto, prerequisitesReady);
settingsData = { enabled: false, shopEnabled: false, version: 0 };
for (settingsStatus of [404, 405]) {
  status = await (await server.faceStatusResponse()).json();
  check(status.backendConnected, true); check(status.registeredCount, 0); check(status.updatedAt, modern.updatedAt);
  check(status.settingsSupported, false); check(status.shopEnabled, null); check(status.canEnableShop, false);
  check(status.settingsErrorCode, `SPRING_HTTP_${settingsStatus}`);
  check(status.errorCode, "FACE_SHOP_DISABLED", "optional failure never replaces core diagnostic code");
  response = await server.faceSettingsResponse(settingsReq({ enabled: false }));
  check(response.status, settingsStatus); check((await response.json()).ok, false, "unsupported write is not successful persistence");
}
settingsStatus = 503;
status = await (await server.faceStatusResponse()).json();
check(status.backendConnected, true); check(status.settingsSupported, true); check(status.shopEnabled, null); check(status.canEnableShop, false);
settingsStatus = 200;
status = await (await server.faceSettingsResponse(settingsGet())).json();
check(status.shopEnabled, false); check(status.backendEnabled, true, "settings.enabled never overrides server flag");
check(status.canEnableShop, true);
response = await server.faceSettingsResponse(settingsReq({ enabled: true, version: 0 }));
check(response.status, 200); check((await response.json()).shopEnabled, true); check(settingsWrites, 1);
check(callsToSpring.at(-1).path, "/api/staff/face/settings");
check(callsToSpring.at(-1).options.method, "PUT");
check(JSON.parse(callsToSpring.at(-1).options.body).version, 0);
check(callsToSpring.at(-1).options.headers.get("Authorization"), "Bearer private");
status = await (await server.faceStatusResponse()).json(); check(status.shopEnabled, true); check(status.settingsVersion, 1);
response = await server.faceSettingsResponse(settingsReq({ enabled: false, version: 0 }));
check(response.status, 409); check((await response.json()).code, "FACE_SETTINGS_CONFLICT"); check(settingsWrites, 1);
flag = "false"; dto.backendReady = false;
response = await server.faceSettingsResponse(settingsReq({ enabled: false, version: 1 }));
check(response.status, 200, "disable remains possible when frontend/AI disabled"); check((await response.json()).shopEnabled, false); check(settingsWrites, 2);
response = await server.faceSettingsResponse(settingsReq({ enabled: true, version: 2 }));
check(response.status, 503); check((await response.json()).code, "FACE_DISABLED"); check(settingsWrites, 2);
flag = "true";
response = await server.faceSettingsResponse(settingsReq({ enabled: true, version: 2 }));
check(response.status, 503); check(settingsWrites, 2, "unready backend prevents a write");
for (const body of [{ enabled: "false" }, { enabled: false, shopId: 99 }, { enabled: false, version: -1 }, { enabled: false, version: "2" }]) check((await server.faceSettingsResponse(settingsReq(body))).status, 400);
settingsData = { enabled: false, shopEnabled: false, version: "bad" };
check((await (await server.faceStatusResponse()).json()).settingsErrorCode, "FACE_INVALID_RESPONSE");
settingsData = { enabled: false, shopEnabled: false, version: 2 };
originOK = false;
check((await server.faceSettingsResponse(settingsReq({ enabled: false }))).status, 403); originOK = true;
session = null;
check((await server.faceSettingsResponse(settingsGet())).status, 401);
check((await server.faceSettingsResponse(settingsReq({ enabled: false }))).status, 401);
session = { token: "private", shopId: 10 }; role = "CASHIER";
check((await server.faceSettingsResponse(settingsReq({ enabled: false }))).status, 403);
role = "OWNER"; shared = "paired";
check((await server.faceSettingsResponse(settingsGet())).status, 403);
check((await server.faceSettingsResponse(settingsReq({ enabled: false }))).status, 403);
status = await (await server.faceStatusResponse()).json();
check(status.registeredCount, null); check(status.shopEnabled, null); check(status.canEnableShop, false);
shared = undefined;
Object.keys(dto).forEach(key => delete dto[key]); Object.assign(dto, oldDTO); settingsStatus = 404;
let stopped = 0, calls = 0, resolvePermission;
const stream = { getTracks: () => [{ stop: () => stopped++ }] };
const camera = load("lib/face/camera.ts", {}, {
  window: { isSecureContext: true },
  navigator: { mediaDevices: { getUserMedia: () => { calls++; return new Promise(resolve => { resolvePermission = resolve; }); } } },
});
const first = new AbortController();
const p1 = camera.openCamera(true, first.signal).catch(e => e.name);
await new Promise(resolve => setTimeout(resolve, 0));
first.abort();
const second = new AbortController();
const p2 = camera.openCamera(false, second.signal);
check(calls, 1, "permission prompts serialize during Strict Mode remount");
resolvePermission(stream);
check(await p1, "AbortError");
await new Promise(resolve => setTimeout(resolve, 0));
check(stopped, 1, "late stream stops after close");
check(calls, 2);
resolvePermission(stream);
camera.stopCamera(await p2);
check(stopped, 2);
check(camera.cameraError(new DOMException("denied", "NotAllowedError")).includes("Browser Settings"), true);

// Exercise the actual camera component effect cleanup with mocked DOM/media resources.
for (const trigger of ["unmount", "hidden", "pagehide"]) {
  let tracks = 0, closes = 0, refs = 0;
  const effects = [], listeners = new Map();
  const video = { srcObject: null, play: async () => {}, pause() {}, readyState: 0 };
  const react = { useState: value => [value, () => {}], useRef: () => ({ current: refs++ === 0 ? { showModal() {}, close() {} } : video }), useEffect: fn => effects.push(fn) };
  const doc = { visibilityState: "visible", createElement: () => ({ getContext: () => null }), addEventListener: (key, fn) => listeners.set(key, fn), removeEventListener() {} };
  const { default: Camera } = load("components/face/FaceCamera.tsx", {
    react, "@/lib/face/camera": { openCamera: async () => ({ getVideoTracks: () => [{ getSettings: () => ({ facingMode: "user" }) }], getTracks: () => [{ stop: () => tracks++ }] }), stopCamera: s => s?.getTracks().forEach(t => t.stop()), cameraError: String },
    "@/lib/face/detector": { createFaceDetector: async () => ({ close: () => closes++ }) },
    "@/lib/face/guidance": { assessFace }, "./FaceGuide": { default: () => null },
  }, { document: doc, window: { addEventListener: (key, fn) => listeners.set(key, fn), removeEventListener() {} } });
  Camera({ onClose() {} });
  const cleanup = effects.map(fn => fn());
  await new Promise(resolve => setTimeout(resolve, 0));
  if (trigger === "hidden") { doc.visibilityState = "hidden"; listeners.get("visibilitychange")(); }
  if (trigger === "pagehide") listeners.get("pagehide")();
  cleanup.forEach(fn => fn?.());
  check(tracks, 1, `${trigger} stops camera tracks once`);
  check(closes, 1, `${trigger} releases detector once`);
  check(video.srcObject, null);
}
const { renderToStaticMarkup } = require("react-dom/server");
const { default: Unlock } = load("components/face/FaceUnlockDialog.tsx", { "@/lib/face/use-face-status": { useFaceStatus: () => ({ status: null, loading: false, error: null, refresh() {} }) }, "@/lib/face/messages": messages, "@/lib/face/types": types });
check(renderToStaticMarkup(Unlock()).includes('disabled=""'), true, "no backend means no face unlock action");
for (const consent of [false, true]) {
  let state = 0;
  const react = {
    useState: value => [state++ < 2 ? consent : value, () => {}],
    useRef: () => ({ current: null }), useCallback: fn => fn, useEffect() {},
  };
  const { default: Register } = load("components/face/FaceRegisterDialog.tsx", {
    react, "@/lib/face/types": types,
    "./FaceStatusBadge": { default: () => null }, "@/lib/face/messages": messages, "@/lib/face/use-face-status": { useFaceStatus: () => ({ status: null, loading: false, error: null, refresh() {} }) },
    "@/lib/face/client": { getFaceStatus: async () => { throw new Error("Not ready"); } },
  });
  const html = renderToStaticMarkup(Register({ staff: { fullName: "Test Staff", staffId: 123, shopId: 10, shopCode: "TEST" }, onClose() {} }));
  check((html.match(/checked=""/g) || []).length, consent ? 2 : 0, "explicit identity and consent checkboxes default off");
  check(/disabled=""[^>]*>Register Face/.test(html), true, "consent cannot bypass backend unavailability");
}
// The actual fetch wrapper uses PUT/CAS, never browser persistence or optimistic confirmation.
let clientMode = "status", clientCall;
const client = load("lib/face/client.ts", { "./types": types }, { fetch: async (path, options) => {
  clientCall = { path, options };
  if (clientMode === "timeout") throw new DOMException("slow", "TimeoutError");
  if (clientMode === "error") return Response.json({ ok: false, code: "FACE_SETTINGS_CONFLICT", message: messages.faceMessage("FACE_SETTINGS_CONFLICT") }, { status: 409 });
  if (clientMode === "write") return Response.json({ ok: true, settingsSupported: true, shopEnabled: false });
  if (clientMode === "invalid-write") return Response.json({ ok: true, settingsSupported: true, shopEnabled: true });
  return Response.json(normalize(modern));
} });
await client.getFaceStatus(undefined, 42);
check(clientCall.path, "/api/face/status?staffId=42"); check(clientCall.options.credentials, "same-origin"); check(clientCall.options.cache, "no-store");
clientMode = "write";
await client.updateFaceSetting(false, 9);
check(clientCall.options.method, "PUT"); check(JSON.parse(clientCall.options.body).version, 9); check(JSON.parse(clientCall.options.body).enabled, false);
clientMode = "invalid-write";
await assert.rejects(client.updateFaceSetting(false, 9), error => error.code === "FACE_INVALID_RESPONSE"); checks++;
clientMode = "error";
await assert.rejects(client.updateFaceSetting(false, 9), error => error.code === "FACE_SETTINGS_CONFLICT" && error.status === 409); checks++;
clientMode = "timeout";
await assert.rejects(client.getFaceStatus(), error => error.code === "CONNECTION_TIMEOUT"); checks++;

// Exercise request deduplication, unmount cancellation and late-result suppression.
const hookEffects = [], hookStates = [];
let hookCalls = 0, hookSignal, settleHook, rejectHook;
const hooks = load("lib/face/use-face-status.ts", {
  react: { useState: value => [value, next => hookStates.push(next)], useRef: value => ({ current: value }), useCallback: fn => fn, useEffect: effect => hookEffects.push(effect) },
  "./types": types, "./client": { FaceClientError: client.FaceClientError, getFaceStatus: (signal, staffId) => {
    check(staffId, 42); hookCalls++; hookSignal = signal;
    return new Promise((resolve, reject) => { settleHook = resolve; rejectHook = reject; });
  } },
});
const hook = hooks.useFaceStatus(42);
check(hook.loading, true);
const hookCleanup = hookEffects[0]();
await new Promise(resolve => setTimeout(resolve, 0));
check(hookCalls, 1, "automatic mount read");
const pendingOne = hook.refresh(), pendingTwo = hook.refresh();
check(pendingOne, pendingTwo, "refreshes share one in-flight read"); check(hookCalls, 1);
const statesBeforeClose = hookStates.length;
hookCleanup(); check(hookSignal.aborted, true);
settleHook(normalize(modern)); await pendingOne;
check(hookStates.length, statesBeforeClose, "late response after close cannot mutate state");
const failedRead = hook.refresh(); rejectHook(new client.FaceClientError("expired", "SESSION_REQUIRED", 401)); await failedRead;
check(hookStates.at(-1).status, null, "failure clears actionable stale metadata"); check(hookStates.at(-1).error.code, "SESSION_REQUIRED");
const successfulRead = hook.refresh(); settleHook(normalize(modern)); await successfulRead;
check(hookStates.at(-1).error, null, "successful retry clears old errors"); check(hookStates.at(-1).status.registeredCount, 0);

// Render real dashboard markup for critical known/unknown/readiness states.
let renderedStatus = normalize(modern), renderedLoading = false;
const uiReact = { useState: value => [value, () => {}], useRef: value => ({ current: value }), useEffect() {} };
const { default: Settings } = load("components/face/FaceSettings.tsx", {
  react: uiReact, "next/dynamic": { default: () => () => null },
  "@/lib/face/messages": messages, "@/lib/face/client": client,
  "@/lib/face/use-face-status": { useFaceStatus: () => ({ status: renderedStatus, loading: renderedLoading, error: null, refresh() {} }) },
});
let markup = renderToStaticMarkup(Settings());
for (const section of ["System Status", "AI Models", "Staff Registration", "Face Unlock Settings", "Diagnostics"]) check(markup.includes(section), true);
check(markup.includes('dateTime="' + modern.updatedAt + '"'), true, "actual backend timestamp remains in time element");
check(markup.includes("Backend မှ အရေအတွက် မပေးထားပါ"), false, "real zero count must render as zero");
check(/<button[^>]*disabled[^>]*>[^<]*Camera Test/.test(markup), false);
check(markup.includes("Camera Test"), true);
renderedStatus = normalize(legacy);
markup = renderToStaticMarkup(Settings());
check(markup.includes("Backend မှ အရေအတွက် မပေးထားပါ"), true);
check(/role="switch"[^>]*disabled=""/.test(markup), true);
renderedStatus = normalize({ ...prerequisitesReady, shopEnabled: true, backendReady: false });
markup = renderToStaticMarkup(Settings());
check(/role="switch"[^>]*disabled=""/.test(markup), false, "can disable a saved opt-in despite failed AI readiness");
renderedStatus = normalize(prerequisitesReady);
markup = renderToStaticMarkup(Settings());
check(/role="switch"[^>]*disabled=""/.test(markup), false, "verified prerequisites allow opt-in confirmation");
renderedLoading = true;
markup = renderToStaticMarkup(Settings());
check(markup.includes("animate-pulse"), true); check(markup.includes("Camera Test"), true, "camera test remains available while health is loading");
// Existing non-biometric POS flow still renders keypad, barcode scanner and the idle policy.
const posTypes = load("lib/pos/staff-types.ts");
check(posTypes.POS_IDLE_TIMEOUT_MS, 120000);
const { default: LockScreen } = load("components/pos/POSLockScreen.tsx", { react: uiReact, "@/components/face/FaceUnlockDialog": { default: () => null } });
const lockMarkup = renderToStaticMarkup(LockScreen({ busy: false, error: "", onLogin: async () => {}, requiredStaffId: 123 }));
check(lockMarkup.includes("Scan Staff Card"), true); check(lockMarkup.includes("Staff ID"), true);
for (const key of ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"]) check(lockMarkup.includes(`>${key}</button>`), true, "numeric keypad remains available");
let libraryLoads = 0;
const detector = load("lib/face/detector.ts", {
  "@mediapipe/tasks-vision": { get FaceDetector() { libraryLoads++; throw new Error("Missing model"); }, FilesetResolver: {} },
}, { window: {} });
check(libraryLoads, 0, "detector module does not load MediaPipe on import");
await assert.rejects(detector.createFaceDetector(), /Model/); checks++;
check(libraryLoads, 1, "MediaPipe loads only on demand; failed model is not a fake success");
console.log(`PASS: ${checks} face guidance, authorization, fail-closed and camera lifecycle checks`);
