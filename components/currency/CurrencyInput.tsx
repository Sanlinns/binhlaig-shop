"use client";
import type { InputHTMLAttributes } from "react";
import { useShopCurrency } from "./CurrencyProvider";
import { isMoneyEditingValue, parseMoneyInput } from "@/lib/currency/money";
export function CurrencyInput({ value, onValueChange, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & { value: string; onValueChange: (value: string) => void }) {
  const config = useShopCurrency();
  return <input {...props} type="text" inputMode={config.currencyDecimalDigits ? "decimal" : "numeric"} value={value} onChange={event => { if (isMoneyEditingValue(event.target.value, config)) { event.target.setCustomValidity(""); onValueChange(event.target.value); } }} onBlur={event => { event.target.setCustomValidity(value && parseMoneyInput(value, config) === null ? "ငွေပမာဏ မှန်ကန်စွာ ထည့်ပါ။" : ""); props.onBlur?.(event); }} />;
}
