import type { ShopCurrency } from "./config";
import { moneyToMinor } from "@/lib/pos/types";
// The existing POS scale remains 100, independently of display decimals.
export function parseMoneyInput(value: string, config: ShopCurrency): number | null {
  const pattern = config.currencyDecimalDigits === 2 ? /^\d+(?:\.\d{1,2})?$/ : /^\d+$/;
  if (!pattern.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(minor) ? minor / 100 : null;
}
export function isMoneyEditingValue(value: string, config: ShopCurrency): boolean {
  return (config.currencyDecimalDigits === 2 ? /^\d*(?:\.\d{0,2})?$/ : /^\d*$/).test(value);
}

// Exact payment must also cover existing fractional weighted totals in
// zero-decimal regions, without opening fractional new-price entry.
export function parseCashInput(value: string, config: ShopCurrency, total: number): number | null {
  const parsed = parseMoneyInput(value, config);
  if (parsed !== null) return parsed;
  if (config.currencyDecimalDigits !== 0 || !/^\d+\.\d{1,2}$/.test(value)) return null;
  const amount = parseMoneyInput(value, { ...config, currencyDecimalDigits: 2 });
  return amount !== null && Number.isSafeInteger(moneyToMinor(total)) && moneyToMinor(amount) === moneyToMinor(total) ? amount : null;
}
