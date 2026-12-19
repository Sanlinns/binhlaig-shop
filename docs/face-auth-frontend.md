# Face registration and POS unlock frontend

## Current behavior

This repository uses Next.js 16.4.6 App Router with Cache Components, React 19.3, strict TypeScript, Tailwind 4 (`app/globals.css`, PostCSS/Turbopack integration), Lucide and Spring Boot authentication. The installed Next route-handler and lazy-loading guides were read before implementation.

No existing Spring face endpoints, enrollment metadata, challenge/session contract or persistent face setting was found in the repository. The implementation deliberately has **no functional enrollment or verification adapter**, even if `FACE_AUTH_ENABLED=true`. A flag cannot make the backend ready. Registration/update/delete controls and Face Unlock remain disabled. No face capture, upload, session creation, enrollment success or identity verification is simulated. Enrollment status and dates are unknown, not falsely reported as unregistered.

Camera Test is working frontend functionality independent of authentication availability. It performs real MediaPipe positioning detection on the device, without capturing a Blob, uploading or retaining images. Detection does not establish identity or liveness. No blinking/head-motion identity checks exist.

## Files

Created:

- `components/face/FaceCamera.tsx`: on-demand tablet camera test, permissions/errors, switch/retry, cleanup and 6 Hz detection.
- `components/face/FaceGuide.tsx`: Burmese guidance and stability progress.
- `components/face/FaceRegisterDialog.tsx`: selected staff/shop confirmation, optional informed consent, unknown status/date, disabled register/update/delete, service retry and cancel.
- `components/face/FaceUnlockDialog.tsx`: disabled Lucide Face Unlock entry point. No active camera dialog until an authorized backend contract exists.
- `components/face/FaceStatusBadge.tsx`: honest unknown enrollment status.
- `components/face/FaceSettings.tsx`: availability/readiness, service check/retry, local camera test, staff-management link and disabled persistent-setting toggle.
- `lib/face/{types,client,server,camera,detector,guidance}.ts`: typed proposed contracts, abortable status fetch, server-only configuration/authorization, serialized permission requests, dynamic MediaPipe loader and pure guidance calculations.
- `app/api/face/{status,register,challenge,verify,delete}/route.ts`.
- `scripts/test-face.mjs`: isolated executable contract and lifecycle checks following the repository's Node/TypeScript VM testing convention.
- `public/face/{README.md,LICENSE.txt,NOTICE,model-card.pdf,blaze_face_short_range.tflite}` and `public/face/wasm/{vision_wasm_internal.js,vision_wasm_internal.wasm,vision_wasm_module_internal.js,vision_wasm_module_internal.wasm}`.
- This documentation.

Modified:

- `components/staff/StaffDashboard.tsx`: lazy consent dialog action per existing staff row. The page already requires owner/admin access through `loadStaff`.
- `components/pos/POSLockScreen.tsx`: disabled Face Unlock entry above the existing login form.
- `app/dashboard/settings/page.tsx`: face section after the existing POS Share panel.
- `.env.example`: `FACE_AUTH_ENABLED=false`.
- `package.json`, `package-lock.json`: exact dependency `@mediapipe/tasks-vision@1.5.0`; `npm run test:face`.
- `eslint.config.mjs`: ignore only unmodified vendored WASM loader JavaScript.

## Authorization and routes

All responses use `Cache-Control: private, no-store`. Status is authenticated. Mutations use existing `assertPOSRequestOrigin` CSRF/origin validation and Spring-backed session/profile authorization. Owner shop identity comes from the authenticated session. Paired browsers cannot manage enrollment, even if an owner cookie also exists. Shared status/verification access reuses `authorize`, including revoked/expired grant, upstream account, active staff and shop validation. Shared access returns no staff list, tokens or dashboard access.

