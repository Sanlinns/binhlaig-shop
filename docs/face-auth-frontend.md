# Face Authentication frontend

This frontend supports the legacy face status DTO and the 2026-12-20 settings/diagnostics contract. The reference is [face-api-contract.md](face-api-contract.md), copied read-only from the local Spring project. Local backend source is evidence of its contract, not proof that the same backend version or migration is deployed at api.binhlaig.com. No Spring code, database, production configuration or deployment was changed.

## Why the reported production messages appeared

| Reported message | Cause and current handling |
| --- | --- |
| Frontend disabled | The Next.js server's FACE_AUTH_ENABLED is missing or explicitly false. Only literal true enables the frontend flag; the default is false. It is independent of Spring's same-named variable. |
| Backend connected | The authorized Spring face endpoint returned an HTTP response. This does not imply biometric readiness. |
| Backend disabled | The actual Spring flag is false. The new DTO calls it serverEnabled; /status.enabled is its legacy alias. /settings.enabled means the shop preference and must never overwrite the server flag. |
| Availability/authentication not ready | The frontend gate, backend prerequisites and shop opt-in are distinct. A disabled flag or failed backend security prerequisite keeps authentication unavailable. HTTP 200 only means diagnostic retrieval succeeded. |
| All three models DISABLED | The backend model service reports DISABLED when Spring face auth is disabled. Changing the frontend flag cannot load or approve backend models. |
| Count unavailable | The old contract omitted registeredCount and the previous frontend discarded it even when present. Normalization now preserves a valid count including zero; omitted/invalid counts remain unknown. Global registered=false is not a count. |
| Update unavailable | The old contract omitted updatedAt and the prior frontend discarded it. Actual persisted timestamps now display verbatim in time elements; null stays unknown. checkedAt is a separate server observation timestamp. |
| Backend code shown as a dash | The old successful DTO omitted code; the previous adapter also discarded body codes in newer successful diagnostic responses. New FACE_AUTH_DISABLED, FACE_LIVENESS_UNAVAILABLE etc. are now preserved, even on HTTP 200. No code is invented from a model state. |
| Settings API unsupported | The previous frontend unconditionally rejected settings without contacting Spring. It now reads the real optional endpoint. 404/405 confirms unsupported; timeout/storage failures are distinct diagnostic errors. Successful core status remains visible. |

The latest backend still documents no approved PAD/liveness provider and rejects all production face presentations. Its existence of settings endpoints does not remove that security blocker. Model READY alone cannot enable biometric workflows.

## Configuration

These are server environment variables. Do not create NEXT_PUBLIC aliases.

| Variable | Local .env.local | Vercel Production |
| --- | --- | --- |
| SHOP_APP_ORIGIN | http://localhost:3000 | https://minishop.binhlaig.com |
| SPRING_API_BASE_URL | http://localhost:8080 | https://api.binhlaig.com |
| SHOP_SESSION_SECRET | Existing private random 32-byte Base64 session secret | Existing private value, identical across instances; do not rotate casually |
| FACE_AUTH_ENABLED | false by default; true enables the frontend gate only | false until approved activation; literal true when authorized prerequisites are met |

Only FACE_AUTH_ENABLED is specific to this frontend feature. getFaceFeatureConfig in lib/face/config.ts is the sole environment reader. No Spring model, threshold, encryption key or PAD configuration belongs in Next.js. Existing optional POS-share storage configuration remains unchanged.

For local work, npm ci, configure the existing auth variables and run npm run dev. Sign in as the existing tenant owner/admin and open /dashboard/settings. Backend health is readable with the frontend flag off. Missing backend configuration, endpoints or models does not block the rest of Settings or checkout.

## APIs and normalization

