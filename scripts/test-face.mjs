// Local isolated contract tests. No real credentials, cameras, images or backend.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let checks = 0;
function check(actual, expected, message) { assert.equal(actual, expected, message); checks++; }
function load(path, mocks = {}, globals = {}) {
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(source, { exports, require: key => key in mocks ? mocks[key] : require(key), Request, Response, Headers, AbortController, AbortSignal, DOMException, setTimeout, clearTimeout, performance, console, ...globals });
  return exports;
}
const types = load("lib/face/types.ts");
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
let role = "OWNER", shared, revoked = false, originOK = true, flag;
const server = load("lib/face/server.ts", {
  "server-only": {}, "next/headers": { cookies: async () => ({ get: () => shared ? { value: shared } : undefined }) },
  "next/server": { NextResponse: { json: (data, init) => Response.json(data, init) } },
  "@/lib/auth": { AuthError: class extends Error {} },
  "@/lib/session": { getSession: async () => session },
  "@/lib/spring-access": { validateSpringAccess: async () => ({ role, shopId: 10 }) },
  "@/lib/pos/share": { visitorCookie: "pair", authorize: async () => { if (revoked) throw new POSApiError("Revoked", 403, "LINK_INVALID"); } },
  "@/lib/pos/staff-session": { assertPOSRequestOrigin: () => { if (!originOK) throw new POSApiError("Origin", 403, "INVALID_REQUEST_ORIGIN"); } },
  "@/lib/pos/server": { POSApiError }, "./types": types,
}, { process: { env: { get FACE_AUTH_ENABLED() { return flag; } } } });
const req = (headers = {}) => new Request("https://shop.test/api/face/verify", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: "{}" });
for (flag of [undefined, "false", "true"]) {
  const status = await server.faceStatusResponse();
  check(status.status, 200);
  check((await status.json()).available, false);
  for (const admin of [true, false]) {
    const response = await server.faceUnavailableResponse(req(), admin);
    check(response.status, 503);
    check((await response.json()).ok, false);
    check(response.headers.get("set-cookie"), null, "unavailable must never create a session");
    check(response.headers.get("cache-control"), "private, no-store");
  }
}
session = null;
check((await server.faceUnavailableResponse(req(), true)).status, 401);
session = { token: "private", shopId: 10 }; role = "CASHIER";
check((await server.faceUnavailableResponse(req(), true)).status, 403);
role = "OWNER"; shared = "paired";
check((await server.faceUnavailableResponse(req(), true)).status, 403, "paired browser cannot enroll even with owner cookie");
check((await server.faceUnavailableResponse(req(), false)).status, 503);
revoked = true;
check((await server.faceStatusResponse()).status, 403);
check((await server.faceUnavailableResponse(req(), false)).status, 403);
shared = undefined; revoked = false; originOK = false;
check((await server.faceUnavailableResponse(req(), true)).status, 403);
originOK = true;
check((await server.faceUnavailableResponse(req({ "content-length": "3000000" }), true)).status, 413);
check((await server.faceUnavailableResponse(req({ "content-type": "text/plain" }), true)).status, 415);
let bodyRead = false;
await server.faceUnavailableResponse({ headers: new Headers({ "content-type": "multipart/form-data" }), get body() { bodyRead = true; throw new Error("must not read"); } }, true);
check(bodyRead, false, "disabled server does not read biometric body");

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
const { default: Unlock } = load("components/face/FaceUnlockDialog.tsx", { "@/lib/face/types": types });
check(renderToStaticMarkup(Unlock()).includes('disabled=""'), true, "no backend means no face unlock action");
for (const consent of [false, true]) {
  let state = 0;
  const react = {
    useState: value => [state++ < 2 ? consent : value, () => {}],
    useRef: () => ({ current: null }), useEffect() {},
  };
  const { default: Register } = load("components/face/FaceRegisterDialog.tsx", {
    react, "@/lib/face/types": types,
    "./FaceStatusBadge": { default: () => null },
    "@/lib/face/client": { getFaceStatus: async () => { throw new Error("Not ready"); } },
  });
  const html = renderToStaticMarkup(Register({ staff: { fullName: "Test Staff", staffId: 123, shopId: 10, shopCode: "TEST" }, onClose() {} }));
  check((html.match(/checked=""/g) || []).length, consent ? 2 : 0, "explicit identity and consent checkboxes default off");
  check(/disabled=""[^>]*>Register \/ Update Face/.test(html), true, "consent cannot bypass backend unavailability");
}
let libraryLoads = 0;
const detector = load("lib/face/detector.ts", {
  "@mediapipe/tasks-vision": { get FaceDetector() { libraryLoads++; throw new Error("Missing model"); }, FilesetResolver: {} },
}, { window: {} });
check(libraryLoads, 0, "detector module does not load MediaPipe on import");
await assert.rejects(detector.createFaceDetector(), /Model/); checks++;
check(libraryLoads, 1, "MediaPipe loads only on demand; failed model is not a fake success");
console.log(`PASS: ${checks} face guidance, authorization, fail-closed and camera lifecycle checks`);