| Frontend route | Present response after authorization | Required future backend capability |
| --- | --- | --- |
| GET `/api/face/status` | Explicit unsupported capabilities, unknown count/date | Authorized availability, shop setting and non-biometric enrollment metadata |
| POST `/api/face/register` | 503 unavailable | Owner/admin consent-bound live enrollment/update |
| POST `/api/face/challenge` | 503 unavailable | Short-lived, single-use, server-bound verification challenge |
| POST `/api/face/verify` | 503 unavailable; never sets POS session | Authoritative one-to-one verification and session authorization |
| DELETE `/api/face/delete` | 503 unavailable | Owner/admin deletion and metadata confirmation |

These are Next.js routes, **not claims that the same Spring paths exist**. Actual upstream paths, payloads and errors must be supplied and implemented before activation. A persistent shop-setting endpoint is also required. No proxy calls to invented Spring endpoints are made.

The unavailable mutation handler checks content type and rejects oversized declared content lengths before reading the body; it never consumes image data. It does **not** implement a future upload parser. Before accepting any uploads, add a streamed actual-byte cap (including requests with missing or inaccurate Content-Length), multipart allowlist, JPEG magic/decoding/dimension checks, maximum 2 MiB per image, exact image count and total cap from the approved contract. Do not merely change the flag or remove the unavailable response.

## Required backend contract and workflows

The interfaces in `lib/face/types.ts` are proposals, not an integration contract. The backend team must specify image/video count, media format, liveness protocol, enrollment consent version, retention and deletion policy, supported staff roles and authorization semantics.

Enrollment: owner/admin selects an existing active staff member; server resolves membership in the authenticated shop; confirm identity/shop; staff explicitly consents; only then open live camera; require exactly one well-positioned stable face; capture the approved input; submit once with idempotency protection through Next; update status only from authoritative confirmation. Never use gallery/profile images. Cancellation and close must discard in-memory captures. Backend failure must remain failure. Updating/deleting requires confirmation and authoritative refreshed metadata. A staff-supplied shop ID is never authority.

Verification: normal POS first claims a valid Staff ID. Shared POS uses only the `authorize` result's assigned identity, with no identity picker or staff list. Any claimed conflicting ID must be rejected. Bind each challenge to shop, staff database ID, device/session or shared grant, purpose and expiry. Consume challenges atomically, prevent replay and rate-limit attempts. Server verifies identity and appropriate presentation-attack/liveness evidence; client positioning scores must never authorize anything. Verification must return a validated authoritative authorization result; only then implement a dedicated server path that creates/refreshes the POS staff session using existing idle/security constraints. Never invoke the ID-only login endpoint after a browser detection callback. Recheck active staff and shared grant revocation immediately before session issuance. Expose only the existing safe POS session shape; never Spring access/refresh credentials. Include challenge-expired, mismatch, inactive/wrong-shop, revoked link, timeout and enrollment-conflict errors. No raw biometric payload logging.

Persistent setting: an owner/admin-only shop-scoped backend read/write setting, disabled by default, authoritative response, auditable changes and no browser storage. The current UI has no localStorage toggle. Counts/dates display only when provided by the backend.

## Camera implementation and permissions

The user explicitly clicks Camera Test to mount a dynamically imported client component (`ssr:false`). MediaPipe and models load only inside that component's effect. Startup/checkout and barcode detection do not load them. The detector uses the CPU delegate and `VIDEO` mode, throttled to roughly six observations per second rather than every animation frame. A worker is a future optimization if physical-tablet profiling shows UI contention.

HTTPS is required in production; localhost is permitted by supporting browsers. Allow camera permission in Safari/Chrome site settings. The camera uses no audio, prefers front-facing 1280x720 video, `playsInline` and muted playback. Switching stops the prior stream. The video and guide share the source aspect ratio with contain geometry; mirrored front preview uses a symmetric guide. Resize/orientation resets stability. Guidance handles no/multiple faces, bounds, distance, estimated face-region light and movement. These thresholds are capture-quality heuristics, not biometric guarantees.

