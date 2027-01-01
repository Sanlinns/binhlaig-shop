import { Wallet, Banknote, Smartphone, Package } from "lucide-react";
import type { ShopReport } from "@/lib/reports/server";

const panel="min-w-0 rounded-2xl bl-surface-frame p-4 sm:p-5";
const palette=["var(--bl-blue)","var(--bl-violet)","var(--bl-success)","var(--bl-warning)","var(--bl-danger)","var(--bl-muted)"];
type Segment={name:string;total:number;color:string};
function ring(rows:Segment[]) {
  const total=rows.reduce((sum,row)=>sum+row.total,0);
  if(total<=0||rows.some(row=>!Number.isFinite(row.total)||row.total<0))return null;
  let end=0;
  return "conic-gradient("+rows.map(row=>{
    const start=end;end+=100*row.total/total;
    return row.color+" "+start+"% "+Math.min(100,end)+"%";
  }).join(",")+")";
}
function Ring({rows,label,value}:{rows:Segment[];label:string;value:string}) {
  const background=ring(rows);
  return <div className="relative mx-auto grid size-36 shrink-0 place-items-center sm:size-40">
    <div aria-hidden="true" className="absolute inset-0 rounded-full bg-bl-accent/60" style={background?{background}:undefined}/>
    <div className="relative grid size-[77%] place-content-center rounded-full border border-bl-border bg-bl-surface p-2 text-center">
      <span className="text-[10px] text-bl-muted">{label}</span><strong className="mt-1 break-words text-sm tabular-nums">{value}</strong>
    </div>
  </div>;
}
export default function Breakdown({data,money}:{data:ShopReport;money:(amount:number)=>string}) {
  const {total,cash,mobile,other,products}=data;
  const payments=[
    {name:"ငွေသား",total:cash,color:"var(--bl-success)",Icon:Banknote},
    {name:"မိုဘိုင်းငွေပေးချေမှု",total:mobile,color:"var(--bl-violet)",Icon:Smartphone},
    ...(other!==0?[{name:"အခြား",total:other,color:"var(--bl-warning)",Icon:Wallet}]:[]),
  ];
  const canShare=total>0&&payments.every(p=>p.total>=0&&Number.isFinite(p.total));
  const rows=products?.slice(0,5).map((p,i)=>({...p,color:palette[i]}))??[];
  if(products&&products.length>5)rows.push({name:"အခြား",total:products.slice(5).reduce((sum,p)=>sum+p.total,0),color:palette[5]});
  const sum=rows.reduce((s,p)=>s+p.total,0);
  const canRank=sum>0&&rows.every(p=>p.total>=0&&Number.isFinite(p.total));
  return <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
    <section className={panel}>
      <header className="flex items-center gap-2"><span className="grid size-9 shrink-0 place-items-center rounded-xl bl-selected text-bl-blue"><Wallet size={19}/></span><h2 className="font-semibold">ငွေပေးချေမှု အချိုးအစား</h2></header>
      <div className="mt-5 grid items-center gap-4 sm:grid-cols-[auto_minmax(0,1fr)]">
        <Ring rows={payments} label="ငွေသား" value={canShare?(cash/total*100).toFixed(1)+"%":"—"}/>
        <dl className="min-w-0 divide-y divide-bl-border">
          {payments.map(({name,total:amount,color,Icon})=><div key={name} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <dt className="flex items-center gap-2 text-xs text-bl-muted"><Icon size={17} style={{color}}/>{name}</dt>
            <dd className="text-right text-sm font-semibold tabular-nums">{money(amount)}{canShare&&<span className="block text-xs font-normal text-bl-muted">{(amount/total*100).toFixed(1)}%</span>}</dd>
          </div>)}
        </dl>
      </div>
      <div className="mt-4 flex flex-wrap justify-between gap-2 border-t border-bl-border pt-3 text-sm"><span className="text-bl-muted">စုစုပေါင်း</span><strong className="tabular-nums text-bl-blue">{money(total)}</strong></div>
    </section>

    <section className={panel}>
      <header className="flex items-center gap-2"><span className="grid size-9 shrink-0 place-items-center rounded-xl bl-selected text-bl-violet"><Package size={19}/></span><h2 className="font-semibold">ပစ္စည်းအလိုက် ရောင်းရငွေ</h2></header>
      <p className="mt-2 text-xs leading-relaxed text-bl-muted">ပြေစာရှိ ပစ္စည်းတစ်ကြောင်းချင်း၏ တန်ဖိုးအလိုက် တွက်ချက်ထားသည်။</p>
      {!products?<p role="status" className="mt-4 rounded-xl bl-field p-4 text-sm text-bl-muted">ပစ္စည်းအသေးစိတ် အချက်အလက် မပြည့်စုံပါ။</p>:!rows.length?<p className="mt-4 rounded-xl bl-field p-4 text-sm text-bl-muted">ပစ္စည်းရောင်းအား မရှိသေးပါ။</p>:
        <div className="mt-4 space-y-3">
          {rows.map((row,i)=><div key={i} className="min-w-0">
            <div className="flex items-start justify-between gap-2 text-xs sm:text-sm">
              <span className="flex min-w-0 items-start gap-2"><span className="mt-1.5 size-2 shrink-0 rounded-full" style={{background:row.color}}/><span className="break-words">{row.name}</span></span><strong className="shrink-0 tabular-nums">{money(row.total)}</strong>
            </div>
            {canRank&&<div aria-hidden="true" className="mt-1.5 h-2 overflow-hidden rounded-full bg-bl-accent/60"><div className="h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none" style={{background:row.color,width:(row.total/sum*100)+"%"}}/></div>}
          </div>)}
        </div>}
      {products&&rows.length>0&&<div className="mt-4 flex flex-wrap justify-between gap-2 border-t border-bl-border pt-3 text-sm"><span className="text-bl-muted">ပစ္စည်းတန်ဖိုး စုစုပေါင်း</span><strong className="tabular-nums text-bl-ink">{money(sum)}</strong></div>}
    </section>
  </div>;
}
