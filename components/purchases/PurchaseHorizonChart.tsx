"use client";

import { useId, useState } from "react";
import { motion, useReducedMotion } from "motion/react";

type Point = { date: string; total: number };
type Props = { data: Point[]; selectedDate: string; currency: string; formatAmount: (value: number) => string; onSelectDate: (date: string) => void };
const compact = new Intl.NumberFormat("my-MM-u-nu-latn", { notation: "compact", maximumFractionDigits: 1 });
const dateLabel = new Intl.DateTimeFormat("my-MM-u-nu-latn", { month: "short", day: "numeric", timeZone: "UTC" });
const tooltipLabel = new Intl.DateTimeFormat("my-MM-u-nu-latn", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
function date(value: string) { return new Date(value + "T00:00:00Z"); }

export default function PurchaseHorizonChart({data, selectedDate, currency, formatAmount, onSelectDate}: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const reduce = useReducedMotion();
  const [preview, setPreview] = useState<string | null>(null);
  const max = Math.max(0, ...data.map(p => p.total));
  const rough = max / 5;
  const power = max > 0 ? 10 ** Math.floor(Math.log10(rough)) : 1;
  const step = max > 0 ? ([1,2,2.5,5,10].find(n => n >= rough/power) ?? 10)*power : 1;
  const top = step * 5;
  const x0=68, x1=488, y0=25, y1=185;
  const points = data.map((p,i)=>({...p, x:x0+(x1-x0)*i/Math.max(1,data.length-1), y:y1-(y1-y0)*p.total/top}));
  const active = points.find(p=>p.date===preview) ?? points.find(p=>p.date===selectedDate) ?? points.at(-1);
  if (!active) return null;
  const line = points.reduce((path,p,i)=> {
    if (!i) return `M${p.x} ${p.y}`;
    const previous=points[i-1], middle=(previous.x+p.x)/2;
    return `${path} C${middle} ${previous.y},${middle} ${p.y},${p.x} ${p.y}`;
  },"");
  const fill = `${line} L${x1} ${y1} L${x0} ${y1} Z`;
  return <div className="relative min-w-0" onMouseLeave={()=>setPreview(null)}>
    <div className="mb-2 flex justify-end gap-3 text-[11px] font-medium">
      <span className="flex items-center gap-1.5"><span className="size-3 rounded-full bg-[#ad9ded] dark:bg-[#b59af8]"/>ဝယ်ယူငွေ</span>
    </div>
    <div className="relative">
      <svg viewBox="0 0 500 196" className="block h-auto w-full overflow-visible" role="img" aria-label={`နောက်ဆုံး 7 ရက် ဝယ်ယူငွေစုစုပေါင်း (${currency === "MMK" ? "ကျပ်" : currency === "THB" ? "ဘတ်" : currency === "JPY" ? "ယန်း" : currency})`}>
        <defs>
          <linearGradient id={uid+"fill"} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#b29aed" stopOpacity=".65" className="dark:[stop-color:#a477fa] dark:[stop-opacity:.66]"/>
            <stop offset=".55" stopColor="#a5b8f5" stopOpacity=".45" className="dark:[stop-color:#493c98] dark:[stop-opacity:.37]"/>
            <stop offset="1" stopColor="#87baf2" stopOpacity=".18" className="dark:[stop-color:#256bcb] dark:[stop-opacity:.13]"/>
          </linearGradient>
          <linearGradient id={uid+"line"}><stop stopColor="#a99be5" className="dark:[stop-color:#b29aff]"/><stop offset="1" stopColor="#8175d8" className="dark:[stop-color:#c4a8ff]"/></linearGradient>
        </defs>
        {[0,1,2,3,4,5].map(i=>{
          const y=y1-(y1-y0)*i/5;
          return <g key={i}>
            <line x1={x0} x2={x1} y1={y} y2={y} stroke="var(--ph-chart-grid,var(--ph-border,#a7bad8))" strokeWidth=".55" opacity=".65"/>
            {(max > 0 || i===0) && <text x={x0-9} y={y+4} textAnchor="end" fill="var(--ph-ink,#101e37)" fontSize="11">{compact.format(step*i)}</text>}
          </g>;
        })}
        {points.map(p=><line key={p.date} x1={p.x} x2={p.x} y1={y0} y2={y1} stroke="var(--ph-chart-grid,var(--ph-border,#a7bad8))" strokeWidth=".55" opacity=".65"/>)}
        <motion.path d={fill} fill={`url(#${uid}fill)`} initial={reduce ? false : {opacity:0}} animate={{opacity:1}} transition={{duration:.45}}/>
        <motion.path d={line} fill="none" stroke={`url(#${uid}line)`} strokeWidth="1.8" strokeLinecap="round" className="dark:[filter:drop-shadow(0_0_4px_#a276ff)]" initial={reduce ? false : {pathLength:0}} animate={{pathLength:1}} transition={{duration:.7}}/>
        {max>0 && <><line x1={active.x} x2={active.x} y1={y0} y2={y1} stroke="#8f80d0" strokeDasharray="3 3" className="dark:[stroke:#b6c7e6]"/><circle cx={active.x} cy={active.y} r="5" fill="#a28ae6" stroke="#eff5ff" strokeWidth="2" className="dark:[fill:#aa83ff] dark:[stroke:#e8dcff] dark:[filter:drop-shadow(0_0_4px_#b291ff)]"/></>}
        {points.map(p=><rect key={p.date} x={p.x-25} width="50" y={y0} height={y1-y0} fill="transparent" onMouseEnter={()=>setPreview(p.date)} onClick={()=>onSelectDate(p.date)} className="cursor-pointer"/>)}
      </svg>
      {max===0 ? <div className="pointer-events-none absolute inset-0 grid place-items-center text-xs text-[color:var(--ph-muted,#455775)]">နောက်ဆုံး 7 ရက်အတွင်း ဝယ်ယူမှုမရှိပါ။</div> :
        <motion.div key={active.date} initial={reduce ? false : {opacity:0,y:3}} animate={{opacity:1,y:0}} className="pointer-events-none absolute right-1 top-0 min-w-[140px] rounded-lg border border-white/80 bg-[#eff5ff]/95 p-2 text-[11px] shadow-sm dark:border-[#40536f] dark:bg-[#142237]/95 dark:shadow-[0_6px_20px_#02071360]">
          <p className="font-semibold">{tooltipLabel.format(date(active.date))}</p>
          <div className="mt-1 flex items-center gap-2"><span className="size-2 rounded-full bg-[#ad9ded] dark:bg-[#b59af8]"/>ဝယ်ယူငွေ <b>{formatAmount(active.total)}</b></div>
        </motion.div>}
    </div>
    <div className="grid grid-cols-7 gap-0.5 pl-[12%]">
      {points.map(p=><button key={p.date} type="button" onMouseEnter={()=>setPreview(p.date)} onFocus={()=>setPreview(p.date)} onBlur={()=>setPreview(null)} onClick={()=>onSelectDate(p.date)}
        aria-pressed={selectedDate===p.date} aria-label={dateLabel.format(date(p.date))+": "+formatAmount(p.total)}
        className={`min-h-9 rounded-md text-[11px] font-medium ${active.date===p.date?"bg-blue-200/70 text-blue-900 dark:bg-[#203a5b] dark:text-[#f0f4fc]":"hover:bg-blue-100/60 dark:hover:bg-[#203a5b]/70"}`}>{dateLabel.format(date(p.date))}</button>)}
    </div>
  </div>;
}
