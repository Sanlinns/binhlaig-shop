import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

let status = 200, body, request, errors = 0;
const token = "test-only-existing-pos-session";
function moduleFrom(path, imports) {
  const loaded = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, {
    module: loaded, exports: loaded.exports,
    require: name => { assert.ok(name in imports, `Unexpected import ${name}`); return imports[name]; },
    process: { env: { NODE_ENV: "development", SPRING_API_BASE_URL: "http://localhost:8080" } },
    URL, URLSearchParams, Headers, FormData, AbortSignal,
    console: { error() { errors++; }, info() {}, log() {} },
    fetch: async (url, options) => {
      request = { url, options };
      return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
    },
  }, { filename: path });
  return loaded.exports;
}
class AuthError extends Error {}
const pos = moduleFrom("lib/pos/server.ts", {
  "server-only": {}, "@/lib/session": { getSession: async () => ({ token, user: {} }) },
  "@/lib/auth": { AuthError }, "./sale-weight": {},
});
const types = moduleFrom("lib/market-merchant/type.ts", {});
const market = moduleFrom("lib/market-merchant/server.ts", {
  "server-only": {}, "@/lib/pos/server": pos, "./type": types,
});
body = { id: "1", shopId: "10", currency: "MMK", slug: "test-store", name: "Test Store",
  description: null, logoUrl: null, coverImageUrl: null, status: "ACTIVE", published: false,
  deliveryEnabled: true, pickupEnabled: true };
assert.equal((await market.loadStore(token)).name, "Test Store");
assert.equal(request.url.href, "http://localhost:8080/api/market/merchant/store");
assert.equal(request.options.headers.get("Authorization"), `Bearer ${token}`);
assert.equal(request.options.cache, "no-store");
status = 404; body = { message: "Online store not registered" };
assert.equal(await market.loadStore(token), null);
assert.equal(errors, 0, "Expected unregistered store must not generate console errors");
body = { message: "Unknown endpoint" };
await assert.rejects(market.loadStore(token), e => e.status === 404);
for (const code of [401, 403, 503]) {
  status = code; body = { code: code === 503 ? "MARKET_UNAVAILABLE" : "DENIED", message: "Backend error" };
  await assert.rejects(market.loadStore(token), e => e.status === code);
}
assert.match(market.marketError(new pos.POSApiError("Market unavailable", 503, "MARKET_UNAVAILABLE"), true), /configuration/);
const redirected = new Error("redirect-test-only");
const actions = moduleFrom("app/dashboard/online-market/action.ts", {
  "next/cache": { revalidatePath() {} },
  "next/navigation": { redirect(path) { assert.equal(path, "/sign-in?expired=1"); throw redirected; } },
  "@/lib/pos/server": pos, "@/lib/market-merchant/server": market, "@/lib/market-merchant/type": types,
});
status = 401; body = { message: "Expired session" };
await assert.rejects(actions.publishMarketStore(true), e => e === redirected);
console.log("PASS Market 200, expected/unexpected 404, 401, 403, 503, POS token forwarding and expired action redirect");
