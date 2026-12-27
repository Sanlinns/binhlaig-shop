import { useState } from "react";
import type { ShopReport } from "@/lib/reports/server";

export default function SalesTrend({ days, money }: {
  days: ShopReport["days"]; money: (amount: number) => string;
}) {
  const [index, select] = useState(days.length - 1);
  const [hour, pick] = useState<number | null>(null);
  const day = days[index];
  const peak = Math.max(1,...days.map(d => d.total));
  const maxHour = Math.max(1,...day.hours);
  const points = days.map((d,i) => ((i+0.5)*1000/days.length)+","+(185-170*d.total/peak)).join(" ");
  return <section className="rounded-3xl border bg-gradient-to-br from-indigo-500/5 to-cyan-500/5 p-4 sm:p-6">
    <div className="flex flex-wrap justify-between gap-2">
      <h2 className="font-semibold">နေ့စဉ်ရောင်းအား</h2>
      <p className="text-sm">{day.date} · {day.count} ခု · <strong>{money(day.total)}</strong></p>
    </div>
    {days.length > 1 && <div className="mt-5 overflow-x-auto">
      <div className="relative h-56" style={{minWidth:days.length*42}}>
        <svg aria-hidden="true" className="absolute h-48 w-full" viewBox="0 0 1000 190" preserveAspectRatio="none">
          <defs><linearGradient id="shopArea" x2="0" y2="1">
            <stop stopColor="#6366f1" stopOpacity=".48"/><stop offset="100%" stopColor="#06b6d4" stopOpacity=".02"/>
          </linearGradient></defs>
          {[15,70,125,185].map(y => <path key={y} d={"M0 "+y+"h1000"} stroke="currentColor" opacity=".12" strokeDasharray="5 5"/>)}
          <polygon points={"0,190 "+points+" 1000,190"} fill="url(#shopArea)"/>
          <polyline points={points} fill="none" stroke="#818cf8" strokeWidth="3" vectorEffect="non-scaling-stroke"/>
        </svg>
        <div className="absolute inset-0 flex">
          {days.map((d,i) => <button key={d.date} aria-pressed={index===i} title={d.date+" · "+money(d.total)}
            aria-label={d.date+" "+money(d.total)} onClick={() => { select(i); pick(null); }}
            className={"relative flex-1 rounded-xl text-xs hover:bg-indigo-400/10 "+(index===i?"bg-indigo-400/15 font-bold":"")}>
            <span style={{top:(185-170*d.total/peak)*192/190}} className="absolute left-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-indigo-500"/>
            <span className="absolute inset-x-0 bottom-1">{d.date.slice(5).replace("-","/")}</span>
          </button>)}
        </div>
      </div>
    </div>}
    <div className="my-4 flex flex-wrap justify-between gap-2 border-t pt-4 text-sm">
      <h3>နာရီအလိုက် ရောင်းအား</h3>
      {hour !== null && <strong>{hour}:00 – {hour}:59 · {money(day.hours[hour])}</strong>}
    </div>
    <div className="overflow-x-auto">
      <div className="flex h-32 min-w-[768px]">
        {day.hours.map((v,i) => <button key={i} title={i+":00 · "+money(v)} aria-label={i+":00 "+money(v)}
          className="flex flex-1 flex-col items-center justify-end gap-2 rounded-lg text-xs hover:bg-cyan-500/10"
          onClick={() => pick(i)} aria-pressed={hour===i}>
          <span className={"w-3/5 rounded-t-md transition-all "+(hour===i?"bg-indigo-500":"bg-cyan-500/75")}
            style={{height: v ? Math.max(3,98*v/maxHour) : 0}}/>{String(i).padStart(2,"0")}
        </button>)}
      </div>
    </div>
  </section>;
}