| Next route | Spring route | Behavior |
| --- | --- | --- |
| GET /api/face/status | GET /api/staff/face/status | Authenticated diagnostics. Owner status also probes optional settings once per refresh. |
| GET /api/face/status?staffId=PK | GET /api/staff/face/PK | Owner-only per-staff enrollment state/date; PK is staff.id, not the printed Staff ID/barcode. |
| GET /api/face/settings | GET /api/staff/face/status and GET /api/staff/face/settings | Owner-only normalized diagnostic/settings snapshot. Optional 404/405 does not erase core status. |
| PUT /api/face/settings | PUT /api/staff/face/settings | Boolean enabled plus optional numeric version. Validated owner/origin; server gates enabling. Success requires authoritative matching shopEnabled. |
| POST /api/face/challenge | POST /api/staff/face/challenge | Existing purpose/consent/PK validation, bounded streamed JSON, assigned-shared-staff restrictions and authoritative challenge validation. |
| DELETE /api/face/delete | DELETE /api/staff/face/PK | Confirmed owner-only withdrawal; requires upstream 204 and refreshes per-staff metadata. Works with face flags/AI disabled. |
| POST /api/face/register | No image forwarding in this release | Rejects before consuming biometric bodies until an approved live-evidence capture protocol is defined. |
| POST /api/face/verify | No image forwarding in this release | Rejects until approved capture and a compatible restricted POS handoff exist. Never creates a local session from a browser boolean. |

The documented redeem and rotate-key routes were inspected; neither is called by this frontend. Rotation is not part of the requested shop setting. No new Spring endpoints or authentication scheme are invented. The adapter reuses authRequest, getSession, validateSpringAccess and the existing shared authorize/refresh path. Existing auth-refresh and owner/session behavior remain intact.

normalizeFaceStatus is a pure allowlist parser for legacy/new DTOs. Missing booleans remain null rather than becoming false. In a legacy available=true response, top-level availability can establish backend readiness; model loading alone never can. For available=false without explicit prerequisite fields, those prerequisite fields remain unknown. Invalid counts, times, model strings and error codes are not passed through. Backend free-text messages, stack traces, filesystem paths and unknown payload fields are not exposed; known codes map to Burmese explanations. Backend capabilities are retained independently of this frontend's canEnroll/canUnlock compatibility gates.

New status semantics: backendReady is security prerequisites BEFORE shop opt-in; authenticationReady is backendReady AND shopEnabled. Enabling uses backendReady and approved READY model states, not authenticationReady=false caused solely by an opt-out. Otherwise the shop could never opt in. Settings support is confirmed by the real read endpoint. Read failure sets preference/version unknown and prevents enabling. A 401/403 is an authentication/authorization failure, not a harmless optional-endpoint absence.

All responses are private/no-store. Mutation origin checks, server-only bearer credentials and backend-derived shop scope are preserved. Settings accept enabled/version only, never shopId, staff identity or client authorization flags. Development-only upstream diagnostics log fixed operation/status/code, never bodies, credentials, images or results.

## Dashboard and persistent switch

The compact section groups System Status, AI Models, Staff Registration, Face Unlock Settings and Diagnostics. It supports the existing light/dark design with wrapping layouts for mobile and two columns on tablets/desktop. Green means connected/ready, orange unknown/configuration needed, red failed/unavailable, gray disabled. Known blockers are displayed together even when the frontend flag is disabled.

useFaceStatus loads once per mount, exposes manual Refresh Status, deduplicates concurrent reads, aborts on unmount and suppresses late results. There is no periodic polling. Skeletons cover checking; stale failed reads cannot leave actionable readiness behind. Camera Test remains available independently of loading/readiness.

The checkbox reflects only persisted shopEnabled. Clicking it opens an inline confirmation and does not optimistically change the saved value. PUT sends the last authoritative version when supplied, preventing lost updates. The client waits for matching backend confirmation and then refreshes status. Conflicts, timeouts and failed writes trigger an authoritative reread and a Burmese error, with no automatic write replay. An already-enabled preference can be disabled with the frontend or backend AI unavailable. No localStorage/sessionStorage security setting exists.

## Detection, enrollment and authentication are different

