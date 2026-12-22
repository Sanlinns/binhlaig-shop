"use client";

import { Package, Tag, Barcode } from "lucide-react";
import { useMoneyFormatter } from "@/components/currency/CurrencyProvider";
import { formatQuantity, type POSProduct } from "@/lib/pos/types";

export default function ProductCheckCard({ product }: { product: POSProduct }) {
  const { formatMoney } = useMoneyFormatter();
  const status = !product.available ? { label: "Unavailable", color: "bg-neutral-500/10 text-neutral-600 dark:text-neutral-300" } :
    product.stock <= 0 ? { label: "Out of stock", color: "bg-red-500/10 text-red-700 dark:text-red-300" } :
    { label: "In stock", color: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" };

  return <article className="min-w-0 space-y-4">
    <div className="flex items-center gap-4">
      <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-2xl bg-neutral-100 sm:size-32 dark:bg-white/5">
        {product.image ?
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={product.image} alt={product.name} className="h-full w-full object-contain p-2" /> :
          <Package className="size-12 text-neutral-400" />}
      </div>
      <div className="min-w-0 space-y-2">
        <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${status.color}`}>{status.label}</span>
        <h2 className="wrap-break-word text-xl font-bold leading-relaxed sm:text-2xl">{product.name}</h2>
        <p className="text-xs text-neutral-500 dark:text-neutral-400">{product.category}</p>
      </div>
    </div>
    <div className="rounded-2xl bg-blue-600 p-5 text-white">
      <p className="flex items-center gap-2 text-sm text-blue-100"><Tag size={16}/> ရောင်းဈေး</p>
      <p className="mt-2 wrap-break-word text-4xl font-bold tabular-nums leading-tight md:text-5xl">{product.price > 0 ? formatMoney(product.price) : "မသတ်မှတ်ရသေးပါ"}</p>
      {product.unit && <p className="mt-2 text-sm text-blue-100">/ {product.unit}</p>}
    </div>
    <div className="grid grid-cols-2 gap-3">
      <div className="rounded-xl bg-neutral-100 p-4 dark:bg-white/5">
        <p className="text-xs text-neutral-500 dark:text-neutral-400">လက်ရှိလက်ကျန်</p>
        <p className="mt-2 wrap-break-word text-2xl font-bold tabular-nums">{formatQuantity(product.stock)} <span className="text-sm font-medium">{product.unit || ""}</span></p>
      </div>
      <div className="rounded-xl bg-neutral-100 p-4 dark:bg-white/5">
        <p className="text-xs text-neutral-500 dark:text-neutral-400">SKU</p>
        <p className="mt-2 break-all font-semibold">{product.sku || "—"}</p>
      </div>
    </div>
    <div className="flex items-center gap-3 rounded-xl border border-neutral-200 p-3 dark:border-white/10">
      <Barcode size={25} className="shrink-0 text-neutral-500"/>
      <div className="min-w-0"><p className="text-xs text-neutral-500">Barcode</p><p className="break-all font-mono text-sm">{product.barcode || "—"}</p></div>
    </div>
  </article>;
}