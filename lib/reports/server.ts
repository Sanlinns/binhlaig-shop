import "server-only";
import { getPOSSession, loadPOSProducts } from "@/lib/pos/server";
import { loadSales } from "@/lib/sales/server";
import { getShopDateKey } from "@/lib/currency/timezone";
import { summarize } from "./calculations";

export async function loadShopReport(range: number, end = "") {
  const { token, currency } = await getPOSSession();
  const { scope, receipts } = await loadSales();
  const today = getShopDateKey(new Date(), currency);
  const report = summarize(receipts, currency, end || today, range);
  const inventory = scope === "SHOP"
    ? await loadPOSProducts(token, "all")
        .then(rows => rows.map(({ id, name, unit, stock }) => ({ id, name, unit, stock })))
        .catch(() => null)
    : null;
  return { ...report, inventory, currency, scope, today, received: receipts.length, checkedAt: new Date().toISOString() };
}

export type ShopReport = Awaited<ReturnType<typeof loadShopReport>>;
