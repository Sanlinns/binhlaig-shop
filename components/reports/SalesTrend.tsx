"use client";

import { useId, useState } from "react";
import { ChartNoAxesCombined, Clock3, CalendarDays } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { ShopReport } from "@/lib/reports/server";

const W=1000, H=220, TOP=12, BASE=208;
const compact=new Intl.NumberFormat("en-US",{notation:"compact",maximumFractionDigits:1});
const hourLabel=(h:number)=>String(h).padStart(2,"0")+":00";
function scale(values:number[]) {
  const min=Math.min(0,...values), rawMax=Math.max(0,...values);
  const max=rawMax===min?min+100:rawMax;
  return {min,max,y:(v:number)=>BASE-(v-min)/(max-min)*(BASE-TOP)};
}
function curve(points:{x:number;y:number}[]) {
  if(!points.length) return "";
  let d="M"+points[0].x+","+points[0].y;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],m=(a.x+b.x)/2;
    d+=" C"+m+","+a.y+" "+m+","+b.y+" "+b.x+","+b.y;
  }
  return d;
}

export default function SalesTrend({days,money}:{days:ShopReport["days"];money:(amount:number)=>string}) {
  const id=useId().replace(/[^a-zA-Z0-9_-]/g,"");
  const reduced=useReducedMotion();
  const [date,setDate]=useState<string|null>(null);
  const [hour,setHour]=useState<number|null>(null);
  const [hover,setHover]=useState<string|null>(null);
  const day=days.find(d=>d.date===date)??days[days.length-1];
  if(!day) return <section className="rounded-2xl bl-surface-frame p-5 text-sm text-bl-muted">အရောင်းစာရင်း မရှိသေးပါ။</section>;

  const valid=days.every(d=>Number.isFinite(d.total));
  const daily=scale(valid?days.map(d=>d.total):[0]);
  const pts=valid?days.map((d,i)=>({x:(i+.5)*W/days.length,y:daily.y(d.total)})):[];
  const line=curve(pts);
  const area=pts.length>1?line+" L"+pts.at(-1)!.x+","+daily.y(0)+" L"+pts[0].x+","+daily.y(0)+" Z":"";
  const active=days.findIndex(d=>d.date===(hover??day.date));
  const activeDay=days[active]??day;
  const marker=pts[active];
  const ticks=Array.from({length:5},(_,i)=>daily.max-(daily.max-daily.min)*i/4);

  const hours=day.hours;
  const validHours=Array.isArray(hours)&&hours.length===24&&hours.every(Number.isFinite);
  const hourly=scale(validHours?hours:[0]);
  const baseline=hourly.y(0)/H*100;
  const peak=validHours?Math.max(...hours):0;
  const strongest=peak>0?hours.indexOf(peak):null;
  const chosenHour=hour??strongest;
  const chooseDate=(date:string)=>{setDate(date);setHour(null);setHover(null);};

  return <section aria-label="ရောင်းအား ဇယား" className="min-w-0 rounded-2xl bl-surface-frame p-4 sm:p-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bl-selected text-bl-blue"><ChartNoAxesCombined size={21}/></span>
        <div><h2 className="font-semibold">နေ့စဉ်ရောင်းအား</h2><p className="text-xs text-bl-muted">ရက်အလိုက် ရောင်းရငွေ ပြောင်းလဲမှု</p></div>
      </div>
      <div className="flex items-center gap-2 rounded-xl bl-field px-3 py-2 text-xs text-bl-muted"><CalendarDays size={16}/>{days.length} ရက်</div>
    </header>

    <div className="my-4 flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-xs text-bl-muted">{day.date} · ရွေးချယ်ထားသောနေ့</p><p className="mt-1 text-[clamp(1.4rem,2.6vw,2.25rem)] font-bold tabular-nums">{money(day.total)}</p><p className="text-xs text-bl-muted">{day.count.toLocaleString("en-US")} ပြေစာ</p></div>
      <div role="status" className="rounded-xl bl-selected px-4 py-3 text-sm"><p className="text-xs text-bl-muted">{activeDay.date}</p><p className="mt-1 font-semibold tabular-nums text-bl-blue">{money(activeDay.total)}</p></div>
    </div>

    {!valid?<p role="alert" className="rounded-xl bl-field p-4 text-sm text-bl-warning">နေ့စဉ် အချက်အလက် မပြည့်စုံပါ။</p>:days.length>1&&
      <div className="flex min-w-0 gap-2 sm:gap-3">
        <div aria-hidden="true" className="relative h-44 w-11 shrink-0 sm:h-56">
          {ticks.map((v,i)=><span key={i} className="absolute right-0 -translate-y-1/2 whitespace-nowrap text-[10px] text-bl-muted tabular-nums" style={{top:daily.y(v)/H*100+"%"}}>{compact.format(v/100)}</span>)}
        </div>
        <div className="min-w-0 flex-1 overflow-x-auto pb-1">
          <div style={{minWidth:Math.max(220,days.length*38)}}>
            <div className="relative h-44 sm:h-56">
              <svg aria-hidden="true" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
                <defs><linearGradient id={id+"-area"} x1="0" y1="0" x2="0" y2="1"><stop stopColor="var(--bl-blue)" stopOpacity=".35"/><stop offset="100%" stopColor="var(--bl-blue)" stopOpacity=".035"/></linearGradient></defs>
                {ticks.map((v,i)=><line key={i} x1={0} x2={W} y1={daily.y(v)} y2={daily.y(v)} stroke="var(--bl-border)" strokeDasharray="4 5" vectorEffect="non-scaling-stroke"/>)}
                <motion.path key={days[0].date+days.length} d={area} fill={`url(#${id}-area)`} initial={reduced?false:{opacity:0}} animate={{opacity:1}} transition={{duration:reduced?0:.35}}/>
                <path d={line} fill="none" stroke="var(--bl-blue)" strokeOpacity=".16" strokeWidth="7" vectorEffect="non-scaling-stroke" strokeLinecap="round"/>
                <path d={line} fill="none" stroke="var(--bl-blue)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinecap="round"/>
                {marker&&<line x1={marker.x} x2={marker.x} y1={TOP} y2={BASE} stroke="var(--bl-blue)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke"/>}
              </svg>
              {pts.map((p,i)=><span key={days[i].date} aria-hidden="true" className={"pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bl-surface bg-bl-blue "+(i===active?"size-3.5":"size-2.5")} style={{left:p.x/W*100+"%",top:p.y/H*100+"%"}}/>)}
              <div className="absolute inset-0 grid" style={{gridTemplateColumns:`repeat(${days.length},minmax(0,1fr))`}}>
                {days.map(d=><button type="button" key={d.date} aria-pressed={d.date===day.date} aria-label={d.date+"၊ "+money(d.total)+"၊ နာရီအလိုက် ကြည့်ရန်"} title={d.date+" · "+money(d.total)} onClick={()=>chooseDate(d.date)} onMouseEnter={()=>setHover(d.date)} onMouseLeave={()=>setHover(null)} onFocus={()=>setHover(d.date)} onBlur={()=>setHover(null)} className="min-w-0 rounded-lg hover:bg-bl-blue/5 focus-visible:outline-2 focus-visible:outline-bl-blue touch-manipulation"/>)}
              </div>
            </div>
            <div aria-hidden="true" className="mt-1 grid gap-0" style={{gridTemplateColumns:`repeat(${days.length},minmax(0,1fr))`}}>
              {days.map(d=><span key={d.date} className={"whitespace-nowrap text-center text-[10px] tabular-nums "+(d.date===day.date?"font-semibold text-bl-blue":"text-bl-muted")}>{d.date.slice(5).replace("-","/")}</span>)}
            </div>
          </div>
        </div>
      </div>}
    {days.length>1&&<p className="mt-2 text-xs text-bl-muted">ဇယားမှ နေ့ရက်တစ်ခုကို နှိပ်ပြီး နာရီအလိုက် ရောင်းအားကို ကြည့်နိုင်ပါသည်။</p>}

    <div className="mt-5 border-t border-bl-border pt-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold"><Clock3 size={18} className="text-bl-violet"/> နာရီအလိုက် ရောင်းအား · {day.date}</h3>
        {validHours&&chosenHour!==null&&<span role="status" className="rounded-lg bl-field px-3 py-2 text-xs tabular-nums text-bl-violet">{hourLabel(chosenHour)} · {money(hours[chosenHour])}</span>}
      </header>
      {!validHours?<p role="alert" className="mt-3 rounded-xl bl-field p-4 text-sm text-bl-warning">နာရီအလိုက် အချက်အလက် မပြည့်စုံပါ။</p>:<>
        <div className="mt-5 overflow-x-auto pb-2">
          <div className="grid min-w-[750px] grid-cols-[repeat(24,minmax(0,1fr))] gap-1">
            {hours.map((v,i)=>{
              const valueY=hourly.y(v)/H*100;
              return <button type="button" key={i} aria-pressed={hour===i} aria-label={hourLabel(i)+"၊ "+money(v)} title={hourLabel(i)+" · "+money(v)} onClick={()=>setHour(i)} className={"group min-w-0 rounded-lg text-xs hover:bg-bl-accent/45 focus-visible:outline-2 focus-visible:outline-bl-violet "+(hour===i?"bg-bl-accent/40":"")}>
                <div className="relative h-32 border-b border-bl-border sm:h-40">
                  {hourly.min<0&&<span aria-hidden="true" className="absolute inset-x-0 border-t border-bl-border" style={{top:baseline+"%"}}/>}
                  <span aria-hidden="true" className={"absolute inset-x-[18%] rounded-sm transition-all duration-300 motion-reduce:transition-none "+(i===chosenHour?"bg-bl-violet":"bg-bl-blue/65")} style={{top:Math.min(valueY,baseline)+"%",height:Math.abs(valueY-baseline)+"%"}}/>
                </div>
                <span className={"block py-2 text-[10px] tabular-nums "+(i===chosenHour?"font-semibold text-bl-violet":"text-bl-muted")}>{String(i).padStart(2,"0")}</span>
              </button>;
            })}
          </div>
        </div>
        {strongest!==null?<p className="text-xs text-bl-muted">ရောင်းအားအကောင်းဆုံး အချိန် <strong className="ml-2 text-bl-violet tabular-nums">{hourLabel(strongest)} · {money(peak)}</strong></p>:<p className="text-xs text-bl-muted">အပေါင်းတန်ဖိုးရှိသော နာရီအလိုက် ရောင်းရငွေ မရှိပါ။</p>}
      </>}
    </div>
  </section>;
}
