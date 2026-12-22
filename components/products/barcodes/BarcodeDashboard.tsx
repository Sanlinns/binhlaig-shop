"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import JsBarcode from "jsbarcode";
import { ArrowLeft, Barcode, Check, Printer, RefreshCw, Search, Plus, AlertCircle, Settings2 } from "lucide-react";
import { useMoneyFormatter } from "@/components/currency/CurrencyProvider";

export type BarcodeProduct = {
  id: string;
  name: string;
  sku: string;
  barcode: string;
  category: string;
  unit: string;
  price: number | null;
};

const SIZES = {
  "40x30": { width: 40, height: 30 },
  "50x30": { width: 50, height: 30 },
  "60x40": { width: 60, height: 40 },
  "70x40": { width: 70, height: 40 },
} as const;
type SizeKey = keyof typeof SIZES;
type Paper = "a4" | "thermal";
type LabelOptions = {
  size: SizeKey;
  price: boolean;
  shop: boolean;
  name: boolean;
  header: string;
};
const MAX_LABELS = 300;
// Myanmar vowel and tone marks can extend beyond Latin font metrics.
// Keep the same generous line box in preview and the isolated print window.
const LABEL_FONT = '"Noto Sans Myanmar", "Myanmar Text", "Pyidaungsu", "Padauk", Arial, sans-serif';
const LABEL_TEXT = { fontFamily: LABEL_FONT, lineHeight: 1.8, paddingBlock: "0.25mm" } as const;
const DEFAULT_OPTIONS: LabelOptions = { size: "50x30", price: true, shop: false, name: true, header: "Binhlaig Shop" };
const pane = "min-w-0 rounded-xl border border-neutral-200 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-neutral-900 sm:p-4";
const control = "min-h-11 min-w-0 rounded-lg border border-neutral-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 dark:border-white/10 dark:bg-neutral-950";
const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-neutral-100 px-3 text-sm font-semibold hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-white/10 dark:hover:bg-white/15";
const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40";

function barcodeKey(value: string) {
  const code = value.trim();
  // Camera scanner recognizes UPC-A and its equivalent zero-prefixed EAN-13.
  return /^0\d{12}$/.test(code) ? code.slice(1) : code;
}

function isPrintableCode(code: string) {
  return /^[\x21-\x7e]{1,64}$/.test(code);
}

function clampCopies(value: string | number) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(MAX_LABELS, Math.max(1, Math.floor(n))) : 1;
}

function createBarcode(value: string, widthMm: number): SVGSVGElement {
  if (!isPrintableCode(value)) throw new Error("Barcode format မမှန်ပါ။");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  JsBarcode(svg, value, {
    format: "CODE128",
    width: 2,
    height: 72,
    displayValue: false,
    margin: 20,
    marginTop: 0,
    marginBottom: 0,
    lineColor: "#000000",
    background: "#ffffff",
  });
  const width = parseFloat(svg.getAttribute("width") || "");
  const height = parseFloat(svg.getAttribute("height") || "");
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) throw new Error("Barcode ပုံ ထုတ်၍မရပါ။");
  // Keep a conservative minimum module width. Do not squeeze a long barcode
  // into a label that is too narrow for tablet-camera scanning.
  if ((widthMm - 4) * 2 / width < 0.25) {
    throw new Error("Barcode အလွန်ရှည်ပါသည်။ Label Size ပိုကြီးတာ ရွေးပါ။");
  }
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("width", "100%");
  svg.setAttribute("height", "100%");
  svg.setAttribute("preserveAspectRatio", "none");
  return svg;
}

