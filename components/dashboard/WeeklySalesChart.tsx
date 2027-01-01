"use client";

import { useId, useState } from "react";
import { ArrowLeft, CalendarDays, Clock3, ChartNoAxesCombined, TrendingUp } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useMoneyFormatter } from "@/components/currency/CurrencyProvider";
import type { WeeklySalesPoint, HourlySalesPoint } from "@/lib/dashboard/types";

interface Props {
  data: WeeklySalesPoint[];
  hourly: HourlySalesPoint[];
  today: string;
}
type ChartPoint = {
  key: string; label: string; detail: string; revenue: number; date?: string; hour?: number; transactions?: number;
};

const W=1000, H=250, TOP=12, BOTTOM=H-12;
const compact=new Intl.NumberFormat("en-US",{notation:"compact",maximumFractionDigits:1});
const hourLabel=(hour:number)=>String(hour).padStart(2,"0")+":00";
function dateLabel(date:string) {
  const parsed=new Date(date+"T00:00:00Z");
  return Number.isNaN(parsed.getTime())?date:new Intl.DateTimeFormat("en-GB",{day:"2-digit",month:"short",year:"numeric",timeZone:"UTC"}).format(parsed);
}

// Each curve stays between the two actual adjacent data points; it cannot
// introduce an artificial peak or a negative dip between zero-valued points.
function makePath(points:{x:number;y:number}[]) {
  if(!points.length) return "";
  let path="M "+points[0].x+" "+points[0].y;
  for(let i=1;i<points.length;i++){
    const a=points[i-1], b=points[i], mid=(a.x+b.x)/2;
    path+=" C "+mid+" "+a.y+", "+mid+" "+b.y+", "+b.x+" "+b.y;
  }
  return path;
}

