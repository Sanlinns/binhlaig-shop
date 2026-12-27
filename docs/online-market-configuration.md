# Online Market configuration

## Confirmed local 503 cause

The frontend resolves `SPRING_API_BASE_URL` to `http://localhost:8080` and sends the existing POS session bearer token to `GET /api/market/merchant/store`. The running Java process had neither `MARKET_ENABLED` nor `MARKET_BRIDGE_SECRET`. Its working directory was the backend repository; no command-line Market override was found. Spring imported `.env.office` (which includes the `office-local` profile) but did not import `.env`. Consequently MarketSettings used its disabled default even though `.env` and a separate PowerShell session had valid Market settings. The rebuilt backend retains the `office-local` profile and reports all three Market diagnostics true.

Spring now optionally imports an isolated `.env.market` file as Java properties. It never imports the general `.env`, so this fix cannot replace working POS credentials. System environment values take precedence over same-name imported properties. Explicit `market.enabled` and `market.bridge-secret` properties retain their existing precedence over the uppercase fallbacks; remove stale profile/command-line overrides when diagnosing a deployment.

`MarketSettings` continues to require an enabled flag and a standard Base64 key decoding to exactly 32 bytes, distinct from the configured POS and Office keys. Missing, malformed, reused or disabled configuration remains unavailable. Startup logs report only the three Market booleans.

## Windows / Maven

Run from the backend repository, keeping your existing POS database/JWT startup environment:

```powershell
Set-Location 'C:\Users\Owner\Desktop\pos_project\backend_spring_boot\spring_pos_api'
.\mvnw.cmd spring-boot:run
```

The ignored `.env.market` has already been provisioned locally. For a fresh checkout, copy `.env.market.example` to `.env.market` and set `MARKET_ENABLED=true` and `MARKET_BRIDGE_SECRET` to a dedicated stable Base64 key. Use Java properties syntax without surrounding quotes. Never copy populated files into Git, frontend variables or container images.

For first-time local key provisioning only (do not regenerate at every startup):

```powershell
$bytes = New-Object byte[] 32
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$rng.Dispose()
$marketKey = [Convert]::ToBase64String($bytes)
[IO.File]::WriteAllText((Join-Path $PWD '.env.market'), "MARKET_ENABLED=true`nMARKET_BRIDGE_SECRET=$marketKey`n", [Text.UTF8Encoding]::new($false))
Remove-Variable marketKey, bytes
```

Keep the key stable and supply the same dedicated key to authorized Market bridge signers. The old local key matched the formerly tracked example; it was replaced in both ignored backend `.env.market` and `.env`. POS and Office credentials were preserved. Update any local Market bridge signer still using the old example. Existing deployed copies require separate rotation through their secret manager; production was not changed.

Environment-variable alternative: configure `MARKET_ENABLED=true` and `MARKET_BRIDGE_SECRET` through your process launcher/secret manager. They must reach the Java process, not just another shell. Avoid command-line secrets and do not put them in `JAVA_TOOL_OPTIONS`. Changing another shell does not update an already running JVM. Restart after changing configuration.

## IntelliJ IDEA

Use the existing Spring Boot run configuration and existing POS environment. Set its working directory to `C:\Users\Owner\Desktop\pos_project\backend_spring_boot\spring_pos_api`. Build before launch. `.env.market` is loaded automatically without an EnvFile plugin. Alternatively set the two Market variables in the run configuration's environment, keeping that configuration private. Remove stale `-Dmarket.*`, `--market.*` or profile overrides. Restart and confirm all three Market booleans are true.

## Frontend

```powershell
Set-Location 'C:\Users\Owner\Desktop\binhlaig-project-folder\binhlaig-shop'
$env:SPRING_API_BASE_URL = 'http://localhost:8080'
npm run dev
```

The existing ignored `.env.local` already points to that URL. Shell variables override `.env.local`; restart Next.js when changing them. Do not start a second development server if port 3000 is already in use. Market merchant calls use the POS access token, never the Market bridge secret.

HTTP 200 parses and renders the store. Only the specific 404 `Online store not registered` renders registration without a console error. Other 404s remain errors. Expired sessions redirect to sign-in, including Server Actions. HTTP 403 displays permission denied; HTTP 503 displays the configuration or backend connectivity error. No successful responses are fabricated.

## Docker Compose / production

The existing Compose API service already forwards both Market variables. Supply its interpolation file explicitly; `env_file` alone does not control `${...}` interpolation and `environment` entries override `env_file` values:

```powershell
Set-Location 'C:\Users\Owner\Desktop\pos_project\backend_spring_boot\spring_pos_api'
docker compose --env-file .env -f docker/docker-compose.yml up -d --build api
```

This is a deployment command, not something executed as part of this fix. Review the intended Compose project/database volume before using it. Do not use `down -v`, schema resets or database recreation. In production inject the two Market variables with your deployment secret manager into the actual API container/process; keep Market disabled until provisioning is complete. Match the frontend's server-side backend URL to that instance, use HTTPS for remote traffic, rebuild/restart the backend and restart the frontend if its URL changed. Supply the same dedicated key to Market bridge signers. Production deployment requires approval.

## Validation

Read-only queries confirmed Flyway V81 `market multivendor` succeeded and `market_shops`, `market_customers`, `market_publications`, and `market_audit_events` exist. No existing business data was changed.

The user refreshed Online Market in the existing signed-in browser and confirmed the registration form appeared after the backend restart. That follows the specific backend 404 path; no token was exported or displayed. Backend startup independently confirmed all three Market booleans true.

Commands for verification:

```powershell
# Frontend directory
npx tsc --noEmit
npx eslint lib/market-merchant/server.ts app/dashboard/online-market/action.ts app/dashboard/online-market/page.tsx scripts/test-market.mjs
node scripts/test-market.mjs
npm run test:currency
npm run build

# Backend directory
.\mvnw.cmd '-Dtest=MarketSettingsConfigurationTest,MarketTokenVerifierTest,MarketSecurityTest' test
.\mvnw.cmd test
```

Backend focused tests: 15 passed. Full backend suite: 1032 tests, zero failures/errors, 419 skipped because their optional integration prerequisites were not configured. No integration tests were pointed at the business database. Frontend TypeScript, production build, targeted lint, Market contract checks and 15 currency tests passed. `npm run test:auth` passed its regional-authentication group but failed the existing staff-selector assertion `staff selector fails closed without durable controls`; that unrelated failure remains unresolved.