- Camera detection: MediaPipe only checks transient positioning/lighting/multiple faces on this device. The Camera Test starts only on a user click and does not create/upload a biometric image, register staff or create a session. Switching, hidden/pagehide, unmount and failed/late model loads release resources. Local assets and existing detector are unchanged.
- Enrollment readiness: requires an authorized active staff member in the current shop, explicit consent, backend enrollment approval and a one-use ENROLL challenge. The current backend has no approved PAD evidence protocol. Backend enrollmentSupported is displayed accurately, while the capture action remains disabled with a distinct explanation until that protocol can be implemented. Stored portraits/profile photos are never substitutes. Existing registration status/date and confirmed deletion work now, including withdrawal for inactive staff.
- Authentication readiness: requires server identity verification, PAD, approved models, encryption, calibrated comparison and shop opt-in. A verificationResult is not an authorization token. The documented /redeem revokes the source owner session with FACE_POS_SWITCH and creates a Spring STAFF session. This app's POS cookie, checkout and share grants currently depend on that owner session. Redeeming then retaining the old owner cookie or invoking ID-only login would violate the contract. POS unlock stays disabled until a compatible backend handoff and approved evidence protocol are provided. No generic READY field can bypass this.

The Face Unlock entry receives only whether the existing POS lock is an assigned terminal. It never receives owner credentials, a selectable staff list or a browser-controlled staff PK. Shared health authorization revalidates the existing grant/session/assigned staff and redacts shop preference, count, update/version metadata. Shared management and arbitrary per-staff status requests remain denied even if an owner cookie coexists. Current reusable share link, first-device pairing, expiry/revocation, assigned identity and idle policy are unchanged. A shared face handoff must preserve/revalidate that binding without revoking the credential required by the reusable grant; the current redeem API cannot do so.

Staff ID login, numeric keypad, large staff barcode camera/switching, 120000 ms inactivity lock, pending cart and checkout remain unchanged except passing assigned-terminal context to the face entry. Camera tests are mocked here; physical iPad Safari/Android Chrome compatibility is not asserted without a device run.

## Production deployment steps (manual; nothing deployed)

1. Review this frontend diff and the remaining existing lint/auth/share failures below before production release. Run npm ci, npm run test:face, npm run test:auth, npm run test:pos-share, npm run lint, npx tsc --noEmit and npm run build in CI.
2. In the existing Vercel project, open Settings > Environment Variables and set Production SHOP_APP_ORIGIN and SPRING_API_BASE_URL exactly as above. Preserve the existing SHOP_SESSION_SECRET and share-storage secrets. Set FACE_AUTH_ENABLED=false for the diagnostic rollout; true is a separate later activation decision. Do not add NEXT_PUBLIC credentials.
3. Review a preview of the intended frontend commit first. Use its actual preview origin in preview-specific auth/backend allowlist configuration; the existing origin checks must not be relaxed to a wildcard. Keep preview credentials separate and preserve the production origin.
4. After approval, deploy the reviewed frontend commit through the project's existing production Git workflow. For environment-only changes, open Deployments, choose the intended production deployment, use its ellipsis > Redeploy, confirm Production and the intended source. A redeploy of an old commit does not include these code changes. Verify the deployment's commit SHA and that minishop.binhlaig.com points to it.
5. Sign in as an authorized owner at https://minishop.binhlaig.com/dashboard/settings. Refresh once and check separate frontend/backend flags, backend diagnostic code, models, count, real update time and saved preference. A legacy settings 404/405 must leave core diagnostics intact. If backend source is newer than deployment, backend operators must deploy its existing settings/migration separately; this task makes no backend changes.
6. Verify anonymous access and paired-terminal management are denied. Check Staff ID and barcode login, both camera orientations, pending-cart relock, two-minute idle lock, shared expiration/revocation and checkout. Test iPad 1194x834 landscape/portrait, Android tablet, mobile and desktop in light/dark themes. Test denied camera permission, close/unmount, hidden tabs, slow model loads and missing local assets.
7. Before any real biometric activation, obtain an approved PAD evidence/capture protocol, backend biometric validation/calibration/key readiness and a compatible owner/shared POS handoff. Implement and test that protocol against a disposable environment. Changing FACE_AUTH_ENABLED alone cannot supply those capabilities. Confirm real /settings persistence, version conflict handling and disable-while-unready behavior before approving shop opt-in.