export default function WeeklySalesChart({data,hourly,today}:Props) {
  const {config:currency,formatMoney}=useMoneyFormatter();
  const id=useId().replace(/[^a-zA-Z0-9_-]/g,"");
  const reduced=useReducedMotion();
  const [selectedDate,setSelectedDate]=useState<string|null>(null);
  const [selectedHour,setSelectedHour]=useState<number|null>(null);
  const [hoverKey,setHoverKey]=useState<string|null>(null);

  const selectedDay=data.find(d=>d.date===selectedDate);
  const hourlyMode=!!selectedDay;
  const activeHourly=selectedDay && Array.isArray(selectedDay.hourly) && selectedDay.hourly.length===24
    ? selectedDay.hourly
    : selectedDay?.date===today && Array.isArray(hourly) && hourly.length===24
      ? hourly : [];
  const points:ChartPoint[]=hourlyMode
    ? activeHourly.map(p=>({key:String(p.hour),label:hourLabel(p.hour),detail:hourLabel(p.hour)+" – "+hourLabel(p.hour+1),revenue:p.revenue,hour:p.hour,transactions:p.transactions}))
    : data.map(p=>({key:p.date,label:p.date===today?"ယနေ့":p.date.slice(5).replace("-","/"),detail:dateLabel(p.date),revenue:p.revenue,date:p.date}));

  const missingHourly=hourlyMode && activeHourly.length!==24;
  const invalid=points.some(p=>!Number.isFinite(p.revenue));
  const drawable=points.length>0 && !missingHourly && !invalid;
  const weeklyRevenue=data.reduce((sum,p)=>sum+p.revenue,0);
  const total=hourlyMode?selectedDay.revenue:weeklyRevenue;
  const best=hourlyMode?points.reduce<ChartPoint|undefined>((previous,p)=>!previous||p.revenue>previous.revenue?p:previous,undefined):undefined;
  const peak=best&&best.revenue>0?best:undefined;
  const active=points.find(p=>p.key===hoverKey)
    ?? (hourlyMode?points.find(p=>p.hour===selectedHour)??peak:points.find(p=>p.date===today))
    ?? points[points.length-1];

  // A signed scale also correctly represents return/refund amounts if the API reports them.
  const values=drawable?points.map(p=>p.revenue):[0];
  const min=Math.min(0,...values);
  const rawMax=Math.max(0,...values);
  const max=rawMax===min?min+1:rawMax;
  const span=max-min;
  const y=(value:number)=>BOTTOM-(value-min)/span*(BOTTOM-TOP);
  const coordinates=drawable?points.map((p,i)=>({x:(i+.5)/points.length*W,y:y(p.revenue)})):[];
  const line=makePath(coordinates);
  const area=coordinates.length>1?line+" L "+coordinates[coordinates.length-1].x+" "+y(0)+" L "+coordinates[0].x+" "+y(0)+" Z":"";
  const activeIndex=active?points.findIndex(p=>p.key===active.key):-1;
  const marker=activeIndex>=0?coordinates[activeIndex]:undefined;
  const ticks=Array.from({length:5},(_,i)=>max-span*i/4);
  const accent=hourlyMode?"var(--bl-violet)":"var(--bl-blue)";

  function openDate(date:string) {
    if(!data.some(p=>p.date===date)) return;
    setSelectedDate(date);setSelectedHour(null);setHoverKey(null);
  }
  function backToWeekly() {
    setSelectedDate(null);setSelectedHour(null);setHoverKey(null);
  }
  function choose(point:ChartPoint) {
    if(hourlyMode && point.hour!==undefined) setSelectedHour(point.hour);
    else if(point.date) openDate(point.date);
  }

  return (
    <section className="min-w-0 rounded-2xl bl-surface-frame p-4 sm:p-5" aria-label="ရောင်းအားဇယား">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {hourlyMode?<button type="button" aria-label="၇ ရက်စာရင်းသို့ ပြန်သွားရန်" onClick={backToWeekly} className="grid size-10 shrink-0 place-items-center rounded-xl bl-field hover:bg-bl-accent focus-visible:outline-2 focus-visible:outline-bl-blue"><ArrowLeft size={19}/></button>
          :<span className="grid size-10 shrink-0 place-items-center rounded-xl bl-selected text-bl-blue"><ChartNoAxesCombined size={21}/></span>}
          <div className="min-w-0"><h2 className="font-semibold leading-relaxed">{hourlyMode?"နာရီအလိုက် ရောင်းအား":"နောက်ဆုံး ၇ ရက် ရောင်းအား"}</h2><p className="text-xs text-bl-muted">{selectedDay?dateLabel(selectedDay.date):"နေ့ရက်အလိုက် အရောင်းစာရင်း"}</p></div>
        </div>
        <div role="group" aria-label="ရောင်းအားကာလ" className="flex items-center gap-1 rounded-xl bl-field p-1">
          <button type="button" aria-pressed={!hourlyMode} onClick={backToWeekly} className={"flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium "+(!hourlyMode?"bl-selected text-bl-blue":"text-bl-muted hover:bg-bl-accent")}><CalendarDays size={15}/> ၇ ရက်</button>
          <button type="button" aria-pressed={selectedDay?.date===today} disabled={!data.some(p=>p.date===today)} onClick={()=>openDate(today)} className={"flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium disabled:opacity-40 "+(selectedDay?.date===today?"bl-selected text-bl-blue":"text-bl-muted hover:bg-bl-accent")}><Clock3 size={15}/> ယနေ့</button>
        </div>
      </header>
      <div className="my-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0"><p className="text-xs text-bl-muted">{hourlyMode?"ရွေးထားသောနေ့ ရောင်းရငွေ":"၇ ရက် စုစုပေါင်းရောင်းရငွေ"}</p>
          <p className="mt-1 break-words text-[clamp(1.4rem,2.7vw,2.3rem)] font-bold tabular-nums text-bl-ink">{Number.isFinite(total)?formatMoney(total):"—"}</p>
        </div>
        {!hourlyMode&&<button type="button" disabled={!data.some(p=>p.date===today)} onClick={()=>openDate(today)} className="rounded-xl bl-selected px-4 py-2 text-left hover:brightness-95 disabled:opacity-40">
          <span className="block text-xs text-bl-muted">ယနေ့ ရောင်းရငွေ</span>
          <strong className="mt-1 block text-sm font-semibold tabular-nums text-bl-blue">{formatMoney(data.find(p=>p.date===today)?.revenue??0)}</strong>
        </button>}
      </div>

      {drawable&&active&&<div aria-live="polite" className="mb-4 flex min-h-12 flex-wrap items-center justify-between gap-2 rounded-xl bl-field px-3 py-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-bl-muted"><span aria-hidden="true" className="size-2 rounded-full" style={{background:accent}}/><span>{active.detail}</span>{hourlyMode&&<span>· {active.transactions??0} ပြေစာ</span>}</div>
        <p className="text-sm font-semibold tabular-nums" style={{color:accent}}>{formatMoney(active.revenue)}</p>
      </div>}

      {missingHourly||invalid?<div role="alert" className="grid h-56 place-content-center rounded-xl bl-field p-4 text-center text-sm text-bl-warning">ရွေးချယ်ထားသော အရောင်းအချက်အလက် မပြည့်စုံသေးပါ။</div>
      :!drawable?<div className="grid h-56 place-content-center rounded-xl bl-field p-4 text-sm text-bl-muted">အရောင်းစာရင်း မရှိသေးပါ။</div>
      :<div className="flex min-w-0 gap-2 sm:gap-3">
        <div className="relative h-52 w-11 shrink-0 sm:h-64" aria-hidden="true">
          {ticks.map((tick,i)=><span key={i} className="absolute right-0 -translate-y-1/2 whitespace-nowrap text-[10px] tabular-nums text-bl-muted" style={{top:y(tick)/H*100+"%"}}>{compact.format(tick)}</span>)}
        </div>
        <div className="min-w-0 flex-1 overflow-x-auto pb-1">
          <div className={hourlyMode?"min-w-[520px]":"min-w-[255px]"}>
            <div className="relative h-52 w-full sm:h-64">
              <svg aria-hidden="true" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
                <defs>
                  <linearGradient id={id+"-area"} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={accent} stopOpacity={.34}/>
                    <stop offset="100%" stopColor={accent} stopOpacity={.035}/>
                  </linearGradient>
                </defs>
                {ticks.map((tick,i)=><line key={i} x1={0} x2={W} y1={y(tick)} y2={y(tick)} stroke="var(--bl-border)" strokeWidth="1" vectorEffect="non-scaling-stroke" strokeDasharray="4 5"/>)}
                {min<0&&<line x1={0} x2={W} y1={y(0)} y2={y(0)} stroke="var(--bl-muted)" strokeWidth="1" vectorEffect="non-scaling-stroke"/>}
                <motion.path key={hourlyMode?"hourly-area":"weekly-area"} d={area} fill={`url(#${id}-area)`} initial={reduced?false:{opacity:0}} animate={{opacity:1}} transition={{duration:reduced?0:.35}}/>
                <path d={line} fill="none" stroke={accent} strokeOpacity={.18} strokeWidth="7" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round"/>
                <path d={line} fill="none" stroke={accent} strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round"/>
                {marker&&<line x1={marker.x} x2={marker.x} y1={TOP} y2={BOTTOM} stroke={accent} strokeWidth="1" strokeOpacity=".8" strokeDasharray="4 4" vectorEffect="non-scaling-stroke"/>}
              </svg>
              {coordinates.map((p,i)=><span key={points[i].key} aria-hidden="true" className={"pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bl-surface "+(activeIndex===i?"size-3.5 shadow-bl-glass":"size-2.5")} style={{left:p.x/W*100+"%",top:p.y/H*100+"%",background:accent,opacity:activeIndex===i?1:.7}}/>)}
              <div className="absolute inset-0 grid" style={{gridTemplateColumns:`repeat(${points.length},minmax(0,1fr))`}}>
                {points.map(point=><button type="button" key={point.key}
                  aria-label={point.detail+"၊ "+formatMoney(point.revenue)+(hourlyMode?"":"၊ နာရီအလိုက် ကြည့်ရန်")}
                  aria-pressed={hourlyMode?selectedHour===point.hour:undefined}
                  title={point.detail+" · "+formatMoney(point.revenue)}
                  onClick={()=>choose(point)} onMouseEnter={()=>setHoverKey(point.key)} onMouseLeave={()=>setHoverKey(null)}
                  onFocus={()=>setHoverKey(point.key)} onBlur={()=>setHoverKey(null)}
                  className="min-w-0 rounded-lg hover:bg-bl-blue/5 focus-visible:outline-2 focus-visible:outline-bl-blue touch-manipulation"/>)}
              </div>
            </div>
            <div aria-hidden="true" className="mt-1 grid" style={{gridTemplateColumns:`repeat(${points.length},minmax(0,1fr))`}}>
              {points.map((point,i)=><div key={point.key} className={"min-w-0 py-1 text-center text-[10px] tabular-nums "+(activeIndex===i?"font-semibold text-bl-blue":"text-bl-muted")}>{!hourlyMode||i%4===0||i===points.length-1?<span className="whitespace-nowrap">{point.label}</span>:null}</div>)}
            </div>
          </div>
        </div>
      </div>}

      {hourlyMode&&drawable&&<div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bl-selected p-3 text-sm"><div className="flex items-center gap-2"><TrendingUp size={20} className="text-bl-blue"/><div><p className="text-xs text-bl-muted">ရောင်းအားအကောင်းဆုံး အချိန်</p><p className="mt-1 font-semibold">{peak?peak.detail:"အရောင်းစာရင်း မရှိသေးပါ"}</p></div></div><strong className="tabular-nums text-bl-blue">{formatMoney(peak?.revenue??0)}</strong></div>}
      <footer className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-bl-border pt-3 text-xs text-bl-muted">
        <span>{hourlyMode?"နာရီတစ်ခုကို နှိပ်ပြီး ရောင်းရငွေ ကြည့်ပါ။":"နေ့ရက်တစ်ခုကို နှိပ်ပြီး နာရီအလိုက် ကြည့်ပါ။"}</span><span>{currency.currencyCode}</span>
      </footer>
    </section>
  );
}
