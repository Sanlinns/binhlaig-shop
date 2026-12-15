# Spring authentication migration

Implemented in the frontend only. No Spring source, PostgreSQL schema/data,
production API, or real authentication credentials were modified or exercised.

## Architecture and security

Browser requests go to Next.js route handlers, which call the existing Spring
API. `lib/auth.ts` supplies server-only origin validation and bounded upstream
requests. `lib/spring-sign-in.ts` validates the login response and verifies the
bearer against `/api/me/profile` before creating a session. Business type must
equal `MINI_SHOP` in both responses. Profile identity, token account/shop/session
claims and login identity must agree. JWT decoding alone never authorizes access.

`lib/shop-session.ts` uses AES-256-GCM with a new random IV per cookie, binding the
authenticated ciphertext to the configured frontend origin. One host-only
`binhlaig_mini_shop_session` cookie contains the access credential, optional real
refresh credential and minimal identity/expiry metadata. The separate HttpOnly
device cookie is bound into that ciphertext. Cookies use Path=/, SameSite=Lax,
HttpOnly, Secure in production (or HTTPS development), and no Domain attribute.
The encrypted value is capped at 3,800 characters. No token is sent through public
JSON, Client Component props/state, browser-readable cookies or browser storage.

`getSession()` validates cookie integrity/device binding/expiry and verifies the
current bearer/profile with Spring on every call. It is not globally cached.
`requireSession()` redirects missing/invalid authentication to sign-in.
`getPOSSession()` preserves its `{ token, user }` server-side contract and maps
authentication failures to the existing POS application error type. Existing
business requests still authenticate and authorize through Spring.

## Existing Spring contracts used

Inspected read-only in `Sanlinns/spring_pos_api`, tree
`094f4eb282d44bfeaf9c92eb6c4d4cc98c31360f`:

- `POST /api/auth/login`: existing normalized shopCode/username and exact password,
  configured Origin, X-Device-ID and X-Device-Name.
- `GET /api/me/profile`: signature/session/account/shop validation by Spring.
- `POST /api/auth/refresh/idempotent`: existing database idempotency contract,
  X-Refresh-Request-ID and X-Refresh-Contract=database-idempotency-v1.
- `POST /api/auth/logout`: existing bearer-based current-session revocation.

