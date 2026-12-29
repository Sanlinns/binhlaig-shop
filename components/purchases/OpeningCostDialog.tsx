"use client";

import { useEffect, useRef, useState } from "react";
import { api, PurchaseError } from "@/lib/purchases/client";
import { button, input, primary } from "./ui";

type Product = { id: number; name: string; unit: string; stock: number; sku: string };
type Props = {
  purchaseId: number; shopId: number; version: number; currency: string;
  resolved: number[]; reviewNeeded: boolean; onResolved: (id:number)=>void;
  items: Record<string, unknown>[];
  onClose: () => void; onSaved: (message: string) => void;
};
type Body = { requestId: string; expectedStock: number; averageCost: number; reason: string };

export function readCost(s: string) {
  if (!/^\d+(?:\.\d{1,8})?$/.test(s)) return null;
  const n = Number(s);
  return n > 0 && Number.isSafeInteger(Math.round(n * 1e8)) &&
    n.toFixed(8) === s.split(".")[0].replace(/^0+(?=\d)/,"") + "." + (s.split(".")[1] || "").padEnd(8,"0") ? n : null;
}

export default function OpeningCostDialog(props: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const sending = useRef(false);
  const [catalog,setCatalog] = useState<Product[] | null>(null);
  const [selected,setSelected] = useState("");
  const [value,setValue] = useState("");
  const [verified,setVerified] = useState(false);
  const [busy,setBusy] = useState(false);
  const [retry,setRetry] = useState<Body | null>(null);
  const [error,setError] = useState("");
  const ids = Array.from(new Set(props.items.map(row => Number(row.productId)).filter(id => Number.isSafeInteger(id) && id > 0)));
  const candidates = ids.filter(key=>!props.resolved.includes(key) &&
    catalog?.some(p=>p.id===key && Number.isFinite(p.stock) && p.stock>0));
  const id = Number(selected || (candidates.length === 1 ? candidates[0] : ids.length === 1 ? ids[0] : 0));
  const product = catalog?.find(p => p.id === id);
  const lines = props.items.filter(row => Number(row.productId) === id);
  const unit = product?.unit;
  const normalize = (s:unknown)=>String(s??"").normalize("NFC").trim().toLowerCase();
  const sameUnit = !!unit && lines.every(row => normalize(row.stockUnit) === normalize(unit));
  const incoming = lines.reduce((sum,row) => sum + Number(row.stockQuantity),0);
  const stock = product?.stock ?? 0;
  const canEdit = !props.resolved.includes(id) && sameUnit && Number.isFinite(stock) && stock > 0 && incoming > 0 && Number.isFinite(incoming);
  const suggestion = lines.length === 1 && normalize(lines[0].purchaseUnit) === normalize(unit)
    ? readCost(String(lines[0].unitCost)) : null;
  const cost = readCost(value);
  const frozen = busy || !!retry;
  const fmt = (n:number) => n.toLocaleString("en-US",{maximumFractionDigits:8});

  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    let live = true;
    const controller = new AbortController();
    fetch("/api/purchases/opening-stock?id="+props.purchaseId, {
      cache:"no-store", credentials:"same-origin",signal:controller.signal,
    }).then(async res=>{
      const data = await res.json();
      if (!res.ok) throw Error("HTTP "+res.status+" · "+(data.code || "STOCK_LOAD_FAILED"));
      if (Number(data.shopId)!==props.shopId || Number(data.version)!==props.version ||
          !Array.isArray(data.products)) throw Error("DRAFT_CHANGED");
      if (live) setCatalog(data.products);
    }).catch(e=>{ if(live) setError("လက်ကျန်စာရင်း မရပါ။ ပိတ်ပြီး ပြန်ဖွင့်ပါ။ "+(e instanceof Error ? e.message : "")); });
    return () => { live=false; controller.abort(); dialog.close(); };
  }, [props.purchaseId,props.shopId,props.version]);

  useEffect(() => {
    if (!frozen) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload",warn);
    return () => window.removeEventListener("beforeunload",warn);
  },[frozen]);

  async function save() {
    if (sending.current || !product || !canEdit || !verified || !cost) return;
    if (!retry && !globalThis.crypto?.randomUUID) {
      setError("HTTPS ဖြင့် ပြန်ဖွင့်ပါ။"); return;
    }
    const body = retry ?? {
      requestId: crypto.randomUUID(), expectedStock: stock, averageCost: cost,
      reason: "Reviewed existing stock and unit cost before purchase #" + props.purchaseId,
    };
    sending.current = true;
    setBusy(true); setError("");
    let submitted = false;
    try {
      if (!retry) {
        const current = await api<{shopId:number;status:string;version:number;items:{productId:number}[]}>("purchases/"+props.purchaseId);
        if (Number(current.shopId)!==props.shopId || current.status!=="DRAFT" ||
            Number(current.version)!==props.version || !current.items.some(x => Number(x.productId)===id)) {
          setError("ဝယ်ယူစာရင်း ပြောင်းထားသည်။ ပိတ်ပြီး စာရင်းပြန်ယူပါ။"); return;
        }
      }
      submitted = true;
      const result = await api<Record<string,unknown>>("purchases/products/"+id+"/opening-cost",body,{method:"PUT"});
      if (Number(result.productId)!==id || Number(result.stockQuantity)!==stock ||
          Number(result.averageInventoryCost)!==cost) throw Error("Unexpected response");
      setRetry(null);
      props.onResolved(id);
      props.onSaved(product.name + " အရင်းစျေး သိမ်းပြီးပါပြီ။ ဝယ်ယူမှုကို သီးခြား ပြန်အတည်ပြုပါ။");
    } catch (e) {
      if (submitted && (!(e instanceof PurchaseError) || e.uncertain || !e.status || e.status>=500 || [408,429].includes(e.status))) {
        setRetry(body);
        setError("သိမ်းပြီးကြောင်း အတည်မပြုနိုင်ပါ။ မူလ Request ID ဖြင့်သာ ပြန်ကြိုးစားပါ။");
      } else {
        const code = e instanceof PurchaseError ? e.code : "";
        setRetry(null); setVerified(false);
        if (code==="INVENTORY_COST_ALREADY_KNOWN") props.onResolved(id);
        setError(code==="INVENTORY_COST_ALREADY_KNOWN" ? "ဒီပစ္စည်းအတွက် အရင်းစျေးရှိပြီးသားပါ။ ထပ်မရေးပါ။" :
          code==="PURCHASE_VERSION_CONFLICT" ? "လက်ကျန်ပြောင်းသွားပါပြီ။ ပိတ်ပြီး ပြန်ဖွင့်စစ်ပါ။" :
          e instanceof Error ? e.message : "ပြန်စစ်ပေးပါ။");
      }
    } finally { sending.current=false; setBusy(false); }
  }

  return <dialog ref={ref} onCancel={e=>{e.preventDefault(); if(!frozen) props.onClose();}}
    aria-labelledby="opening-title" className="fixed inset-0 m-auto max-h-[90dvh] w-[min(94vw,32rem)] overflow-y-auto rounded-3xl bg-white p-5 text-sm leading-7 text-slate-900 shadow-2xl backdrop:bg-slate-950/55 dark:bg-slate-900 dark:text-white">
    <h2 id="opening-title" className="mb-3 text-lg font-bold">မူလလက်ကျန် အရင်းစျေး သတ်မှတ်ရန်</h2>
    <p className="mb-3 opacity-80">အရင်းစျေး မရှိသေးသော ပစ္စည်းအတွက်သာ ဖြည့်ပါ။ သိမ်းပြီးလျှင် ဤနေရာမှ ပြန်ပြင်၍ မရပါ။</p>
    {props.reviewNeeded && <p role="alert" className="mb-3 rounded-xl bg-amber-400/15 p-3">ဝယ်ယူမှုကို အတည်မပြုရသေးပါ။ ပစ္စည်းတစ်မျိုး သို့မဟုတ် တစ်မျိုးထက်ပို၍ မူလအရင်းစျေး လိုနေပါသည်။</p>}
    {catalog && <div className="mb-3 space-y-2">
      {ids.map(key=>{
        const row=catalog.find(p=>p.id===key);
        return <button key={key} type="button" disabled={frozen}
          className={"flex w-full flex-wrap justify-between gap-1 rounded-xl border p-3 text-left "+(key===id?"border-indigo-500 bg-indigo-500/10":"")}
          onClick={()=>{setSelected(String(key));setValue("");setVerified(false);setError("");}}>
          <b>{row?.name || String(props.items.find(r=>Number(r.productId)===key)?.productNameSnapshot || "ပစ္စည်း")} · #{key}</b>
          <span>{props.resolved.includes(key)?"အရင်းစျေးရှိပြီး":row && Number.isFinite(row.stock)?fmt(row.stock)+" "+row.unit:"လက်ကျန်မရပါ"}</span>
        </button>;
      })}
      {ids.length===0 && <p>ဝယ်ယူစာရင်းတွင် Product ID မတွေ့ပါ။</p>}
    </div>}
    {!catalog && !error && <p>လက်ကျန်စစ်နေသည်…</p>}
    {!!id && catalog && !props.resolved.includes(id) && !canEdit && <p className="mt-3 text-amber-600">{product && product.stock===0 ? "လက်ကျန် သုညဖြစ်၍ မူလအရင်းစျေး မလိုပါ။" : "လက်ရှိပစ္စည်း သို့မဟုတ် ယူနစ်ကို အတည်မပြုနိုင်ပါ။ စာရင်းပြန်စစ်ပါ။"}</p>}
    {props.resolved.includes(id) && <p>ဤပစ္စည်း၏ အရင်းစျေးရှိပြီးသားပါ။ အခြားပစ္စည်းကို စစ်ပါ။ ထပ်မံအတည်ပြုမရပါက Product ID နှင့်အတူ စာရင်းပြန်စစ်ပါ။</p>}
    {canEdit && product && <div className="mt-4 space-y-4">
      <div className="rounded-2xl bg-indigo-500/10 p-4">
        <strong>{product.name} · {product.sku}</strong>
        <p>လက်ရှိ {fmt(stock)} {unit} + အသစ် {fmt(incoming)} {unit}</p>
        <p>ဝယ်ယူမှုအတည်ပြုပြီးနောက် ခန့်မှန်းလက်ကျန် <b>{fmt(stock+incoming)} {unit}</b></p>
      </div>
      <label className="block">မူလ တစ်{unit} အရင်းစျေး ({props.currency})
        <input className={input} inputMode="decimal" placeholder="0" disabled={frozen} value={value}
          onChange={e=>{setValue(e.target.value.trim());setVerified(false);}}/>
      </label>
      {suggestion && <label className="flex items-start gap-2">
        <input type="checkbox" className="mt-1 size-5" disabled={frozen} checked={cost===suggestion}
          onChange={e=>{setValue(e.target.checked?String(suggestion):"");setVerified(false);}}/>
        အသစ်ဝယ်စျေး {fmt(suggestion)} {props.currency} နှင့် တူညီသည်
      </label>}
      {value && !cost && <p>သုညထက်ကြီးသော အရင်းစျေးကို ဒဿမ ၈ နေရာအထိ ဖြည့်ပါ။</p>}
      {cost && <p>မူလလက်ကျန်တန်ဖိုး <b>{fmt(stock*cost)} {props.currency}</b></p>}
      <label className="flex items-start gap-2"><input className="mt-1 size-5" type="checkbox" disabled={frozen || !cost}
        checked={verified} onChange={e=>setVerified(e.target.checked)}/> မူလလက်ကျန်နှင့် အရင်းစျေးကို စစ်ဆေးပြီးပါပြီ။</label>
    </div>}
    {error && <p className="my-3 text-rose-600 dark:text-rose-300" role="alert">{error}</p>}
    {retry && <p className="break-all text-xs">{retry.requestId}</p>}
    <div className="mt-5 flex flex-wrap justify-end gap-2">
      <button type="button" className={button} disabled={busy} onClick={props.onClose}>{retry?"ပိတ်ပြီး စာရင်းပြန်စစ်ရန်":"ပိတ်ရန်"}</button>
      <button type="button" className={primary} disabled={busy || !verified || !canEdit || !cost}
        onClick={()=>void save()}>{busy?"စစ်ဆေးနေသည်…":retry?"မူလ ID ဖြင့် ပြန်ကြိုးစားရန်":"အရင်းစျေး သိမ်းရန်"}</button>
    </div>
  </dialog>;
}

