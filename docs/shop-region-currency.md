# Shop region, currency and timezone

The same frontend serves Myanmar, Thailand and Japan shops. The authenticated
shop determines currency; the interface stays Burmese. There is no exchange
rate, currency conversion, mixed-currency payment or currency selector.

## Approved configuration

| Region | Code | Symbol | Decimals | Position | Timezone | Quick cash |
| --- | --- | --- | --- | --- | --- | --- |
| MYANMAR | MMK | ကျပ် (accepts backend `Ks`) | 0 | AFTER | Asia/Yangon | 500, 1000, 2000, 5000, 10000, 20000, 50000 |
| THAILAND | THB | ฿ | 2 | BEFORE | Asia/Bangkok | 20, 50, 100, 500, 1000 |
| JAPAN | JPY | ¥ | 0 | BEFORE | Asia/Tokyo | 1000, 2000, 5000, 10000 |

`lib/currency/config.ts` contains the only region mapping. It returns a fresh
configuration object and denomination array. No mutable current-currency state,
device locale, IP lookup or process timezone is used. Myanmar's existing 50000
button is preserved. Exact payment uses the actual cart total.

## Authentication and backend contract

The existing flow remains `POST /api/auth/login`, verified with
`GET /api/me/profile`. Refresh remains
`POST /api/auth/refresh/idempotent` with its existing request ID and required
`X-Refresh-Contract: database-idempotency-v1` header. Business type, identity,
device binding and encrypted HttpOnly cookie protections are unchanged.

The frontend accepts these **flat** metadata fields from the authenticated
login/refresh response and verified profile:

```json
{
  "shopId": 1001,
  "businessType": "MINI_SHOP",
  "region": "THAILAND",
  "timezone": "Asia/Bangkok",
  "currencyCode": "THB",
  "currencySymbol": "฿",
  "currencyDecimalDigits": 2,
  "currencyPosition": "BEFORE"
}
```

Existing credentials, user identity fields and refresh cookies are still
required by the existing authentication contract. `region` alone is sufficient
for currency metadata; absent optional fields are derived from the mapping.
Any supplied region, currency code, decimal count, position, timezone or symbol
must agree with that mapping, including across login, profile and refresh.
Unknown or contradictory metadata produces `SHOP_CURRENCY_CONFIGURATION`
instead of assigning MMK.

For older responses/sessions without a region, the resolver calls the existing
authenticated `GET /api/receipt-settings/my-shop`. It requires a numeric
`shopId` matching the authenticated shop plus a valid `region`; any supplied
currency fields must also agree. It does not guess an unimplemented settings
endpoint. Backend outages remain errors rather than a default currency.

The normalized configuration is stored in `SessionData.currency` inside the
existing encrypted session cookie. Refresh validates and preserves it. Legacy
read-only session recovery resolves it per request until a new login/refresh
writes a cookie. Logout already expires the entire session. New login creates
a fresh provider keyed by session ID and clears the previous staff cookie.
No bearer or refresh token is included in provider props or stored in browser
storage. Existing localStorage receipt options contain printer preferences only.

Production Spring response bodies were **not** observed with real credentials.
This change integrates the existing endpoints and tests them with a local mock;
it does not establish that every field is already available in production.
No Spring repository was modified.

## Provider, formatting and input

`CurrencyProvider` receives serializable configuration after server
authentication, inside the dashboard's existing Suspense boundary. There is
no initial MMK fallback. `useShopCurrency` and `useMoneyFormatter` expose the
configuration and money formatting to client components. Server utilities take
explicit configuration/timezone arguments. No hooks run in server utilities.

`formatMoney`, `formatMoneyNumber` and `getQuickCashAmounts` are reusable helpers.
Formatting uses Latin digits, grouping, currency position and THB's two fixed
decimals. Invalid/null values display an em dash. Negative values retain the
sign. Quantities, receipt counts, IDs, barcodes and product codes remain numbers.

