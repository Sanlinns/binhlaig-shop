"use client";
import { useMoneyFormatter } from "./CurrencyProvider";
export default function RegionCurrencySettings() {
  const { config, formatMoney } = useMoneyFormatter();
  return <section className="rounded-2xl border border-neutral-200 p-5 dark:border-white/10"><h2 className="font-semibold">Region & Currency</h2><dl className="mt-3 grid grid-cols-2 gap-3 text-sm">{Object.entries({ "နိုင်ငံ": config.region, "ငွေကြေး": config.currencyCode, "သင်္ကေတ": config.currencySymbol, "ဒဿမနေရာ": config.currencyDecimalDigits, "အချိန်ဇုန်": config.timezone, "နမူနာဈေးနှုန်း": formatMoney(config.currencyDecimalDigits ? 1250.50 : 1250) }).map(([label, value]) => <div key={label}><dt className="text-neutral-500">{label}</dt><dd className="break-words tabular-nums">{value}</dd></div>)}</dl></section>;
}
