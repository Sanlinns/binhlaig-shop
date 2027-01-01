"use client";

import { useId, useState } from "react";
import { ChartNoAxesCombined, Clock3, CalendarDays, ChartSpline, ChartColumn } from "lucide-react";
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
  const [bars,setBars]=useState(false);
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
  const best=valid && daily.max>0 ? days.findIndex(d=>d.total===daily.max && d.total>0) : -1;

  const hours=day.hours;
  const validHours=Array.isArray(hours)&&hours.length===24&&hours.every(Number.isFinite);
  const hourly=scale(validHours?hours:[0]);
  const baseline=hourly.y(0)/H*100;
  const peak=validHours?Math.max(...hours):0;
  const strongest=peak>0?hours.indexOf(peak):null;
  const chosenHour=hour??strongest;
  const chooseDate=(date:string)=>{setDate(date);setHour(null);setHover(null);};

  return <section aria-label="ရောင်းအား ဇယား" className="min-w-0 rounded-2xl br-sales p-4 sm:p-5">
    <style>{trendStyles}</style>
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bl-selected text-bl-blue"><ChartNoAxesCombined size={21}/></span>
        <div><h2 className="font-semibold">နေ့စဉ်ရောင်းအား</h2><p className="text-xs text-bl-muted">ရက်အလိုက် ရောင်းရငွေ ပြောင်းလဲမှု</p></div>
      </div>
      <div className="br-tools">
        <span className="br-caption"><CalendarDays size={16}/>{days.length} ရက်</span>
        {valid && days.length>1 && <div role="group" aria-label="နေ့စဉ်ဇယားပုံစံ" className="br-tabs">
          <button type="button" aria-pressed={!bars} onClick={()=>setBars(false)}><ChartSpline size={17}/>Line</button>
          <button type="button" aria-pressed={bars} onClick={()=>setBars(true)}><ChartColumn size={17}/>Bar</button>
        </div>}
      </div>
    </header>

    <div className="my-4 flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-xs text-bl-muted">{day.date} · ရွေးချယ်ထားသောနေ့</p><p className="mt-1 text-[clamp(1.4rem,2.6vw,2.25rem)] font-bold tabular-nums">{money(day.total)}</p><p className="text-xs text-bl-muted">{day.count.toLocaleString("en-US")} ပြေစာ</p></div>
      {days.length>1 && valid && <div role="status" className="br-readout">
        <span>{activeDay.date} · {activeDay.count.toLocaleString("en-US")} ပြေစာ</span>
        <strong>{money(activeDay.total)}</strong>
      </div>}
    </div>

    {!valid?<p role="alert" className="rounded-xl bl-field p-4 text-sm text-bl-warning">နေ့စဉ် အချက်အလက် မပြည့်စုံပါ။</p>:days.length>1&&
      <div className="flex min-w-0 gap-2 sm:gap-3">
        <div aria-hidden="true" className="relative h-44 w-11 shrink-0 sm:h-56">
          {ticks.map((v,i)=><span key={i} className="absolute right-0 -translate-y-1/2 whitespace-nowrap text-[10px] text-bl-muted tabular-nums" style={{top:daily.y(v)/H*100+"%"}}>{compact.format(v/100)}</span>)}
        </div>
        <div className="min-w-0 flex-1 overflow-x-auto pb-1">
          <div style={{minWidth:Math.max(220,days.length*44)}}>
            <div className="br-plot relative h-44 sm:h-56">
              <svg aria-hidden="true" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
                <defs>
                  <linearGradient id={id+"-line"} gradientUnits="userSpaceOnUse" x1="0" x2={W} y1="0" y2="0">
                    <stop stopColor="var(--br-teal)"/><stop offset=".52" stopColor="var(--br-blue)"/><stop offset="1" stopColor="var(--br-purple)"/>
                  </linearGradient>
                  <linearGradient id={id+"-area"} x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="var(--br-teal)" stopOpacity=".34"/><stop offset="1" stopColor="var(--br-blue)" stopOpacity=".025"/>
                  </linearGradient>
                </defs>
                {ticks.map((v,i)=><line key={i} x1={0} x2={W} y1={daily.y(v)} y2={daily.y(v)} stroke="var(--br-rule)" strokeDasharray="4 5" vectorEffect="non-scaling-stroke"/>)}
                {daily.min<0 && <line x1={0} x2={W} y1={daily.y(0)} y2={daily.y(0)} stroke="var(--br-sub)" vectorEffect="non-scaling-stroke"/>}
                {bars ? pts.map((p,i)=>{
                  const width=W/days.length*.51;
                  const height=Math.abs(p.y-daily.y(0));
                  return <rect key={days[i].date} x={p.x-width/2} width={width} height={height}
                    y={Math.min(p.y,daily.y(0))} rx={Math.min(8,width/3,height/2)}
                    fill={"url(#"+id+"-line)"} opacity={i===active?1:.76}/>;
                }) : <>
                <motion.path key={days[0].date+days.length} d={area} fill={`url(#${id}-area)`} initial={reduced?false:{opacity:0}} animate={{opacity:1}} transition={{duration:reduced?0:.35}}/>
                <path d={line} fill="none" stroke="var(--br-blue)" strokeOpacity=".16" strokeWidth="7" vectorEffect="non-scaling-stroke" strokeLinecap="round"/>
                <path d={line} fill="none" stroke={"url(#"+id+"-line)"} strokeWidth="3.2" vectorEffect="non-scaling-stroke" strokeLinecap="round"/></>}
                {marker&&<line x1={marker.x} x2={marker.x} y1={TOP} y2={BASE} stroke="var(--br-blue)" strokeDasharray="4 4" vectorEffect="non-scaling-stroke"/>}
              </svg>
              {pts.map((p,i)=><span key={days[i].date} aria-hidden="true" className={"pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bl-surface bg-bl-blue "+(i===active?"size-3.5":"size-2.5")} style={{background:i===best?"var(--br-gold)":"var(--br-blue)",borderColor:"var(--br-paper)",boxShadow:i===active?"0 0 0 5px var(--br-wash)":undefined,left:p.x/W*100+"%",top:p.y/H*100+"%"}}/>)}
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
    {days.length>1 && valid && <div className="br-tools mt-3 justify-between">
      <span className="br-caption">နေ့ရက်ကို နှိပ်ပြီး နာရီအလိုက် ကြည့်ပါ။</span>
      {best>=0 && <button className="br-best" type="button" onClick={()=>chooseDate(days[best].date)}>အမြင့်ဆုံး · {days[best].date} · {money(days[best].total)}</button>}
    </div>}

    <div className="br-hours mt-5 border-t border-bl-border pt-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold"><Clock3 size={18} className="text-bl-violet"/> နာရီအလိုက် ရောင်းအား · {day.date}</h3>
        {validHours&&chosenHour!==null&&<span role="status" className="rounded-lg bl-field px-3 py-2 text-xs tabular-nums text-bl-violet">{hourLabel(chosenHour)} · {money(hours[chosenHour])}</span>}
      </header>
      {!validHours?<p role="alert" className="mt-3 rounded-xl bl-field p-4 text-sm text-bl-warning">နာရီအလိုက် အချက်အလက် မပြည့်စုံပါ။</p>:<>
        <div className="mt-5 overflow-x-auto pb-2">
          <div className="grid min-w-[750px] grid-cols-[repeat(24,minmax(0,1fr))] gap-1">
            {hours.map((v,i)=>{
              const valueY=hourly.y(v)/H*100;
              return <button type="button" key={i} aria-pressed={chosenHour===i} aria-label={hourLabel(i)+"၊ "+money(v)} title={hourLabel(i)+" · "+money(v)} onClick={()=>setHour(i)} className={"group min-w-0 rounded-lg text-xs hover:bg-bl-accent/45 focus-visible:outline-2 focus-visible:outline-bl-violet "+(chosenHour===i?"bg-bl-accent/40":"")}>
                <div className="relative h-32 border-b border-bl-border sm:h-40">
                  {hourly.min<0&&<span aria-hidden="true" className="absolute inset-x-0 border-t border-bl-border" style={{top:baseline+"%"}}/>}
                  <span aria-hidden="true" className="br-column absolute inset-x-[18%] transition-all duration-300 motion-reduce:transition-none"
                    data-peak={i===strongest} style={{top:Math.min(valueY,baseline)+"%",height:Math.abs(valueY-baseline)+"%"}}/>
                </div>
                <span className={"block py-2 text-[10px] tabular-nums "+(i===chosenHour?"font-semibold text-bl-violet":"text-bl-muted")}>{String(i).padStart(2,"0")}</span>
              </button>;
            })}
          </div>
        </div>
        {strongest!==null?<p className="br-best">ရောင်းအားအကောင်းဆုံး အချိန် <strong className="ml-2 text-bl-violet tabular-nums">{hourLabel(strongest)} · {money(peak)}</strong></p>:<p className="text-xs text-bl-muted">အပေါင်းတန်ဖိုးရှိသော နာရီအလိုက် ရောင်းရငွေ မရှိပါ။</p>}
      </>}
    </div>
  </section>;
}

