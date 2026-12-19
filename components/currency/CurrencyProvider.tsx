"use client";
import { createContext, useContext, type ReactNode } from "react";
import type { ShopCurrency } from "@/lib/currency/config";
import { formatMoney, formatMoneyNumber } from "@/lib/currency/format";
const CurrencyContext = createContext<ShopCurrency | null>(null);
export function CurrencyProvider({ config, children }: { config: ShopCurrency; children: ReactNode }) {
  return <CurrencyContext.Provider value={config}>{children}</CurrencyContext.Provider>;
}
export function useShopCurrency() {
  const config = useContext(CurrencyContext);
  if (!config) throw new Error("Shop currency provider is required");
  return config;
}
export function useMoneyFormatter() {
  const config = useShopCurrency();
  return { config, formatMoney: (value: number | null | undefined) => formatMoney(value, config), formatMoneyNumber: (value: number | null | undefined) => formatMoneyNumber(value, config) };
}