References:
[AuthController](https://github.com/Sanlinns/spring_pos_api/blob/094f4eb282d44bfeaf9c92eb6c4d4cc98c31360f/src/main/java/com/binhlaig/pos/auth/AuthController.java),
[SessionService](https://github.com/Sanlinns/spring_pos_api/blob/094f4eb282d44bfeaf9c92eb6c4d4cc98c31360f/src/main/java/com/binhlaig/pos/auth/session/SessionService.java),
[MeController](https://github.com/Sanlinns/spring_pos_api/blob/094f4eb282d44bfeaf9c92eb6c4d4cc98c31360f/src/main/java/com/binhlaig/pos/me/MeController.java).

Business product, sales, inventory, staff-management and other endpoint paths
remain unchanged. No new Spring endpoint is assumed or created. The repository
contract was inspected; the production backend's deployed version was not probed.

## Expiration, refresh and logout

Access expiry never exceeds the Spring JWT expiration. With a real `pos_refresh`
cookie in the login response, the encrypted session's absolute expiration follows
that cookie's Max-Age; rotations cap it at the previous absolute expiration.
Without a refresh cookie, the session ends at access expiry and requires login.

`proxy.ts` renews credentials within 30 seconds of access expiry before dispatching
protected page/API requests, including `/api/auth/session`. It supplies the renewed
cookie to both the downstream request and browser response. Server Components only
read cookies. Each rotation derives the same secret HMAC request ID from the
session/refresh generation across frontend instances; the backend's existing
database contract handles concurrency. The frontend never falls back to the
replay-sensitive `/api/auth/refresh` endpoint. An absent contract returns a clear
503 and preserves the cookie. Transport failures also preserve it; the next
request uses the same idempotency identifier. No request is automatically replayed,
including checkout, stock-in or payments. Request IDs and financial logic are
untouched.

Logout checks Origin, attempts backend revocation (refreshing expired access when
possible), then always expires local owner/staff/device and observed legacy auth
cookies. Its JSON reports `remoteRevoked` honestly. A late concurrent refresh can
write a cookie, but backend revocation prevents it from authorizing access; a
stateless BFF does not claim independent server-side cookie revocation. Rotating
SHOP_SESSION_SECRET invalidates all frontend cookies.

## Deliberately unavailable operations

- The existing POS staff-ID/barcode selector depended on durable attempt limits
  and one-active-staff-session invalidation. The inspected staff API supplies
  CRUD/lookup and a separate password-based account login, not equivalent controls
  for this owner-bound selector. Removing the durable store while issuing a
  stateless selector cookie would weaken those controls. Staff login/activity and
  checkout therefore fail closed with `STAFF_AUTH_UNAVAILABLE` (503); session reads
  remain locked and staff logout still clears its cookie. No PIN, role or browser
  staff ID can bypass this. This is a production POS availability limitation.
- Office Report catalog imports previously read `dailydata.shop_catalog` directly.
  There is no verified equivalent API for that catalog. Its protected page retains
  the existing shell and shows an unavailable message; normal shop products,
  product creation and product master/category workflows remain available.

No replacement database, process-memory session store, resettable rate-limit
cookie, fake refresh credential or mock production authentication was introduced.

## File inventory

Modified:

```text
.gitignore
app/(auth)/sign-in/page.tsx
app/dashboard/products-shop/page.tsx
app/dashboard/products/create/page.tsx
app/dashboard/products/page.tsx
app/page.tsx
app/shop/products/page.tsx
components/sidebar/dashboard-header.tsx
lib/auth.ts
lib/pos/server.ts
lib/pos/staff-session.ts
lib/session.ts
lib/shop-session.ts
lib/spring-access.ts
lib/spring-sign-in.ts
package.json
package-lock.json
```

Created:

```text
.env.example
app/api/auth/login/route.ts
app/api/auth/logout/route.ts
app/api/auth/refresh/route.ts
app/api/auth/session/route.ts
app/dashboard/error.tsx
app/error.tsx
components/auth/LogoutButton.tsx
components/auth/SessionNotice.tsx
docs/AUTH_MIGRATION.md
proxy.ts
scripts/test-auth.mjs
```

Deleted: `app/api/auth/[...all]/route.ts`. Other obsolete modules were refactored
in place. `lib/mongo-runtime.ts` was not present. Removed direct dependencies:
`better-auth` and `mongodb`; npm removed 31 packages and updated its lockfile.
The optional separate adapter package was not installed. `npm ls better-auth
mongodb --all` reports an empty tree. Existing environment files were not changed.

## Verification

- Actual `npm run build`: exit 0; all 44 pages generated; Next.js 16.4.6.
  MONGODB_URL, MONGODB_ENABLED, BETTER_AUTH_SECRET and SHOP_SESSION_SECRET were
  explicitly empty in the build process. No request-specific backend access was
  needed during prerendering. Cache Components, partial prefetching and agent
  feedback remain enabled.
- `npx tsc --noEmit`: exit 0.
- `npm run test:auth`: exit 0; 66 assertions against a local production Next.js
  server and local mock Spring server, with old auth environment variables empty.
  Coverage includes normalized login/exact password, strict business type, expired
  token/subscription, origin protection, secure cookie scope/size, token-free JSON,
  protected navigation, product/sales/inventory reads, device binding, tampering,
  invalid/expired/cross-shop cookies, concurrent idempotent rotation, expiration
  during Server Component navigation, missing refresh contract, backend revocation,
  staff/checkout denial, public-page availability and logout during backend failure.
  No financial operation reached even the mock backend.
- Full `npm run lint`: 47 existing errors and 22 warnings. These include JSX in
  try/catch, hook rules, prefer-const and image warnings. No new lint errors remain.
  Targeted lint of the new/refactored auth files, proxy, affected server pages,
  error boundaries, header and test script passes. Sign-in retains its two existing
  embedded-image warnings; its visual design was preserved.
- `git diff --check`: passed. Reviewed the final diff. No dependency upgrades,
  commits, pushes, deployments, database changes or real financial transactions.

Real-account/backend integration and browser hydration/interaction tests remain
outstanding; the automated suite tests HTTP rendering and frontend contract logic,
not the real backend's database implementation. Build warning: an unrelated
`C:\Users\Owner\package-lock.json` is outside this Git repository and is ignored.

## Vercel configuration and release steps

1. Set server-only environment variables in the intended Vercel environment:

   ```text
   SHOP_APP_ORIGIN=https://minishop.binhlaig.com
   SPRING_API_BASE_URL=https://api.binhlaig.com
   SHOP_SESSION_SECRET=<Base64 encoding of 32 cryptographically random bytes>
   ```

   Generate the key in a trusted local terminal with
   `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`.
   Keep the same key across frontend instances. Never use NEXT_PUBLIC_ for it.
   `.env.example` contains localhost development settings; no real env was changed.
2. The frontend no longer reads MONGODB_URL, MONGODB_ENABLED or BETTER_AUTH_SECRET;
   remove those settings from Vercel when releasing. No MongoDB connectivity is
   required. Existing upstream feature flags are unchanged.
3. Before release, confirm the deployed backend already matches the inspected
   idempotent refresh contract and accepts the configured frontend Origin. This
   migration does not require or perform backend source/database changes. If the
   deployed contract differs, refresh fails safely rather than silently using an
   unsafe alternative.
4. Run `npm ci`, `npm run build` and `npm run test:auth` in the frontend checkout.
   Vercel uses the existing Next.js framework preset and build command. Preview
   origins must be explicitly configured and allowed; an arbitrary inbound Host
   or Origin is never trusted as configuration.
5. Validate a real MINI_SHOP account, logout/remote revocation, concurrent tabs,
   expiration, product/sales/inventory reads and user-facing error states in the
   intended environment without financial transactions. Existing users must log
   in again; old cookies are not accepted by the new architecture.
6. Build readiness is confirmed; full POS feature parity is not. Staff selector,
   checkout and Office Report import remain unavailable under the current
   frontend-only constraints. Do not describe this as an unrestricted POS release.
