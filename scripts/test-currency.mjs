import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import ts from "typescript";
import * as React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";

const cache = new Map();
const mocks = {};
function load(file) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file);
  const exports = {};
  cache.set(file, exports);
  const output = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(output, { exports, Intl, Date, BigInt, Number, Object, Math, Response, Request, require: name => {
    if (name in mocks) return mocks[name];
    const target = name.startsWith("@/") ? path.resolve(name.slice(2)) : path.resolve(path.dirname(file), name);
    return load(target + ".ts");
  } }, { filename: file });
  return exports;
}
const { SHOP_CURRENCIES: configs, resolveShopCurrency } = load("lib/currency/config.ts");
const { formatMoney } = load("lib/currency/format.ts");
const { parseMoneyInput, isMoneyEditingValue, parseCashInput } = load("lib/currency/money.ts");
const { getShopDateKey, formatShopTime } = load("lib/currency/timezone.ts");
const { moneyToMinor, moneyFromMinor, getCartTotal } = load("lib/pos/types.ts");
let checks = 0;
function test(name, fn) { fn(); checks++; console.log("PASS " + name); }
for (const [region, code] of [["MYANMAR", "MMK"], ["THAILAND", "THB"], ["JAPAN", "JPY"]]) {
  test(region + " mapping", () => assert.equal(resolveShopCurrency({ region }).currencyCode, code));
}
test("unknown and contradictory metadata fail closed", () => {
  for (const input of [{}, { region: "UNKNOWN" }, { region: "THAILAND", currencyCode: "MMK" }, { region: "THAILAND", timezone: "Asia/Tokyo" }]) assert.throws(() => resolveShopCurrency(input));
  assert.throws(() => resolveShopCurrency({ region: "THAILAND" }, configs.MYANMAR));
});
test("money formatting and invalid values", () => {
  assert.equal(formatMoney(1250.5, configs.THAILAND), "฿1,250.50");
  assert.equal(formatMoney(-12.5, configs.THAILAND), "-฿12.50");
  assert.equal(formatMoney(1250, configs.MYANMAR), "1,250 ကျပ်");
  assert.equal(formatMoney(1250, configs.JAPAN), "¥1,250");
  assert.equal(formatMoney(null, configs.THAILAND), "—");
  assert.equal(formatMoney(NaN, configs.THAILAND), "—");
  assert.equal(formatMoney(12.5, configs.THAILAND, true), "THB 12.50");
});
test("strict monetary parsing and responsive decimal editing", () => {
  for (const value of ["0.25", "0.50", "1.00", "7.50", "12.25", "12.50", "15.75", "99.99", "1250.75"]) assert.equal(parseMoneyInput(value, configs.THAILAND), Number(value));
  for (const value of ["", "12.", "1.001", "1e2", "-1", "1,000", " 12", "NaN", "Infinity", "9007199254740992"]) assert.equal(parseMoneyInput(value, configs.THAILAND), null);
  assert.equal(isMoneyEditingValue("12.", configs.THAILAND), true);
  assert.equal(isMoneyEditingValue("12..", configs.THAILAND), false);
  assert.equal(isMoneyEditingValue("12.555", configs.THAILAND), false);
  assert.equal(parseMoneyInput("12.50", configs.JAPAN), null);
  assert.equal(parseCashInput("12.50", configs.MYANMAR, 12.5), 12.5);
  assert.equal(parseCashInput("12.50", configs.MYANMAR, 13), null);
  assert.equal(formatMoney(12.5, configs.MYANMAR), "12.5 ကျပ်");
});
test("existing internal scale and six checkout calculations", () => {
  const cases = [[[12.5,2],100,25,75], [[15.75,3],50,47.25,2.75], [[99.5,1],100,99.5,0.5]];
  for (const [[price, quantity], cash, expected, change] of cases) {
    const total = moneyToMinor(price) * quantity;
    assert.equal(moneyFromMinor(total), expected);
    assert.equal(moneyFromMinor(moneyToMinor(cash) - total), change);
  }
  const total = moneyToMinor(12.5)*2 + moneyToMinor(25.75) + moneyToMinor(7)*3;
  assert.equal(moneyFromMinor(total),71.75);
  assert.equal(moneyFromMinor(moneyToMinor(100)-total),28.25);
  assert.equal(moneyFromMinor(moneyToMinor(0.1)+moneyToMinor(0.2)),0.3);
  assert.ok(moneyToMinor(125) < moneyToMinor(125.5));
  assert.equal(moneyToMinor(12.5),1250);
  assert.equal(getCartTotal([]),0);
});
test("Bangkok midnight and Yangon isolation", () => {
  assert.equal(getShopDateKey("2026-12-19T16:59:59Z", configs.THAILAND), "2026-12-19");
  assert.equal(getShopDateKey("2026-12-19T17:00:00Z", configs.THAILAND), "2026-12-20");
  assert.equal(getShopDateKey("2026-12-19T17:00:00Z", configs.MYANMAR), "2026-12-19");
  assert.equal(formatShopTime("2026-12-19T17:00:00Z", configs.THAILAND), "00:00:00");
  assert.equal(getShopDateKey("2026-12-31T17:00:00Z", configs.THAILAND), "2027-01-01");
  assert.equal(getShopDateKey("2026-12-19T17:30:00Z", configs.MYANMAR), "2026-12-20");
});
test("shop configurations stay isolated", () => {
  const thai = resolveShopCurrency({ region: "THAILAND" });
  thai.quickCashAmounts.push(42);
  assert.equal(configs.THAILAND.quickCashAmounts.includes(42),false);
  assert.equal(resolveShopCurrency({ region: "JAPAN" }).currencyCode,"JPY");
});
test("cart totals and weighted stock prices retain independent scales", () => {
  const product = price => ({ id: 1, name: "Test", sku: "S", barcode: "123", category: "OTHER", unit: "piece", price, stock: 100, available: true, image: null });
  assert.equal(getCartTotal([{ product: product(12.5), qty: 2 }, { product: product(25.75), qty: 1 }, { product: product(7), qty: 3 }]), 71.75);
  assert.equal(getCartTotal([{ product: product(0.1), qty: 1 }, { product: product(0.2), qty: 1 }]), 0.3);
  const weight = load("lib/pos/sale-weight.ts");
  assert.equal(weight.calculateStockPrice(100, 0.25), 25);
  assert.equal(weight.toQuantityMinor(0.125), 125);
});
test("historical receipt currency remains independent of active shop", () => {
  const { resolveReceiptCurrency } = load("lib/currency/config.ts");
  assert.equal(resolveReceiptCurrency({ currencyCode: "JPY" }, configs.THAILAND).region, "JAPAN");
  assert.equal(resolveReceiptCurrency(null, configs.THAILAND).currencyCode, "THB");
  assert.throws(() => resolveReceiptCurrency({ currencyCode: "USD" }, configs.THAILAND));
});
class AuthError extends Error { constructor(message, status, code) { super(message); this.status = status; this.code = code; } }
let settings = { shopId: 10, region: "THAILAND" };
mocks["server-only"] = {};
mocks["@/lib/auth"] = { AuthError, authRequest: async (_path, options) => {
  assert.equal(options.headers.Authorization, "Bearer private-token");
  return Response.json(settings);
} };
const { resolveAuthenticatedCurrency } = load("lib/currency/server.ts");
assert.equal((await resolveAuthenticatedCurrency("private-token", 10)).currencyCode, "THB");
settings = { shopId: 11, region: "THAILAND" };
await assert.rejects(resolveAuthenticatedCurrency("private-token", 10), error => error.code === "SHOP_CURRENCY_CONFIGURATION");
settings = { shopId: 10 };
await assert.rejects(resolveAuthenticatedCurrency("private-token", 10), error => error.code === "SHOP_CURRENCY_CONFIGURATION");
console.log("PASS authoritative legacy settings recovery and wrong-shop/missing-region rejection"); checks++;