Whole MMK/JPY values use zero decimal places. Existing fractional weighted sale
amounts and historical values retain up to two decimals instead of silently
rounding away money. This does not change their stored amount. New monetary
entry follows the region's decimal rules. Exact payment also accepts an existing
fractional weighted total in a zero-decimal region; its comparison uses minor
units. Ordinary whole-unit cash editing remains whole-unit.

`CurrencyInput` accepts temporary decimal editing such as `12.`, uses the decimal
keyboard for THB, and validates on blur. Form/server submission validation
continues to reject invalid or excessive precision. POS cash editing prevents
multiple decimal points and excess decimal digits. Product editing adds native
form validity feedback without changing quantity validation. Product creation,
purchase money inputs, product tables, POS, inventory price displays, reports,
receipt preview and staff salary displays use the shop configuration.

## Precision and checkout

The existing POS `moneyToMinor`/`moneyFromMinor` scale remains **100 for every
region**. Backend prices and request amounts remain numeric major-unit values.
They are not multiplied/divided twice. Quantity scale, minimum sale quantities,
weighted calculations and unit costs are unchanged. Currency display rounding
does not alter calculation inputs. Summary/chart accumulation uses integer
minor units. Existing checkout validation already rejects money beyond two
decimal places and compares expected totals in minor units.

Checkout obtains currency from the verified owner session or authorized shared
grant. Client-supplied currency/region is not used. The checkout payload, request
IDs, duplicate protection, unknown-result retry path, staff verification and
price override permissions are retained.

| Items | Total | Cash | Change |
| --- | --- | --- | --- |
| 12.50 × 2 | ฿25.00 | ฿100.00 | ฿75.00 |
| 15.75 × 3 | ฿47.25 | ฿50.00 | ฿2.75 |
| 99.50 × 1 | ฿99.50 | ฿100.00 | ฿0.50 |
| 12.50 × 2 + 25.75 + 7.00 × 3 | ฿71.75 | ฿100.00 | ฿28.25 |
| 0.10 + 0.20 | ฿0.30 | — | — |

Cash 125.00 is insufficient for a 125.50 total; the existing checkout handler
rejects it using minor units. Arithmetic/cart checks run locally; a real Spring
checkout was not submitted during implementation.

The existing inventory stock-in contract contains `requestId`, `productId`,
`quantity` and `reason`, with no purchase-price/cost payload. It is preserved.
Financial purchasing entry uses the existing purchase module. No unsupported
cost fields or duplicate stock-in requests were introduced. Adding purchase
costs directly to that stock-in endpoint requires a verified backend contract.

## Timezone and receipts

`getShopDateKey`, `formatShopDate` and `formatShopTime` use explicit IANA zones.
Dashboard day/month/week/hour aggregation and sales filters, live sales, CSV
dates, purchase dates and inventory timestamps use the shop timezone. UTC
timestamps remain unchanged. There is no manual offset or `process.env.TZ`
mutation. Calendar keys drive weekly/monthly boundaries. All three supported
zones currently have fixed offsets; no browser/server local timezone is used
for these business calculations.

At `2026-12-19T17:00:00Z`, Bangkok is December 20 at 00:00 while Yangon remains
December 19. Yangon changes day at 17:30Z. Year transitions are tested too.

Receipt layout, numbering, barcode and paper sizes remain intact. Receipt types
preserve optional `region`, `currencyCode`, `currencySymbol`,
`currencyDecimalDigits`, `currencyPosition` and `timezone`. Historical receipt
metadata takes precedence; a code-only receipt resolves through the approved
mapping. Contradictory/unsupported historical metadata is rejected rather than
overwritten. Metadata-free receipts fall back to the authenticated shop under
the existing one-base-currency-per-shop contract. Historical currency changes
without receipt metadata cannot be reconstructed and require backend support.

