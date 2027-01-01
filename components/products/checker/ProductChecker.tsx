"use client";

import BinhlaigLogo from "@/components/branding/BinhlaigLogo";
import { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import { ArrowLeft, Camera, Search, ScanLine, RefreshCw, History, PackageSearch, AlertCircle, Loader2 } from "lucide-react";
import ProductBarcodeScanner from "@/components/pos/ProductBarcodeScanner";
import { useMoneyFormatter } from "@/components/currency/CurrencyProvider";
import type { POSProduct } from "@/lib/pos/types";
import ProductCheckCard from "./ProductCheckCard";
import { exactMatches, searchProducts } from "./lookup";

const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors touch-manipulation disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-blue-500";
const panel = "min-w-0 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-white/10 dark:bg-neutral-900";

export default function ProductChecker() {
  const [products, setProducts] = useState<POSProduct[]>([]);
  const [checkedAt, setCheckedAt] = useState("");
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState("");
  const [expired, setExpired] = useState(false);
  const [camera, setCamera] = useState(false);
  const [scannerKey, setScannerKey] = useState(0);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [recent, setRecent] = useState<number[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const { formatMoney } = useMoneyFormatter();
  const pending = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    const timeout = window.setTimeout(() => controller.abort("timeout"), 25000);
    try {
      const response = await fetch("/api/products/check", { cache: "no-store", signal: controller.signal });
      if (controller.signal.aborted) return;
      if (response.status === 401 || response.redirected) {
        setExpired(true);
        setCamera(false);
        throw new Error("အကောင့် ပြန်ဝင်ပေးပါ။");
      }
      if (!response.ok) throw new Error("ကုန်ပစ္စည်းစာရင်း ရယူ၍ မရပါ။");
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (!Array.isArray(data.products) || typeof data.checkedAt !== "string") throw new Error("Product API response မှားနေပါသည်။");
      setProducts(data.products);
      setCheckedAt(data.checkedAt);
      setProblem("");
    } catch (error) {
      if (controller.signal.aborted && controller.signal.reason !== "timeout") return;
      setProducts([]);
      setCheckedAt("");
      setCamera(false);
      setProblem(error instanceof Error && !controller.signal.aborted ? error.message : "Connection timeout ဖြစ်နေပါသည်။");
    } finally {
      window.clearTimeout(timeout);
      if (pending.current === controller) {
        pending.current = null;
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (expired) return;
    // Start on the next task so Strict Mode cleanup cancels the first mount.
    const start = window.setTimeout(() => void refresh(), 0);
    const timer = window.setInterval(() => { if (!document.hidden && !expired) void refresh(); }, 30000);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(timer);
      pending.current?.abort();
      pending.current = null;
    };
  }, [refresh, expired]);

  const selected = products.find(p => p.id === selectedId);
  const exact = exactMatches(products, query);
  const matches = exact.length ? exact : searchProducts(products, query);
  const ready = Boolean(checkedAt) && !problem && !expired;

  function select(product: POSProduct) {
    setSelectedId(product.id);
    setNotice("");
    setQuery("");
    setRecent(old => [product.id, ...old.filter(id => id !== product.id)].slice(0, 8));
  }

  function scan(raw: string) {
    if (!ready) return "Product data အသင့်မဖြစ်သေးပါ။ Refresh လုပ်ပါ။";
    const found = exactMatches(products, raw, true);
    if (found.length !== 1) {
      const message = found.length ? "Barcode တူညီသော ပစ္စည်းများရှိပါသည်။" : `Barcode ${raw} မတွေ့ပါ။`;
      setSelectedId(null);
      setNotice(message);
      return message;
    }
    select(found[0]);
    return null;
  }

  function next() {
    setSelectedId(null);
    setNotice("");
    setQuery("");
    setScannerKey(key => key + 1);
    if (!camera) inputRef.current?.focus();
  }

  return <main className="h-dvh overflow-y-auto bg-neutral-50 text-neutral-950 dark:bg-neutral-950 dark:text-neutral-50">
    <div className="mx-auto max-w-7xl space-y-4 p-3 sm:p-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/dashboard/products" aria-label="Back to products" className={`${button} border border-neutral-200 bg-white !px-3 dark:border-white/10 dark:bg-neutral-900`}><ArrowLeft size={20}/></Link>
          <BinhlaigLogo alt="" width={36} height={36} className="size-9 shrink-0 rounded-lg object-contain"/><div><h1 className="text-xl font-bold sm:text-2xl">Product Checker</h1><p className="text-xs text-neutral-500 dark:text-neutral-400">Binhlaig Smart Retail · Price & Stock</p></div>
        </div>
        <button type="button" disabled={loading || expired} onClick={() => void refresh()} className={`${button} border border-neutral-200 bg-white dark:border-white/10 dark:bg-neutral-900`}><RefreshCw size={17} className={loading ? "animate-spin" : ""}/> Refresh</button>
      </header>
      <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400" role="status">
        {ready ? <><span className="size-2 rounded-full bg-emerald-500"/>{products.length} products · Updated {new Date(checkedAt).toLocaleTimeString()}</> : loading ? "Loading products…" : "Product data unavailable"}
        {loading && ready && " · Updating…"}
      </div>
      {problem && <div role="alert" className="flex flex-wrap items-center gap-2 rounded-xl bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300"><AlertCircle size={18}/>{problem}{expired && <Link href="/sign-in" className="underline">Sign in</Link>}</div>}
      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="min-w-0 space-y-3">
          {camera && ready ? <ProductBarcodeScanner key={scannerKey} embedded onRead={scan} onClose={() => setCamera(false)} onManual={() => { setCamera(false); requestAnimationFrame(() => inputRef.current?.focus()); }}/> :
            <div className="flex aspect-video flex-col items-center justify-center gap-4 rounded-2xl bg-slate-950 p-5 text-center text-white">
              <ScanLine size={62} className="text-sky-300" strokeWidth={1.5}/>
              <div><h2 className="font-semibold">Barcode Scanner</h2><p className="mt-2 text-sm leading-6 text-slate-300">ကုန်ပစ္စည်း Barcode ကို Camera ဖြင့် စစ်ဆေးပါ။</p></div>
              <button type="button" disabled={!ready} onClick={() => setCamera(true)} className={`${button} bg-blue-600 hover:bg-blue-700`}><Camera size={19}/> Start Camera</button>
            </div>}
          <div className={panel}>
            <form onSubmit={event => {
              event.preventDefault();
              if (!ready || !query.trim()) return;
              const exact = exactMatches(products, query);
              const results = exact.length ? exact : matches;
              if (results.length === 1) select(results[0]);
              else { setSelectedId(null); setNotice(results.length ? "ကိုက်ညီသော ပစ္စည်းကို စာရင်းမှ ရွေးပါ။" : "ကုန်ပစ္စည်း မတွေ့ပါ။"); }
            }} className="flex gap-2">
              <label className="relative min-w-0 flex-1">
                <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"/>
                <input ref={inputRef} value={query} onChange={event => { setCamera(false); setQuery(event.target.value); setNotice(""); setSelectedId(null); }} disabled={!ready} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-label="Product name, barcode or SKU" placeholder="Product name / Barcode / SKU" className="h-12 w-full rounded-xl border border-neutral-200 bg-transparent pl-10 pr-3 text-sm outline-none focus:border-blue-500 dark:border-white/15"/>
              </label>
              <button disabled={!ready || !query.trim()} className={`${button} bg-blue-600 text-white`} type="submit">Check</button>
            </form>
            {query.trim() && ready && <div className="mt-2 max-h-52 overflow-y-auto divide-y divide-neutral-100 dark:divide-white/10">
              {matches.slice(0, 30).map(p => <button key={p.id} type="button" onClick={() => select(p)} className="flex min-h-12 w-full items-center justify-between gap-2 rounded-lg p-2 text-left hover:bg-blue-500/10"><span className="min-w-0"><span className="block wrap-break-word text-sm font-medium">{p.name}</span><span className="block break-all text-xs text-neutral-500">{p.barcode || p.sku}</span></span><span className="shrink-0 text-sm">{formatMoney(p.price)}</span></button>)}
              {matches.length === 0 && <p className="p-2 text-sm text-neutral-500">ကုန်ပစ္စည်း မတွေ့ပါ။</p>}
              {matches.length > 30 && <p className="p-2 text-xs text-neutral-500">ရှာဖွေသည့် စာသားကို ပိုတိကျစွာ ရိုက်ပါ။</p>}
            </div>}
          </div>
        </section>
        <section className={`${panel} space-y-4`} aria-label="Product details">
          {selected && ready ? <ProductCheckCard key={selected.id} product={selected}/> :
            <div className="grid min-h-[290px] place-items-center text-center">
              <div className="max-w-sm space-y-3">
                {loading && !ready ? <Loader2 size={48} className="mx-auto animate-spin text-blue-500"/> : <PackageSearch size={52} className="mx-auto text-neutral-400"/>}
                <h2 className="font-semibold">{notice || (loading && !ready ? "Loading products…" : "Ready to check")}</h2>
                <p className="text-sm leading-6 text-neutral-500 dark:text-neutral-400">Barcode ဖတ်ပါ သို့မဟုတ် ကုန်ပစ္စည်းအမည်ဖြင့် ရှာဖွေပါ။</p>
              </div>
            </div>}
          <button type="button" disabled={!ready} onClick={next} className={`${button} w-full bg-blue-600 text-white hover:bg-blue-700`}><ScanLine size={18}/> Check Next Product</button>
          <div className="border-t border-neutral-200 pt-3 dark:border-white/10">
            <h3 className="flex items-center gap-2 text-sm font-semibold"><History size={17}/> Recently checked</h3>
            <div className="mt-2 max-h-36 overflow-y-auto">
              {recent.map(id => products.find(p => p.id === id)).filter((p): p is POSProduct => Boolean(p)).map(p => <button key={p.id} type="button" onClick={() => select(p)} className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2 text-left text-sm hover:bg-blue-500/10"><span className="min-w-0 wrap-break-word">{p.name}</span><span className="shrink-0 font-semibold">{formatMoney(p.price)}</span></button>)}
              {!recent.some(id => products.some(p => p.id === id)) && <p className="py-2 text-xs text-neutral-500">စစ်ဆေးထားသော ပစ္စည်း မရှိသေးပါ။</p>}
            </div>
          </div>
        </section>
      </div>
    </div>
  </main>;
}