const { calculateSalesSummary, filterSales } = load("lib/sales/utils.ts");
const { calculateLiveSales } = load("lib/sales/live.ts");
test("reports and live hours use Bangkok calendar boundaries", () => {
  const receipts = [0.1, 0.2].map((grandTotal, id) => ({ id, grandTotal, status: "COMPLETED", paymentMethod: "CASH", createdAt: "2026-12-19T17:00:00Z", items: [] }));
  assert.equal(calculateSalesSummary(receipts).revenue, 0.3);
  const live = calculateLiveSales(receipts, new Date("2026-12-19T17:00:00Z"), "Asia/Bangkok");
  assert.equal(live.today, "2026-12-20");
  assert.equal(live.hourly[0].transactions, 2);
  const filter = { query: "", period: "CUSTOM", payment: "ALL", from: "2026-12-20", to: "2026-12-20" };
  assert.equal(filterSales(receipts, filter, "Asia/Bangkok").length, 2);
  assert.equal(filterSales(receipts, filter, "Asia/Yangon").length, 0);
});
let sharedCurrency = configs.THAILAND;
class POSApiError extends AuthError {}
mocks["node:crypto"] = {};
mocks["next/headers"] = { cookies: async () => ({ get: () => ({ value: "paired-browser" }) }) };
mocks["next/server"] = { connection: async () => {} };
mocks["@/lib/shop-session"] = { cookieOptions: () => ({}) };
mocks["@/lib/pos/share"] = { visitorCookie: "pair", authorize: async value => {
  assert.equal(value, "paired-browser");
  return { currency: sharedCurrency, token: "never-public", staff: { id: 2 }, binding: "private", expires: 123 };
} };
mocks["@/lib/pos/checkout-handler"] = {};
mocks["@/lib/pos/server"] = { POSApiError };
mocks["@/lib/pos/staff-types"] = { POS_IDLE_TIMEOUT_MS: 120000 };
const sharedRoute = load("app/api/shared-pos/[action]/route.ts");
for (const config of Object.values(configs)) {
  sharedCurrency = config;
  const response = await sharedRoute.GET(new Request("https://example.test/api/shared-pos/currency"), { params: Promise.resolve({ action: "currency" }) });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.currency.currencyCode, config.currencyCode);
  assert.deepEqual(Object.keys(body), ["currency"]);
  assert.ok(!JSON.stringify(body).includes("never-public"));
}
console.log("PASS authorized shared POS currency for all regions without owner session or token exposure"); checks++;
mocks["react"] = React;
mocks["react/jsx-runtime"] = jsxRuntime;
mocks["jsbarcode"] = { default: () => {} };
mocks["@/components/currency/CurrencyProvider"] = { useShopCurrency: () => configs.THAILAND };
const POSReceipt = load("components/pos/POSReceipt.tsx").default;
test("58mm and 80mm receipt rendering, history and printer text fallback", () => {
  const props = { settings: { shopName: "TEST", ads: [] }, options: { paperSize: "58mm", fontSize: 12, showDate: true }, receipt: { receiptNo: "R1", grandTotal: 69.5, createdAt: "2026-12-19T17:00:00Z" }, cashierName: "Staff", paymentMethod: "CASH", cashGiven: 100, changeAmount: 30.5, items: [] };
  const html = renderToStaticMarkup(React.createElement(POSReceipt, props));
  assert.ok(html.includes("฿69.50") && html.includes("฿30.50"));
  assert.ok(html.includes("20 Dec 2026, 00:00"));
  assert.ok(!html.includes("ကျပ်"));
  props.options = { ...props.options, paperSize: "80mm", currencyTextFallback: true };
  assert.ok(renderToStaticMarkup(React.createElement(POSReceipt, props)).includes("THB 69.50"));
  props.receipt = { ...props.receipt, currencyCode: "JPY", grandTotal: 1250 };
  assert.ok(renderToStaticMarkup(React.createElement(POSReceipt, props)).includes("JPY 1,250"));
});
console.log(`${checks} currency tests passed`);