The existing font stack includes Arial/system fallback. A per-shop printer
option uses currency codes, such as `THB 69.50`, when a printer cannot render ฿.
It affects receipt preview/printing only. 58mm/80mm HTML output is tested; actual
printers and font rendering require device verification.

## Shared POS and settings

Authorized shared grants resolve metadata from their own sealed Spring session
and verified shop profile/settings, independently of an owner dashboard cookie.
`GET /api/shared-pos/currency` returns only `{ currency }` with private/no-store
caching after normal grant authorization. The shared page waits for this before
mounting POS. Existing grant storage, pairing, signatures, reuse, expiry,
revocation, Staff ID/barcode authorization and two-minute idle lock are unchanged.
Older valid grants can recover metadata through the same legacy settings path.

The dashboard settings page adds a read-only Region & Currency section alongside
POS Share, Face Authentication and the existing receipt/theme/shop sections.

## Validation and remaining checks

Run from the repository root:

```powershell
npm ci
npm run lint
npx tsc --noEmit
npm run test:currency
npm run test:face
npm run build
npm run test:auth
npm run test:pos-share
```

`test:auth` requires a completed production build. It runs local Next and mock
backend processes. In the managed Windows sandbox, build/auth child processes
initially failed with `spawn EPERM`; rerunning with permission allowed them.

Observed results are recorded below. Test failures were not disabled or weakened.
Manual camera/barcode scanning, real Staff ID login, full checkout/retry flows,
stock-in mutation, face-auth availability, iPad/Android/mobile layouts and physical
printing were not exercised against production. Use authorized test shops for
all three regions, including simultaneous browsers, refresh, logout/account
switching, stale legacy cookies, existing shared links and midnight boundaries.

Production prerequisites: authoritative metadata on at least one supported
authenticated endpoint; decimal major-unit product/payment values accepted by
Spring; matching backend rounding/idempotency contracts; historical receipt
metadata where needed. Unknown metadata deliberately blocks checkout. Confirm
these capabilities before opening the Bangkok shop.

## Vercel deployment instructions

No deployment was performed. No new environment variables are required.
Retain the existing `SHOP_APP_ORIGIN`, `SPRING_API_BASE_URL` and
`SHOP_SESSION_SECRET`; shared POS also requires its existing private Blob
`BLOB_READ_WRITE_TOKEN`. Keep existing face/weighted-sale/override capability
flags at their currently verified values. Never add a global currency variable.
Do not rotate the session secret as part of this deployment.

1. Commit the reviewed changes to a feature branch in `Sanlinns/binhlaig-shop`.
   Push that branch, not the configured production branch, to create a Preview.
2. In the existing Vercel project's Settings, confirm the repository/root and
   Next.js framework preset; use `npm ci` and build command `npm run build`.
   Keep the existing Node runtime and application settings.
3. Configure Preview variables for a stable preview hostname and staging backend.
   `SHOP_APP_ORIGIN` must exactly match the preview origin; Spring must allow
   that origin. Use preview/staging sessions and a separate private Blob store.
   A random preview URL with the production origin setting will fail origin checks.
4. Complete the regional/device checks above on Preview. Resolve the existing
   failing auth/share test expectations before treating the entire suite as green.
5. After approval, merge to the configured production branch to trigger its
   Production deployment, or build an appropriately configured Production
   deployment and explicitly use Vercel's promotion flow. Do not blindly promote
   a preview built with staging origins/secrets into production.
6. Production values remain `SHOP_APP_ORIGIN=https://minishop.binhlaig.com` and
   `SPRING_API_BASE_URL=https://api.binhlaig.com`, with the existing secret and
   private Blob token. Verify each shop's settings, amounts, shared POS and dates
   after release. Retain the prior deployment for rollback.

