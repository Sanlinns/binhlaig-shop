"use client";
import { useState } from "react";
import Link from "next/link";
import { Boxes, Search, ArrowUpRight, ChevronDown } from "lucide-react";
import type { ShopReport } from "@/lib/reports/server";

const num=new Intl.NumberFormat("en-US",{maximumFractionDigits:3});
export default function StockSpectrum({rows}:{rows:ShopReport["inventory"]}) {
  const [unit,setUnit]=useState("");
  const [query,setQuery]=useState("");
  const [limit,setLimit]=useState(10);
  const filtered=(rows??[]).filter(p=>(!unit||unit===p.unit)&&p.name.toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>a.unit.localeCompare(b.unit)||a.stock-b.stock);
  const max=new Map<string,number>();
  for(const p of filtered)if(Number.isFinite(p.stock))max.set(p.unit,Math.max(max.get(p.unit)??0,p.stock));
  return <section className="min-w-0 rounded-2xl bl-surface-frame p-4 sm:p-5">
    <header className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 font-semibold"><span className="grid size-9 shrink-0 place-items-center rounded-xl bl-selected text-bl-blue"><Boxes size={19}/></span> လက်ရှိကုန်လက်ကျန်</h2>
      <Link href="/dashboard/products" className="inline-flex min-h-9 items-center gap-1 rounded-lg bl-field px-2 text-xs text-bl-blue hover:bg-bl-accent">ကုန်ပစ္စည်းများ <ArrowUpRight size={15}/></Link>
    </header>
    {!rows?<p role="status" className="mt-4 rounded-xl bl-field p-4 text-sm text-bl-muted">လက်ရှိကုန်လက်ကျန်ကို ရယူ၍မရပါ။</p>:<>
      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        <label className="flex min-h-11 min-w-[150px] flex-1 items-center gap-2 rounded-xl bl-field px-3"><Search size={17} className="shrink-0 text-bl-muted"/><input aria-label="ပစ္စည်းရှာရန်" placeholder="ပစ္စည်းရှာရန်" value={query} onChange={e=>{setQuery(e.target.value);setLimit(10);}} className="w-full min-w-0 bg-transparent outline-none focus-visible:outline-2 focus-visible:outline-bl-blue"/></label>
        <select aria-label="ယူနစ်" value={unit} onChange={e=>{setUnit(e.target.value);setLimit(10);}} className="min-h-11 max-w-full rounded-xl bl-field px-3 focus-visible:outline-2 focus-visible:outline-bl-blue">
          <option value="">ယူနစ်အားလုံး</option>{Array.from(new Set(rows.map(p=>p.unit))).filter(Boolean).sort().map(u=><option key={u} value={u}>{u}</option>)}
        </select>
      </div>
      <p className="my-3 text-xs leading-relaxed text-bl-muted">{filtered.length.toLocaleString("en-US")} မျိုး · ယူနစ်တူသော ပစ္စည်းများအတွင်းသာ နှိုင်းယှဉ်သည်။ ရွေးထားသောရက်နှင့် မသက်ဆိုင်ပါ။</p>
      <div className="divide-y divide-bl-border">
        {filtered.slice(0,limit).map(p=>{
          const highest=max.get(p.unit)??0;
          const width=highest>0&&Number.isFinite(p.stock)?Math.min(100,Math.max(0,100*p.stock/highest)):0;
          return <div key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 py-3 text-sm">
            <span className="min-w-0 break-words font-medium">{p.name}</span>
            <strong className={"text-right text-xs tabular-nums "+(p.stock<=0?"text-bl-danger":"text-bl-ink")}>{Number.isFinite(p.stock)?num.format(p.stock):"—"} {p.unit}</strong>
            <div aria-hidden="true" className="col-span-2 h-2 overflow-hidden rounded-full bg-bl-accent/65"><div className="h-full rounded-full bg-linear-to-r from-bl-blue to-bl-violet transition-[width] duration-500 motion-reduce:transition-none" style={{width:width+"%"}}/></div>
          </div>;
        })}
        {!filtered.length&&<p className="py-8 text-center text-sm text-bl-muted">ကိုက်ညီသော ပစ္စည်း မရှိပါ။</p>}
      </div>
      {filtered.length>limit&&<button type="button" onClick={()=>setLimit(v=>v+20)} className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bl-field text-sm font-medium text-bl-blue hover:bg-bl-accent">ထပ်ကြည့်ရန် <ChevronDown size={17}/></button>}
    </>}
  </section>;
}