const trendStyles = `
.br-sales {
  --br-paper:#fff; --br-base:#f2f7ff; --br-ink:#172944; --br-sub:#516380;
  --br-blue:#1854cb; --br-teal:#027f90; --br-purple:#7831be; --br-gold:#bd5800;
  --br-rule:#d4e0f2; --br-wash:#e2efff;
  color:var(--br-ink); border:1px solid var(--br-rule);
  background:radial-gradient(ellipse at 95% 0%,var(--br-wash),transparent 49%),linear-gradient(145deg,var(--br-paper),var(--br-base));
  box-shadow:0 12px 32px #10264b0d;
}
.dark .br-sales {
  --br-paper:#101d31; --br-base:#17253e; --br-ink:#f1f6ff; --br-sub:#b6c8e3;
  --br-blue:#76cfff; --br-teal:#43e4d3; --br-purple:#d4a4ff; --br-gold:#ffc254;
  --br-rule:#344966; --br-wash:#203c5c;
}
.br-sales .text-bl-muted,.br-sales .br-caption {color:var(--br-sub)}
.br-sales .text-bl-blue,.br-sales .br-readout strong {color:var(--br-blue)}
.br-sales .text-bl-violet {color:var(--br-purple)}
.br-sales .bl-selected {background:var(--br-wash)}
.br-sales .br-plot,.br-sales .br-tabs,.br-sales .br-readout,.br-sales .br-hours .bl-field {
  background:var(--br-paper);box-shadow:inset 0 0 0 1px var(--br-rule);border-radius:14px;
}
.br-sales .br-tools,.br-sales .br-tabs,.br-sales .br-tabs button,.br-sales .br-caption,.br-sales .br-best {
  display:flex;align-items:center;gap:7px;font-size:12px;line-height:1.8;
}
.br-sales .br-tools {flex-wrap:wrap;gap:12px}
.br-sales .br-tabs {padding:4px;gap:3px}
.br-sales .br-tabs button {padding:0 13px;min-height:38px;color:var(--br-sub);border-radius:10px;font-weight:600}
.br-sales .br-tabs button[aria-pressed=true] {color:var(--br-paper);background:var(--br-blue)}
.br-sales .br-readout {font-size:12px;color:var(--br-sub);padding:10px 16px;border-inline-start:4px solid var(--br-blue)}
.br-sales .br-readout strong {display:block;font-size:16px;font-variant-numeric:tabular-nums}
.br-sales .br-best {flex-wrap:wrap;color:var(--br-ink);min-height:40px;font-weight:500}
.br-sales .br-best:before {content:"";width:9px;height:9px;background:var(--br-gold);border-radius:50%}
.br-sales button {cursor:pointer}
.br-sales button:focus-visible {outline:2px solid var(--br-blue);outline-offset:-2px}
.br-sales .br-hours {border-color:var(--br-rule)}
.br-sales .br-column {border-radius:6px;background:linear-gradient(#9e64ee,#5a58d2);opacity:.8}
.br-sales .br-hours button[aria-pressed=true] {background:var(--br-wash);box-shadow:inset 0 -3px var(--br-purple)}
.br-sales .br-hours button:is(:hover,[aria-pressed=true]) .br-column {opacity:1;background:linear-gradient(#ed75c5,#8840cb)}
.br-sales .br-hours button .br-column[data-peak=true] {opacity:1;background:linear-gradient(#ffc153,#d46b08)}
`;
