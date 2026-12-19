import type { ShopCurrency } from "./config";
export function getShopDateKey(value: string | Date, config: Pick<ShopCurrency, "timezone">): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: config.timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const get = (type: string) => parts.find(p => p.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}
export function formatShopDate(value: string | Date, config: Pick<ShopCurrency, "timezone">): string {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("en-GB", { timeZone: config.timezone, dateStyle: "medium", timeStyle: "short" }).format(date) : "—";
}
export function formatShopTime(value: string | Date, config: Pick<ShopCurrency, "timezone">): string {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("en-GB", { timeZone: config.timezone, timeStyle: "medium" }).format(date) : "—";
}