See Vercel's [environment documentation](https://vercel.com/docs/deployments/environments)
and [deployment promotion documentation](https://vercel.com/docs/deployments/promoting-a-deployment).

## Recorded check results

- Currency suite: 15 groups passed, including real cart/weighted helpers,
  legacy recovery, shared currency responses and receipt HTML rendering.
- TypeScript: `npx tsc --noEmit` passed.
- Production build: passed with Cache Components and 58 generated pages.
- Face suite: all 306 checks passed.
- Regional auth assertions: passed for login, refresh, navigation, logout and
  account switching. The complete auth suite then fails its existing
  `staff selector fails closed without durable controls` expectation. The same
  expectation also failed before the regional fixture/assertion additions.
- Shared-POS suite: fails `LINK_CHANGED` during its ETag fixture path. Running
  the unchanged HEAD test against unchanged HEAD share/route code reproduces
  the same failure. Pairing/revocation code was not changed to bypass it.
- Repository lint: 49 errors and 22 warnings, including existing JSX-in-try,
  state-in-effect, ref-render and prefer-const findings. Initial lint also
  reported 49 errors. Focused currency/session/date/POS lint passed; no rules
  were disabled to make the repository-wide run green.

## File manifest

The following lists cover files created or modified for this change.

Created (10):

- `lib/currency/config.ts`
- `lib/currency/format.ts`
- `lib/currency/money.ts`
- `lib/currency/server.ts`
- `lib/currency/timezone.ts`
- `components/currency/CurrencyProvider.tsx`
- `components/currency/CurrencyInput.tsx`
- `components/currency/RegionCurrencySettings.tsx`
- `scripts/test-currency.mjs`
- `docs/shop-region-currency.md`

Modified (49):

- `app/api/shared-pos/[action]/route.ts`
- `app/dashboard/layout.tsx`
- `app/dashboard/products/delete-product-dialog.tsx`
- `app/dashboard/products/products-table.tsx`
- `app/dashboard/purchases/new/page.tsx`
- `app/dashboard/settings/page.tsx`
- `app/share/pos/page.tsx`
- `app/shop/products/page.tsx`
- `components/dashboard/ShopDashboard.tsx`
- `components/dashboard/WeeklySalesChart.tsx`
- `components/inventory/InventoryDashboard.tsx`
- `components/inventory/StockInForm.tsx`
- `components/pos/MiniShopPOS.tsx`
- `components/pos/POSReceipt.tsx`
- `components/pos/ProductSaleDialog.tsx`
- `components/products/CreateProductForm.tsx`
- `components/purchases/CreatePurchasePage.tsx`
- `components/purchases/PurchaseDashboard.tsx`
- `components/sales/DeleteReceiptDialog.tsx`
- `components/sales/ReceiptDetails.tsx`
- `components/sales/SalesDashboard.tsx`
- `components/sales/SalesSummaryCards.tsx`
- `components/sales/SalesTable.tsx`
- `components/sales/live/LivePaymentChart.tsx`
- `components/sales/live/LiveRevenueChart.tsx`
- `components/sales/live/LiveSalesDashboard.tsx`
- `components/sales/live/LiveSummaryCards.tsx`
- `components/settings/receipt/ReceiptPreview.tsx`
- `components/settings/receipt/ReceiptSettings.tsx`
- `components/staff/CreateStaffPage.tsx`
- `components/staff/StaffDashboard.tsx`
- `lib/dashboard/server.ts`
- `lib/pos/checkout-handler.ts`
- `lib/pos/server.ts`
- `lib/pos/share.ts`
- `lib/pos/types.ts`
- `lib/purchases/calculations.ts`
- `lib/purchases/server.ts`
- `lib/receipt-settings/types.ts`
- `lib/sales/live.ts`
- `lib/sales/types.ts`
- `lib/sales/utils.ts`
- `lib/session.ts`
- `lib/shop-session.ts`
- `lib/spring-access.ts`
- `lib/spring-sign-in.ts`
- `package.json`
- `scripts/test-auth.mjs`
- `scripts/test-pos-share.mjs`