Permissions are serialized across Strict Mode remounts; pending streams that resolve after cancellation stop immediately. Close/unmount/navigation, `pagehide`, and hidden visibility stop tracks, clear detection timers, detach video and close detector resources. Hidden pages require an explicit Retry, never automatic camera restart. Slow model initialization finishing after cancellation closes its result. Model/camera errors stop the camera and allow Retry. Only one camera test is mounted by the Settings section.

There is no capture control in Camera Test. After a future successful enrollment capture, stop the stream before submission and discard images on success, failure, cancellation and timeout. This lifecycle must be tested with the eventual capture implementation.

## Local and production setup

1. `npm ci` using the committed lockfile.
2. Configure existing Spring auth/origin/session variables from `.env.example`. Add `FACE_AUTH_ENABLED=false` on the server. No new public environment variables or credentials are needed.
3. `npm run dev`; sign in with an authorized shop account.
4. Settings → Face Authentication → Camera Test. Allow permission. Test switches, Retry, close/Escape, tab hiding and return, portrait/landscape, permission denial and unavailable model handling.
5. Staff → face icon on an existing row. Verify staff/shop and consent checkboxes. Register/update/delete must remain disabled; Retry checks readiness without capturing/uploading. Status/date remain unknown until backend support exists.
6. POS: verify disabled Face Unlock text, Staff ID login/keypad, large barcode scanner, pending-cart relock, two-minute inactivity lock and checkout. Repeat assigned-staff shared POS tests and revoked/expired links.

MediaPipe source/license/model provenance and exact locations are in `public/face/README.md`. Assets are committed, served from the same origin, and require no CDN during normal use. Keep WASM and npm package versions aligned. Vercel must serve `.wasm` as `application/wasm`, permit same-origin model fetches and WASM execution under any added CSP, and retain HTTPS/camera permission policies. Verify an actual Vercel preview and physical tablet browser before production activation; a local build is not proof of hardware behavior.

No images/embeddings are stored in localStorage, sessionStorage, IndexedDB, public directories or logs. Public assets are model/runtime files only. The current camera test samples transient canvas pixels and never creates an upload. Server-only flag and authentication code are not imported by client components.

## Validation and limitations

Executed in this workspace:

- `npm run test:face`: **71 checks passed** for face guidance, fail-closed routes (flag on/off), unauthenticated/non-admin access, paired browser management denial, origin, revoked links, type/declared-size rejection, no body reading or session cookies, serialized permission requests, late stream cancellation, permission messaging, actual component effect cleanup on unmount/hidden/pagehide disabled unlock markup, explicit consent defaults and lazy model failure. DOM/media/model resources are mocks; these are not physical webcam tests.
- `npx tsc --noEmit`: passed.
- `npm run build`: passed after approving child-process execution outside the sandbox (initial worker spawn was EPERM). All five face API routes are present in production output.
- Focused ESLint for new face components/modules/routes/test: passed.
- `npm run lint`: **fails**, 49 errors and 22 warnings in existing repository code; no diagnostics in new face code. Vendored runtime files are excluded without disabling application checks.
- `npm run test:auth`: **fails** at `staff selector fails closed without durable controls`; expects `STAFF_AUTH_UNAVAILABLE` from the existing Staff ID implementation. Local server execution needed approval after initial EPERM.
- `npm run test:pos-share`: **fails** with `POSApiError LINK_CHANGED`. Existing share/storage implementation and tests were not modified.

Staff ID login, barcode scanner implementation, POSStaffGuard/two-minute timeout, MiniShopPOS, pending checkout/cart, inventory calculations, shared terminal URL mapping, backend/session implementation and database behavior were left unchanged. Their full successful end-to-end regression is **not claimed**, given existing failing suites and no physical device run.

Before activation: obtain and implement the backend contract above, server-authoritative dedicated session issuance, consent/retention policy, persistent setting, actual streamed image validation, replay/rate-limit controls and complete capture/submission/error UIs; resolve existing test-suite failures; test physical iPad 1194×834 landscape/portrait, Android tablets, desktop and mobile Safari/Chrome, slow model loads, camera leaks, light/dark UI and Vercel preview. Preserve non-biometric alternatives. Nothing was deployed.
