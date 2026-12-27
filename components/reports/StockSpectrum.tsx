import { useState } from "react";
import type { ShopReport } from "@/lib/reports/server";

export default function StockSpectrum({ rows }: { rows: ShopReport["inventory"] }) {
  const [unit, setUnit] = useState("");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(10);
  if (!rows) return <p>လက်ရှိကုန်လက်ကျန်ကို ရယူ၍မရပါ။</p>;
  const filtered = rows.filter(p => (!unit || unit===p.unit) &&
    p.name.toLowerCase().includes(query.trim().toLowerCase())).sort((a,b) =>
      a.unit.localeCompare(b.unit) || a.stock-b.stock);
  const max = new Map<string,number>();
  for (const p of filtered) max.set(p.unit,Math.max(max.get(p.unit) ?? 0,p.stock));
  return <section className="rounded-3xl border p-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-semibold">လက်ရှိကုန်လက်ကျန် · {filtered.length} မျိုး</h2>
      <div className="flex flex-wrap gap-2 text-sm">
        <input aria-label="ပစ္စည်းရှာရန်" placeholder="ပစ္စည်းရှာရန်" className="w-44 rounded-xl border bg-transparent p-3"
          value={query} onChange={e => { setQuery(e.target.value); setLimit(10); }}/>
        <select aria-label="ယူနစ်" className="rounded-xl border bg-white p-3 dark:bg-slate-900"
          value={unit} onChange={e => { setUnit(e.target.value); setLimit(10); }}>
          <option value="">ယူနစ်အားလုံး</option>
          {Array.from(new Set(rows.map(p => p.unit))).filter(Boolean).map(u => <option key={u}>{u}</option>)}
        </select>
      </div>
    </header>
    <p className="my-3 text-xs leading-6 opacity-70">ယူနစ်တူ ပစ္စည်းများအတွင်း နှိုင်းယှဉ်ထားသည်။ ရက်ရွေးချယ်မှုနှင့် မသက်ဆိုင်ပါ။</p>
    {filtered.slice(0,limit).map(p => <div key={p.id} className="grid grid-cols-2 items-center gap-2 py-2 text-sm sm:grid-cols-[1fr_2fr_1fr]">
      <span>{p.name}</span>
      <div className="col-span-2 row-start-2 h-2 rounded-full bg-slate-400/15 sm:col-span-1 sm:row-auto">
        <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-fuchsia-400 to-cyan-400"
          style={{width:(p.stock>0 ? 100*p.stock/max.get(p.unit)! : 0)+"%"}}/>
      </div>
      <strong className={"text-right "+(p.stock<=0?"text-rose-500":"")}>{p.stock} {p.unit}</strong>
    </div>)}
    {filtered.length > limit && <button className="mt-3 rounded-xl border px-4 py-3" onClick={() => setLimit(limit+20)}>ထပ်ကြည့်ရန်</button>}
  </section>;
}