function BarcodePreview({ product, options, money }: {
  product: BarcodeProduct; options: LabelOptions; money: string;
}) {
  const code = useRef<HTMLDivElement>(null);
  const { width, height } = SIZES[options.size];
  useEffect(() => {
    const target = code.current;
    if (!target) return;
    target.replaceChildren();
    try {
      target.appendChild(createBarcode(product.barcode, width));
    } catch (err) {
      const message = document.createElement("span");
      message.style.fontSize = "10px";
      message.style.color = "#b91c1c";
      message.textContent = err instanceof Error ? err.message : "Invalid barcode";
      target.appendChild(message);
    }
  }, [product.barcode, width]);

  return <div style={{ width: `${width}mm`, height: `${height}mm`, padding: "1.8mm 2mm 1.5mm", boxSizing: "border-box", fontFamily: LABEL_FONT }}
    className="flex shrink-0 flex-col items-center overflow-hidden rounded-sm border border-neutral-300 bg-white text-black shadow-sm">
    {options.shop && <span style={{ ...LABEL_TEXT, fontSize: "7pt" }} className="w-full shrink-0 truncate text-center font-semibold">{options.header}</span>}
    {options.name && <span title={product.name} style={{ ...LABEL_TEXT, fontSize: "9pt" }} className="w-full shrink-0 truncate text-center font-semibold">{product.name}</span>}
    <div ref={code} aria-label={`Barcode ${product.barcode}`} className="min-h-0 w-full flex-1"/>
    <span style={{ fontSize: "7pt", lineHeight: 1.35 }} className="w-full shrink-0 truncate text-center font-mono tracking-tight">{product.barcode}</span>
    {options.price && <span style={{ ...LABEL_TEXT, fontSize: "10pt", lineHeight: 1.7 }} className="w-full shrink-0 truncate text-center font-bold">{money}</span>}
  </div>;
}

function printLabels(rows: { product: BarcodeProduct; count: number; money: string }[], options: LabelOptions, paper: Paper) {
  const { width, height } = SIZES[options.size];
  const prepared = rows.map(row => ({ ...row, svg: createBarcode(row.product.barcode, width) }));
  const popup = window.open("", "_blank", "width=900,height=760");
  if (!popup) throw new Error("Print window ပိတ်ထားပါသည်။ Browser pop-up ကို Allow လုပ်ပါ။");
  try {
    popup.opener = null;
    const doc = popup.document;
    doc.title = "Binhlaig Shop — Barcode Labels";
    doc.documentElement.lang = "my";
    const style = doc.createElement("style");
    const gap = 2;
    const columns = Math.max(1, Math.floor((194 + gap) / (width + gap)));
    const rowsPerPage = Math.max(1, Math.floor((281 + gap) / (height + gap)));
    const capacity = paper === "a4" ? columns * rowsPerPage : 1;
    style.textContent = `
      * { box-sizing: border-box; }
      body { margin:0; background:#eef2f7; color:#000; font-family: ${LABEL_FONT}; }
      .print-tools { position:sticky; top:0; background:#fff; padding:12px; border-bottom:1px solid #d4d4d4; display:flex; gap:12px; align-items:center; }
      .print-tools button { border:0; border-radius:8px; padding:12px 18px; background:#2563eb; color:#fff; font-weight:700; cursor:pointer; }
      .page { display:grid; grid-template-columns:repeat(${paper === "a4" ? columns : 1},${width}mm); gap:${gap}mm; align-content:start; justify-content:start; margin:12px auto; width:max-content; background:#fff; }
      .label { width:${width}mm; height:${height}mm; padding:1.8mm 2mm 1.5mm; display:flex; flex-direction:column; align-items:center; overflow:hidden; border:0; background:#fff; color:black; break-inside:avoid; }
      .name,.shop,.number,.price { width:100%; text-align:center; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex-shrink:0; }
      .name,.shop,.price { font-family:${LABEL_FONT}; line-height:1.8; padding-block:.25mm; }
      .name { font-weight:600; font-size:9pt; } .shop { font-size:7pt; }
      .number { font-family:monospace; font-size:7pt; line-height:1.35; }
      .price { font-size:10pt; font-weight:700; line-height:1.7; }
      .barcode { width:100%; flex:1; min-height:0; overflow:hidden; } .barcode svg { display:block; width:100%; height:100%; }
      @page { size:${paper === "a4" ? "A4 portrait" : `${width}mm ${height}mm`}; margin:${paper === "a4" ? "8mm" : "0"}; }
      @media print {
        html,body { margin:0!important; padding:0!important; background:#fff; }
        .print-tools { display:none!important; }
        .page { margin:0; padding:0; gap:${paper === "a4" ? gap : 0}mm; break-inside:avoid; break-after:page; page-break-after:always; }
        .page:last-child { break-after:auto; page-break-after:auto; }
        .label { print-color-adjust:exact; -webkit-print-color-adjust:exact; }
      }
    `;
    doc.head.appendChild(style);
    doc.body.replaceChildren();
    const tools = doc.createElement("div"); tools.className = "print-tools";
    const print = doc.createElement("button"); print.textContent = "Print Labels";
    print.addEventListener("click", () => { popup.focus(); popup.print(); });
    const note = doc.createElement("span"); note.textContent = "Scale 100% / Actual size · Disable browser headers and footers";
    tools.append(print, note); doc.body.appendChild(tools);
    let page: HTMLDivElement | null = null;
    let index = 0;
    function addText(label: HTMLElement, className: string, value: string) {
      const element = doc.createElement("div"); element.className = className; element.textContent = value; label.appendChild(element);
    }
    for (const row of prepared) {
      for (let copy = 0; copy < row.count; copy++) {
        if (index % capacity === 0 || page === null) {
          page = doc.createElement("div"); page.className = "page"; doc.body.appendChild(page);
        }
        const label = doc.createElement("div"); label.className = "label";
        if (options.shop) addText(label, "shop", options.header);
        if (options.name) addText(label, "name", row.product.name);
        const barcode = doc.createElement("div"); barcode.className = "barcode";
        barcode.appendChild(doc.importNode(row.svg, true)); label.appendChild(barcode);
        addText(label, "number", row.product.barcode);
        if (options.price) addText(label, "price", row.money);
        page.appendChild(label); index++;
      }
    }
    popup.focus();
    // Keep an explicit Print button in the separate window; this works even
    // if the browser blocks automatic printing after asynchronous rendering.
  } catch (err) { popup.close(); throw err; }
}