Vercel references: [environment variables](https://vercel.com/docs/environment-variables) and [redeploying](https://vercel.com/docs/deployments/managing-deployments#redeploy-a-deployment). Variable edits affect new deployments, so redeploy the reviewed source after changing them.

## Troubleshooting

- Frontend disabled: set the server variable in the correct Vercel environment and redeploy; do not edit normalized JSON or introduce a public flag.
- Backend disabled/models disabled: ask backend operators to inspect Spring's configuration. Frontend and backend flags are separate. Continue using Staff ID/barcodes.
- MODEL_MISSING/NOT_CONFIGURED: show the affected detection/recognition message. READY does not imply approved PAD, encryption or threshold readiness; use exact backend codes.
- FACE_LIVENESS_UNAVAILABLE: the documented provider is intentionally unavailable. There is no frontend bypass or safe single-photo substitute.
- FACE_ENCRYPTION_UNAVAILABLE or FACE_THRESHOLD_UNAVAILABLE: backend security configuration is incomplete. Do not put those secrets/thresholds into this frontend.
- FACE_SETTINGS_UNSUPPORTED / 404 / 405: optional endpoint missing/unsupported; check deployed backend version. Core connectivity/status remain valid.
- FACE_SETTINGS_UNAVAILABLE / 503: settings/statistics storage may be unavailable, including a missing backend migration. Preserve unknown values and do not invent zero/false.
- FACE_SETTINGS_CONFLICT / 409: reload before confirming a new change. Do not silently replay a stale write.
- 401: sign in again through the existing auth flow. 403: verify owner/admin permission and current shop; shared terminals cannot manage enrollment/settings.
- 429: wait before manual retry. Timeout/network failure: check the server-to-Spring connection; a lost write response is not permission to assume success or automatically replay.
- Camera permissions: HTTPS (or localhost), allow camera in Safari/Chrome site settings. Camera Test is independent of Spring. Check same-origin /face model/WASM assets if detection fails.

## Validation results

- Face suite: 306 passing checks, including normalization/version compatibility, flags, counts, timestamp, optional settings, genuine settings writes/CAS, owner/origin/shared restrictions, no biometric/session shortcuts, request lifecycle, real rendered dashboard states, existing keypad/scanner markup, idle policy, guidance and camera cleanup.
- TypeScript and focused ESLint: passed for face code/routes/tests and the touched POSLockScreen.
- Production build: passed after the sandbox blocked worker spawn with EPERM and worker execution was authorized.
- Repository lint: 49 errors, 22 warnings in existing unrelated files; touched face/POS lock files have no lint diagnostics.
- Existing shared POS suite: fails with existing POSApiError LINK_CHANGED. Shared implementation/test was not changed.
- Existing auth suite: fails at the existing assertion `staff selector fails closed without durable controls`, matching the prior documented baseline. No auth implementation/test was changed.

Automated provider/camera/DOM tests use mocks and do not establish production PAD, live backend interoperability or physical tablet behavior. No tests were removed or disabled. No deployment was performed.

## Camera Test follow-up

Camera Test now displays the actual video resolution, requests autoplay with inline muted playback, and offers browser fullscreen when supported. If MediaPipe initialization fails, the preview remains open with an explicit detection-unavailable warning; Retry restarts camera and detector initialization. This fallback never marks face positioning ready or enables enrollment/authentication. Existing hidden-page and unmount cleanup still stops the stream.

The current checkout has no adjacent Spring repository. The checked-in contract copy remains the available reference; latest backend source and deployed compatibility were not independently confirmed. Registration and unlock remain blocked by the documented PAD protocol and owner-session redemption incompatibility. No new API formats or successful biometric responses were introduced.

Registration dialog now includes independent Camera Test and expandable administrator diagnostics. Capability normalization separates enrollment, model readiness, unknown encryption/calibration readiness and frontend capture/handoff support. Backend READY model states alone cannot enable enrollment. No approved capture implementation exists in the available contract, so capture and POS handoff remain explicitly unsupported; no photographic enrollment handler or fabricated success was added.
