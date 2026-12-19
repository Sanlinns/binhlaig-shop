/* Local contract tests only. No production API, real credentials or database. */
import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes, randomUUID, createHmac, createCipheriv, createDecipheriv } from "node:crypto";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

const origin = "http://localhost:18321";
const backendPort = 18322;
const secret = randomBytes(32);
const jwtKey = randomBytes(32);
const sessionName = "binhlaig_mini_shop_session";
const deviceName = "binhlaig_mini_shop_device";
const tokens = new Map();
const refreshes = new Map();
const rotations = new Map();
const revoked = new Set();
let unavailable = false;
let omitRefreshContract = false;
let forceLogoutFailure = false;
let lastLogin;
let mutationCount = 0;
let checks = 0;
function check(condition, message) { assert.ok(condition, message); checks++; }
function json(res, status, body) { res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" }); res.end(JSON.stringify(body)); }
function issue(username = "owner", life = 180, sid = randomUUID(), role = "ADMIN") {
  const payload = { exp: Math.floor(Date.now() / 1000) + life, type: "USER", sid, shopId: 10, accountId: 7 };
  const signingInput = Buffer.from('{"alg":"HS256","typ":"JWT"}').toString("base64url") + "." + Buffer.from(JSON.stringify(payload)).toString("base64url");
  const token = signingInput + "." + createHmac("sha256", jwtKey).update(signingInput).digest("base64url");
  const refresh = randomBytes(32).toString("base64url");
  const result = { token, refresh, sid, username, role, shopId: 10, businessType: "MINI_SHOP" };
  tokens.set(token, result);
  refreshes.set(refresh, result);
  return result;
}
function sendIssued(res, result) {
  res.setHeader("Set-Cookie", `pos_refresh=${result.refresh}; Path=/api/auth; Max-Age=3600; HttpOnly; SameSite=Lax`);
  const { refresh, sid, ...body } = result;
  void refresh; void sid;
  json(res, 200, body);
}
const backend = http.createServer(async (req, res) => {
  if (unavailable) return json(res, 503, { message: "Unavailable" });
  if (req.url === "/api/auth/login") {
    let body = "";
    for await (const chunk of req) body += chunk;
    const input = JSON.parse(body);
    lastLogin = { input, headers: req.headers };
    if (input.password !== " exact password ") return json(res, 401, { code: "INVALID_CREDENTIALS" });
    if (input.username === "plan") return json(res, 403, { code: "PLAN_EXPIRED" });
    const result = issue(["short", "thai", "japan"].includes(input.username) ? input.username : "owner", input.username === "short" ? 15 : 180);
    if (input.username === "wrong") result.businessType = "SUPERMARKET";
    if (input.username === "missing") delete result.businessType;
    if (input.username === "expired") {
      const parts = result.token.split(".");
      parts[1] = Buffer.from(JSON.stringify({ exp: 1 })).toString("base64url");
      result.token = parts.join(".");
    }
    return sendIssued(res, result);
  }
  if (req.url === "/api/auth/refresh/idempotent") {
    if (!omitRefreshContract) res.setHeader("X-Refresh-Contract", "database-idempotency-v1");
    check(!req.headers.authorization, "refresh must omit bearer");
    check(/^pos_refresh=[A-Za-z0-9_-]+$/.test(req.headers.cookie || ""), "forward only refresh credential");
    const credential = (req.headers.cookie || "").slice("pos_refresh=".length);
    const previous = refreshes.get(credential);
    if (!previous || revoked.has(previous.sid)) return json(res, 401, {});
    const id = req.headers["x-refresh-request-id"];
    check(/^[a-f0-9]{64}$/.test(id || ""), "server-held retry identifier");
    const key = credential + ":" + id;
    if (!rotations.has(key)) rotations.set(key, issue(previous.username, 180, previous.sid));
    return sendIssued(res, rotations.get(key));
  }
  const auth = tokens.get((req.headers.authorization || "").replace(/^Bearer /, ""));
  if (!auth || revoked.has(auth.sid)) return json(res, 401, {});
  if (req.url === "/api/me/profile") return json(res, 200, { id: 7, shopId: auth.shopId, username: auth.username, role: auth.role, active: true, region: auth.username.startsWith("thai") ? "THAILAND" : auth.username === "japan" ? "JAPAN" : "MYANMAR", businessType: "MINI_SHOP" });
  if (req.url === "/api/auth/logout") {
    if (forceLogoutFailure) return json(res, 503, {});
    revoked.add(auth.sid); res.writeHead(204); return res.end();
  }
  if (req.method !== "GET") { mutationCount++; return json(res, 500, {}); }
  if (req.url.startsWith("/api/products") || req.url.startsWith("/api/pos/receipts/")) return json(res, 200, []);
  return json(res, 404, {});
});

function mergeCookies(jar, response) {
  for (const c of response.headers.getSetCookie()) {
    const pair = c.split(";", 1)[0];
    const at = pair.indexOf("=");
    const name = pair.slice(0, at), value = pair.slice(at + 1);
    if (/Max-Age=0(?:;|$)/i.test(c)) jar.delete(name); else jar.set(name, value);
  }
}
async function request(path, { jar = new Map(), method = "GET", body, originHeader = origin, merge = true } = {}) {
  const headers = { Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") };
  if (method !== "GET") { headers.Origin = originHeader; headers["Content-Type"] = "application/json"; }
  const response = await fetch(origin + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: "manual", signal: AbortSignal.timeout(15000) });
  if (merge) mergeCookies(jar, response);
  return response;
}
function decrypt(value) {
  const bytes = Buffer.from(value, "base64url");
  const decipher = createDecipheriv("aes-256-gcm", secret, bytes.subarray(0, 12));
  decipher.setAAD(Buffer.from(`binhlaig-mini-shop:v1:${origin}`));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString());
}
function encrypt(data) {
  const iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", secret, iv);
  cipher.setAAD(Buffer.from(`binhlaig-mini-shop:v1:${origin}`));
  const bytes = Buffer.concat([cipher.update(JSON.stringify(data)), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), bytes]).toString("base64url");
}
async function login(jar = new Map(), username = "owner", password = " exact password ", extra = {}) {
  return request("/api/auth/login", { jar, method: "POST", body: { shopCode: " shop ", username, password, ...extra } });
}