export default function BarcodeDashboard({ products }: { products: BarcodeProduct[] }) {
  const router = useRouter();
  const { formatMoney } = useMoneyFormatter();
  const [refreshing, startRefresh] = useTransition();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "ready" | "missing" | "invalid">("all");
  const [selection, setSelection] = useState<Record<string, number>>({});
  const [options, setOptions] = useState(DEFAULT_OPTIONS);
  const [paper, setPaper] = useState<Paper>("a4");
  const [defaultCopies, setDefaultCopies] = useState("1");
  const [generating, setGenerating] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const generatingRef = useRef(false);
  const [needsReload, setNeedsReload] = useState(false);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const product of products) if (product.barcode) {
      const key = barcodeKey(product.barcode);
      map.set(key, (map.get(key) || 0) + 1);
    }
    return map;
  }, [products]);

  const statuses = useMemo(() => new Map(products.map(product => {
    const status = !product.barcode ? "missing" : (counts.get(barcodeKey(product.barcode)) || 0) > 1 ? "duplicate" : !isPrintableCode(product.barcode) ? "invalid" : "ready";
    return [product.id, status] as const;
  })), [products, counts]);

  const visible = useMemo(() => {
    const text = query.trim().toLowerCase();
    return products.filter(product => {
      const status = statuses.get(product.id);
      if (filter === "ready" && status !== "ready") return false;
      if (filter === "missing" && status !== "missing") return false;
      if (filter === "invalid" && status !== "duplicate" && status !== "invalid") return false;
      return !text || [product.name, product.sku, product.barcode, product.category].some(value => value.toLowerCase().includes(text));
    });
  }, [products, statuses, query, filter]);

  const chosen = useMemo(() => products.filter(product => selection[product.id] && statuses.get(product.id) === "ready")
    .map(product => ({ product, count: selection[product.id], money: product.price === null ? "" : formatMoney(product.price) })), [products, selection, statuses, formatMoney]);
  const total = chosen.reduce((sum, row) => sum + row.count, 0);
  const available = visible.filter(product => statuses.get(product.id) === "ready");
  const allSelected = available.length > 0 && available.every(product => Boolean(selection[product.id]));
  const locked = !!generating || refreshing || needsReload;
  const preview = chosen.slice(0, 6);

  function toggle(product: BarcodeProduct) {
    if (locked || statuses.get(product.id) !== "ready") return;
    setSelection(previous => {
      const next = { ...previous };
      if (next[product.id]) delete next[product.id];
      else next[product.id] = clampCopies(defaultCopies);
      return next;
    });
  }
  function toggleVisible() {
    setSelection(previous => {
      const next = { ...previous };
      for (const product of available) {
        if (allSelected) delete next[product.id];
        else next[product.id] = next[product.id] || clampCopies(defaultCopies);
      }
      return next;
    });
  }
  function refresh() {
    // A full reload explicitly rechecks server data after any uncertain edit.
    window.location.reload();
  }

  async function generateBarcode(product: BarcodeProduct) {
    if (locked || generatingRef.current || product.barcode || statuses.get(product.id) !== "missing") return;
    const value = `BLG-${product.id}`;
    if ([...counts.keys()].includes(barcodeKey(value))) {
      setError("Barcode ရှိပြီးသားဖြစ်နေပါသည်။ Product Edit မှ သီးခြား Barcode သတ်မှတ်ပါ။"); return;
    }
    if (!window.confirm(`${product.name} အတွက် ${value} Barcode ကို Database ထဲ သိမ်းမည်လား။`)) return;
    setGenerating(product.id); generatingRef.current = true; setMessage(""); setError("");
    try {
      const response = await fetch(`/api/products/${encodeURIComponent(product.id)}`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ original: { barcode: "" }, changes: { barcode: value } }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) {
        if (response.status >= 500 || response.status === 409 || response.ok) setNeedsReload(true);
        throw new Error(data?.message || "Barcode သိမ်းဆည်းမှု မအောင်မြင်ပါ။");
      }
      setMessage("Barcode သိမ်းပြီးပါပြီ။ Server မှ ပြန်ဖတ်နေပါသည်။");
      startRefresh(() => router.refresh());
    } catch (err) {
      // Network loss can occur after the write. Do not blindly create a new code.
      setNeedsReload(true);
      setError(err instanceof Error ? err.message : "Barcode သိမ်းဆည်းမှု မသေချာပါ။");
    } finally {
      generatingRef.current = false; setGenerating(null);
    }
  }

  function handlePrint() {
    setError(""); setMessage("");
    if (locked || !total) return;
    if (total > MAX_LABELS) { setError(`တစ်ကြိမ်လျှင် Label ${MAX_LABELS} ခုအထိသာ Print ထုတ်ပါ။`); return; }
    try { printLabels(chosen, options, paper); }
    catch (err) { setError(err instanceof Error ? err.message : "Print window ဖွင့်၍ မရပါ။"); }
  }

  return <div className="mx-auto w-full min-w-0 max-w-[1600px] space-y-3 text-neutral-950 dark:text-neutral-50">
    <header className={pane}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/dashboard/products" aria-label="Product page" className={button}><ArrowLeft size={19}/></Link>
          <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-blue-600 text-white"><Barcode size={27}/></div>
          <div><h1 className="text-lg font-bold sm:text-xl">Barcode Label Studio</h1><p className="text-xs text-neutral-500 dark:text-neutral-400">ကုန်ပစ္စည်း {products.length} မျိုး</p></div>
        </div>
        <div className="flex flex-wrap items-center gap-2"><button type="button" onClick={refresh} disabled={!!generating || refreshing} className={button}><RefreshCw size={16}/>Refresh</button><button type="button" disabled={locked || !total || total > MAX_LABELS} onClick={handlePrint} className={primary}><Printer size={18}/>Print {total} Labels</button></div>
      </div>
      {error && <p role="alert" className="mt-3 flex items-start gap-2 rounded-lg bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-300"><AlertCircle size={18} className="shrink-0"/>{error}</p>}
      {message && <p role="status" className="mt-3 flex items-center gap-2 rounded-lg bg-blue-500/10 p-3 text-sm text-blue-600 dark:text-blue-300"><Check size={17}/>{message}</p>}
      {needsReload && <p role="alert" className="mt-2 text-sm text-amber-700 dark:text-amber-300">ရလဒ်မသေချာပါ။ Refresh လုပ်ပြီး Barcode ကို စစ်ဆေးပါ။</p>}
    </header>

    <div className="grid min-w-0 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px]">
      <section className={pane}>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[160px] flex-1"><Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"/><input aria-label="Search products" value={query} onChange={e => setQuery(e.target.value)} placeholder="ပစ္စည်း / SKU / Barcode" className={`${control} w-full pl-9`}/></div>
          <select aria-label="Barcode status filter" value={filter} onChange={e => setFilter(e.target.value as typeof filter)} className={control}><option value="all">အားလုံး</option><option value="ready">Barcode ရှိသော</option><option value="missing">Barcode မရှိသော</option><option value="invalid">Duplicate / Invalid</option></select>
        </div>
        <div className="my-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <label className="inline-flex min-h-11 items-center gap-2"><input type="checkbox" className="size-5 accent-blue-600" checked={allSelected} disabled={locked || !available.length} onChange={toggleVisible}/> မြင်ရသော Barcode များ ရွေးရန်</label>
          <span className="text-blue-600 dark:text-blue-400">{chosen.length} Products · {total} Labels</span>
          <button type="button" onClick={() => setSelection({})} className={button} disabled={locked || !Object.keys(selection).length}>Clear</button>
        </div>
        <div className="max-h-[62dvh] min-h-40 overflow-auto rounded-lg border border-neutral-200 dark:border-white/10">
          <table className="w-full min-w-[590px] text-left text-sm">
            <thead className="sticky top-0 z-10 bg-neutral-100 text-xs text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300"><tr><th className="p-3">Select</th><th className="p-3">ကုန်ပစ္စည်း</th><th className="p-3">Barcode</th><th className="p-3 text-right">ရောင်းဈေး</th><th className="p-3 text-right">Qty</th></tr></thead>
            <tbody>
              {visible.map(product => {
                const status = statuses.get(product.id);
                return <tr key={product.id} className={`border-t border-neutral-200 dark:border-white/10 ${selection[product.id] ? "bg-blue-500/5" : ""}`}>
                  <td className="p-3"><input type="checkbox" aria-label={`Select ${product.name}`} checked={!!selection[product.id] && status === "ready"} disabled={locked || status !== "ready"} onChange={() => toggle(product)} className="size-5 accent-blue-600"/></td>
                  <td className="p-3"><p className="max-w-44 break-words font-semibold">{product.name}</p><p className="text-xs text-neutral-500">{product.sku || product.category}</p></td>
                  <td className="p-3">
                    {status === "ready" ? <span className="break-all font-mono text-xs">{product.barcode}</span> : status === "missing" ? <button type="button" disabled={locked} onClick={() => void generateBarcode(product)} className={button}><Plus size={15}/>{generating === product.id ? "Saving…" : "Generate"}</button> : <div className="text-xs text-amber-600 dark:text-amber-300"><p>{status === "duplicate" ? "Duplicate barcode" : "Invalid barcode"}</p><p className="break-all font-mono">{product.barcode}</p><Link href="/dashboard/products" className="underline">Product Edit</Link></div>}
                  </td>
                  <td className="p-3 text-right tabular-nums">{product.price === null ? "—" : formatMoney(product.price)}</td>
                  <td className="p-3 text-right">{selection[product.id] && status === "ready" ? <input type="number" aria-label={`Copies for ${product.name}`} min="1" max={MAX_LABELS} disabled={locked} value={selection[product.id]} onChange={e => setSelection(previous => ({ ...previous, [product.id]: clampCopies(e.target.value) }))} className={`${control} w-20 text-right`}/> : "—"}</td>
                </tr>;
              })}
              {!visible.length && <tr><td colSpan={5} className="p-10 text-center text-neutral-500">ပစ္စည်း မတွေ့ပါ။</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <aside className="min-w-0 space-y-3">
        <section className={pane}>
          <h2 className="mb-3 flex items-center gap-2 font-semibold"><Settings2 size={18} className="text-blue-600"/>Print Settings</h2>
          <div className="grid grid-cols-2 gap-2">
            <label className="grid gap-1 text-xs">Printer<select value={paper} onChange={e => setPaper(e.target.value as Paper)} className={control}><option value="a4">A4</option><option value="thermal">Thermal Label</option></select></label>
            <label className="grid gap-1 text-xs">Label Size<select value={options.size} onChange={e => setOptions(o => ({ ...o, size: e.target.value as SizeKey }))} className={control}>{Object.entries(SIZES).map(([key, s]) => <option key={key} value={key}>{s.width} × {s.height} mm</option>)}</select></label>
          </div>
          <div className="mt-3 flex items-end gap-2"><label className="grid min-w-0 flex-1 gap-1 text-xs">Default Copies<input type="number" min="1" max={MAX_LABELS} value={defaultCopies} onChange={e => setDefaultCopies(e.target.value)} onBlur={() => setDefaultCopies(String(clampCopies(defaultCopies)))} className={`${control} w-full`}/></label><button type="button" disabled={locked || !chosen.length} onClick={() => setSelection(previous => Object.fromEntries(Object.keys(previous).map(id => [id, clampCopies(defaultCopies)])))} className={button}>Apply All</button></div>
          <div className="mt-3 space-y-2 border-t border-neutral-200 pt-3 dark:border-white/10">
            <label className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" checked={options.name} onChange={e => setOptions(o => ({ ...o, name: e.target.checked }))} className="size-5 accent-blue-600"/> Product Name</label>
            <label className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" checked={options.price} onChange={e => setOptions(o => ({ ...o, price: e.target.checked }))} className="size-5 accent-blue-600"/> Selling Price</label>
            <label className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" checked={options.shop} onChange={e => setOptions(o => ({ ...o, shop: e.target.checked }))} className="size-5 accent-blue-600"/> Shop Name</label>
            {options.shop && <input aria-label="Shop name" maxLength={40} value={options.header} onChange={e => setOptions(o => ({ ...o, header: e.target.value }))} className={`${control} w-full`}/>}
          </div>
          <div className="mt-4 rounded-lg bg-blue-500/5 p-3"><p className="text-xs text-neutral-500">စုစုပေါင်း Label</p><p className="text-2xl font-bold tabular-nums text-blue-600 dark:text-blue-300">{total}</p>{total > MAX_LABELS && <p role="alert" className="text-xs text-red-600">တစ်ကြိမ်လျှင် {MAX_LABELS} ခုအထိသာ။</p>}</div>
          <button type="button" onClick={handlePrint} disabled={locked || !total || total > MAX_LABELS} className={`${primary} mt-3 w-full`}><Printer size={19}/>Print Barcode Labels</button>
        </section>
        <section className={pane}>
          <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Live Preview</h2><span className="text-xs text-neutral-500">{options.size.replace("x", " × ")} mm</span></div>
          <div className="flex max-h-96 flex-wrap justify-center gap-2 overflow-auto rounded-lg bg-neutral-100 p-3 dark:bg-neutral-950">
            {preview.length ? preview.map(row => <div key={row.product.id} className="grid justify-items-center gap-1"><BarcodePreview product={row.product} options={options} money={row.money}/><span className="text-xs text-neutral-500">× {row.count}</span></div>) : <p className="py-10 text-center text-sm text-neutral-500">Print ထုတ်မည့် ပစ္စည်း ရွေးပါ။</p>}
          </div>
          <p className="mt-3 text-xs leading-5 text-neutral-500">Print setting တွင် 100% / Actual Size ရွေးပြီး Header / Footer ပိတ်ပါ။ Label ပထမတစ်ခုကို POS Camera ဖြင့် စမ်းဖတ်ပါ။</p>
        </section>
      </aside>
    </div>
  </div>;
}
