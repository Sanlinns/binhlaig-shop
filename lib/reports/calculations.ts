import type { SalesReceipt } from "@/lib/sales/types";
import type { ShopCurrency } from "@/lib/currency/config";
import { getShopDateKey } from "@/lib/currency/timezone";

function minor(value: number) {
  if (value == null || !Number.isFinite(Number(value))) throw Error("Invalid receipt amount");
  return Math.round(value * 100);
}

export function summarize(receipts: SalesReceipt[], currency: ShopCurrency, today: string, range: number) {
  const dates = Array.from({ length: range }, (_, index) => {
    const date = new Date(today + "T00:00:00Z");
    date.setUTCDate(date.getUTCDate() - range + index + 1);
    return date.toISOString().slice(0, 10);
  });
  const days = dates.map(date => ({
    date, total: 0, count: 0, hours: Array<number>(24).fill(0),
  }));
  const hour = new Intl.DateTimeFormat("en-GB", {
    timeZone: currency.timezone, hour: "2-digit", hourCycle: "h23",
  });
  const staff = new Map<string, {name: string; total: number; count: number}>();
  const products = new Map<string, {name: string; total: number}>();
  let total = 0, cash = 0, mobile = 0, count = 0, skipped = 0;
  let latest = "";
  let hasItems = true;
  for (const r of receipts) {
    if (r.status !== "COMPLETED") continue;
    // Older Spring LocalDateTime rows have no offset. Keep their wall clock.
    const raw = r.createdAt;
    if (!raw || !Number.isFinite(Date.parse(raw))) { skipped++; continue; }
    const local = /^(\d{4}-\d{2}-\d{2})T(\d{2}):\d{2}(?::\d{2}(?:\.\d+)?)?$/.exec(raw);
    const key = local ? local[1] : getShopDateKey(raw, currency);
    if (key > latest && (!r.currencyCode || r.currencyCode === currency.currencyCode)) latest = key;
    if (!key) { skipped++; continue; }
    const day = days[dates.indexOf(key)];
    if (!day) continue;
    if (r.currencyCode && r.currencyCode !== currency.currencyCode) { skipped++; continue; }
    const amount = minor(r.grandTotal);
    day.hours[local ? Number(local[2]) : Number(hour.format(new Date(raw)))] += amount;
    day.total += amount;
    day.count++;
    total += amount;
    count++;
    if (r.paymentMethod === "CASH") cash += amount;
    if (r.paymentMethod === "MOBILE_PAY") mobile += amount;

    const id = String(r.staffId ?? r.createdByStaffId ?? ("user-" + r.createdByUserId));
    const person = staff.get(id) ?? {
      name: r.staffName || r.createdByName || "အမည်မရှိ", total: 0, count: 0,
     };
    person.total += amount;
    person.count++;
    staff.set(id, person);
    if (!Array.isArray(r.items) || !r.items.length) { hasItems = false; continue; }
    for (const item of r.items) {
      if (item.lineTotal == null || !Number.isFinite(Number(item.lineTotal))) {
        hasItems = false;
        continue;
      }
      const unit = item.saleUnit || "";
      const productKey = JSON.stringify([item.productId ?? item.productName, unit]);
      const product = products.get(productKey) ?? {
        name: [item.productName, unit].filter(Boolean).join(" · "), total: 0,
      };
      product.total += minor(item.lineTotal);
      products.set(productKey, product);
    }
  }
  return {
    latest, days, total, cash, mobile, other: total - cash - mobile, count, skipped,
    staff: Array.from(staff.values()).sort((a,b) => b.total - a.total),
    products: hasItems ? Array.from(products.values()).sort((a,b) => b.total - a.total) : null,
  };
}


  