(async () => {
  backend.listen(backendPort, "127.0.0.1");
  await once(backend, "listening");
  const env = { ...process.env, NODE_ENV: "production", SHOP_APP_ORIGIN: origin, SPRING_API_BASE_URL: `http://127.0.0.1:${backendPort}`, SHOP_SESSION_SECRET: secret.toString("base64"), MONGODB_URL: "", MONGODB_ENABLED: "", BETTER_AUTH_SECRET: "" };
  const app = spawn(process.execPath, [require.resolve("next/dist/bin/next"), "start", "--port", "18321"], { env, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
  let startup = "";
  app.stdout.on("data", chunk => { startup += chunk; });
  app.stderr.on("data", () => {}); // Expected authorization failures; never log credentials.
  try {
    for (let i = 0; i < 100 && !startup.includes("Ready"); i++) {
      if (app.exitCode !== null) throw Error("Test Next.js server exited before readiness");
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    check(startup.includes("Ready"), "production server ready");
    check((await request("/")).status === 200, "home without session");
    check((await request("/sign-in")).status === 200, "sign in without session");
    check((await request("/api/pos/products")).status === 401, "protected API without session");
    const direct = await request("/dashboard/products");
    const html = await direct.text();
    check(direct.status === 307 || html.includes("NEXT_REDIRECT"), "direct protected URL denies anonymous access");
    check((await login(new Map(), "owner", "bad")).status === 401, "invalid password");
    check((await login(new Map(), "wrong")).status === 403, "wrong business type");
    check((await login(new Map(), "missing")).status === 403, "missing business type");
    check((await login(new Map(), "expired")).status === 502, "expired token rejected at login");
    check((await login(new Map(), "plan")).status === 403, "expired subscription");
    const cross = await request("/api/auth/login", { method: "POST", originHeader: "https://evil.invalid", body: {} });
    check(cross.status === 403, "login CSRF denied");
    const jar = new Map();
    const result = await login(jar, " owner ", " exact password ", { businessType: "RESTAURANT", role: "OWNER" });
    check(result.status === 200, "valid Mini Shop login");
    assert.deepEqual(await result.json(), { ok: true, businessType: "MINI_SHOP" }); checks++;
    check(lastLogin.input.shopCode === "SHOP" && lastLogin.input.username === "owner" && lastLogin.input.password === " exact password ", "normalize names; preserve password exactly");
    check(lastLogin.headers.origin === origin && lastLogin.headers["x-device-name"] === "Binhlaig Mini Shop Web", "trusted upstream headers");
    const cookie = result.headers.getSetCookie().find(c => c.startsWith(sessionName + "="));
    check(cookie.includes("HttpOnly") && cookie.includes("Secure") && cookie.includes("SameSite=lax") && !/Domain=/i.test(cookie), "host-only secure HttpOnly cookie");
    check(jar.get(sessionName).length < 3800, "cookie fits browser limit");
    const data = decrypt(jar.get(sessionName));
    check(!jar.get(sessionName).includes(data.token), "token encrypted at rest in cookie");
    const session = await request("/api/auth/session", { jar });
    const publicBody = await session.text();
    check(session.status === 200 && !publicBody.includes(data.token) && !publicBody.includes(data.refreshToken), "public session omits tokens");
    check((await request("/dashboard/products", { jar })).status === 200, "authorized dashboard access");
    check((await request("/shop/products?q=rice&barcode=123", { jar })).status === 200, "shop search page renders");
    for (const route of ["/api/pos/products", "/api/sales", "/api/inventory"]) {
      const res = await request(route, { jar });
      check(res.status === 200 && res.headers.get("cache-control").includes("no-store"), "authorized data loading " + route);
    }
    const device = jar.get(deviceName);
    await login(jar);
    check(jar.get(deviceName) === device && lastLogin.headers["x-device-id"] === device, "stable installation ID");
    const good = new Map(jar);
    const tampered = new Map(jar); const v = tampered.get(sessionName);
    tampered.set(sessionName, (v[0] === "A" ? "B" : "A") + v.slice(1));
    check((await request("/api/auth/session", { jar: tampered })).status === 401, "tampered cookie denied");
    const invalid = new Map(jar); invalid.set(sessionName, "invalid");
    check((await request("/api/auth/session", { jar: invalid })).status === 401, "invalid cookie denied");
    const wrongDevice = new Map(jar); wrongDevice.set(deviceName, randomUUID());
    check((await request("/api/auth/session", { jar: wrongDevice })).status === 401, "device binding");
    for (const changes of [{ expiresAt: 1 }, { businessType: "RESTAURANT" }, { shopId: 11 }, { token: "invalid" }]) {
      const forged = new Map(jar); forged.set(sessionName, encrypt({ ...decrypt(jar.get(sessionName)), ...changes }));
      const res = await request("/api/auth/session", { jar: forged });
      check(res.status >= 400, "expired/mismatched session rejected");
    }
    const short = new Map(); await login(short, "short");
    const before = decrypt(short.get(sessionName));
    const countBefore = rotations.size;
    const concurrent = await Promise.all(Array.from({ length: 5 }, () => request("/api/auth/session", { jar: new Map(short) })));
    check(concurrent.every(r => r.status === 200), "concurrent refresh succeeds");
    check(rotations.size === countBefore + 1, "one backend rotation across concurrent requests");
    mergeCookies(short, concurrent[0]);
    const after = decrypt(short.get(sessionName));
    check(after.token !== before.token && after.refreshToken !== before.refreshToken && after.expiresAt <= before.expiresAt, "rotates credentials without extending session");
    const expiredAccess = new Map(short); expiredAccess.set(sessionName, encrypt({ ...after, accessExpiresAt: Date.now() - 1 }));
    check((await request("/dashboard/products", { jar: expiredAccess })).status === 200, "expired access renews before Server Component render");
    const legacy = new Map(); await login(legacy, "short"); omitRefreshContract = true;
    check((await request("/api/auth/session", { jar: legacy })).status === 503, "missing idempotent refresh contract fails closed"); omitRefreshContract = false;
    const regional = new Map();
    for (const [username, code, zone] of [["thai", "THB", "Asia/Bangkok"], ["japan", "JPY", "Asia/Tokyo"], ["owner", "MMK", "Asia/Yangon"]]) {
      check((await login(regional, username)).status === 200, "regional login " + code);
      const currency = decrypt(regional.get(sessionName)).currency;
      check(currency.currencyCode === code && currency.timezone === zone, "shop-scoped encrypted metadata " + code);
      check((await request("/api/pos/products", { jar: regional })).status === 200, "navigation preserves " + code);
    }
    const thaiSession = new Map();
    await login(thaiSession, "thai");
    const thaiBefore = decrypt(thaiSession.get(sessionName));
    thaiSession.set(sessionName, encrypt({ ...thaiBefore, accessExpiresAt: Date.now() - 1 }));
    check((await request("/api/auth/session", { jar: thaiSession })).status === 200, "Thailand refresh succeeds");
    check(decrypt(thaiSession.get(sessionName)).currency.currencyCode === "THB", "Thailand refresh preserves currency");
    const regionalLogout = await request("/api/auth/logout", { jar: thaiSession, method: "POST" });
    check(regionalLogout.status === 200 && !thaiSession.has(sessionName), "logout removes regional session");
    check(after.currency.currencyCode === before.currency.currencyCode && after.currency.region === before.currency.region, "refresh preserves region and currency");
    console.log("PASS regional authentication, refresh, navigation, logout and account switching");
    const staff = await request("/api/pos/staff/login", { jar, method: "POST", body: { staffId: 123 } });
    check(staff.status === 503 && (await staff.json()).code === "STAFF_AUTH_UNAVAILABLE", "staff selector fails closed without durable controls");
    check((await request("/api/pos/checkout", { jar, method: "POST", body: { requestId: "test-only" } })).status === 503 && mutationCount === 0, "checkout cannot bypass staff lock or mutate backend");
    const active = decrypt(jar.get(sessionName)); revoked.add(active.id);
    check((await request("/api/auth/session", { jar })).status === 401, "backend revocation respected");
    revoked.delete(active.id);
    unavailable = true;
    check((await request("/")).status === 200 && (await request("/sign-in")).status === 200, "public pages survive backend outage");
    check((await login(new Map())).status === 503, "upstream unavailable login error");
    const outage = await request("/api/auth/session", { jar });
    check(outage.status === 503 && !outage.headers.getSetCookie().some(c => /Max-Age=0/.test(c)), "outage keeps valid session");
    unavailable = false;
    const logout = await request("/api/auth/logout", { jar: good, method: "POST" });
    check(logout.status === 200 && (await logout.json()).remoteRevoked === true && !good.has(sessionName), "logout revokes and clears cookies");
    const offline = new Map(); await login(offline); offline.set("binhlaig_pos_staff", "old-staff");
    forceLogoutFailure = true;
    const local = await request("/api/auth/logout", { jar: offline, method: "POST" });
    check((await local.json()).remoteRevoked === false && !offline.has(sessionName) && !offline.has("binhlaig_pos_staff"), "local and staff logout even when backend fails");
    console.log(`PASS: ${checks} authentication checks; local mock backend only; no financial mutations.`);
  } finally {
    app.kill();
    backend.closeAllConnections();
    backend.close();
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; backend.close(); });
