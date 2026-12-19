import type { ShopCurrency } from "./config";
export function formatMoneyNumber(value: number | null | undefined, config: ShopCurrency): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  // Existing weighted sales and historical records may contain cents even
  // for a region that now accepts whole-unit prices. Do not hide that value.
  const maximumFractionDigits = config.currencyDecimalDigits === 0 && !Number.isInteger(value) ? 2 : config.currencyDecimalDigits;
  return new Intl.NumberFormat("en-US", { minimumFractionDigits: config.currencyDecimalDigits, maximumFractionDigits }).format(value);
}
export function formatMoney(value: number | null | undefined, config: ShopCurrency, textSymbol = false): string {
  const number = formatMoneyNumber(value, config);
  if (number === "—") return number;
  const symbol = textSymbol ? config.currencyCode : config.currencySymbol;
  return config.currencyPosition === "AFTER" ? `${number} ${symbol}` : `${number.startsWith("-") ? "-" : ""}${symbol}${textSymbol ? " " : ""}${number.replace(/^-/, "")}`;
}
export const getQuickCashAmounts = (config: ShopCurrency) => config.quickCashAmounts;
