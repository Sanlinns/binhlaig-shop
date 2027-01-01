"use client";

import Link from "next/link";
import { CalendarDays, Wallet, Banknote, Smartphone, ReceiptText, RefreshCw, Users, AlertCircle, ArrowUpRight } from "lucide-react";
import type { ShopReport } from "@/lib/reports/server";
import SalesTrend from "./SalesTrend";
import Breakdown from "./Breakdown";
import StockSpectrum from "./StockSpectrum";

const panel = "min-w-0 rounded-2xl bl-surface-frame p-4 sm:p-5";
const control = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-bl-blue";
const number = (n: number) => n.toLocaleString("en-US");

export default function ShopReports({ data, busy, refresh }: { data: ShopReport; busy: boolean; refresh: () => void }) {
  const { currency: c, days, total, count, cash, mobile, other } = data;
  // Report totals already use hundredths, including MMK. Keep the API contract.
  const format = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: c.currencyDecimalDigits, maximumFractionDigits: c.currencyDecimalDigits,
  });
  const money = (amount: number) => c.currencyPosition === "BEFORE"
    ? c.currencySymbol + format.format(amount / 100)
    : format.format(amount / 100) + " " + c.currencySymbol;
  const end = days[days.length - 1].date;
  const checked = new Date(data.checkedAt);
  const checkedTime = Number.isNaN(checked.getTime()) ? "—" : checked.toLocaleTimeString("en-GB", { timeZone: c.timezone, hour: "2-digit", minute: "2-digit" });
  const cards = [
    {label:"စုစုပေါင်း ရောင်းရငွေ", value:money(total), Icon:Wallet, color:"text-bl-blue", featured:true},
    {label:"ငွေသား", value:money(cash), Icon:Banknote, color:"text-bl-success"},
    {label:"မိုဘိုင်းငွေပေးချေမှု", value:money(mobile), Icon:Smartphone, color:"text-bl-violet"},
    {label:"ပြေစာ စုစုပေါင်း", value:number(count)+" ခု", Icon:ReceiptText, color:"text-bl-warning"},
  ];

  return (
    <section lang="my" className="mx-auto flex w-full min-w-0 max-w-[1840px] flex-col gap-4 text-bl-ink sm:gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[clamp(1.5rem,2.6vw,2.5rem)] font-bold leading-relaxed tracking-tight">{data.scope === "SHOP" ? "ဆိုင်အရောင်း အစီရင်ခံစာ" : "ကျွန်ုပ်၏ အရောင်းအစီရင်ခံစာ"}</h1>
          <p className="mt-1 text-sm text-bl-muted">{days[0].date} — {end} · {c.currencyCode}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span role="status" className="flex items-center gap-2 rounded-xl bl-field px-3 py-2 text-xs text-bl-muted">
            <span className={"size-2 rounded-full "+(busy?"bg-bl-blue motion-safe:animate-pulse":"bg-bl-success")}/>
            {busy ? "ပြန်လည်ရယူနေပါသည်…" : "စစ်ဆေးချိန် " + checkedTime}
          </span>
          <button type="button" onClick={refresh} disabled={busy} className={control+" bl-field hover:bg-bl-accent disabled:opacity-50"} aria-label="အစီရင်ခံစာ ပြန်လည်ရယူရန်">
            <RefreshCw size={17} className={busy?"motion-safe:animate-spin":""}/> ပြန်လည်ရယူရန်
          </button>
          <Link href="/dashboard/sales" className={control+" bl-action hover:brightness-95"}><ReceiptText size={18}/> ပြေစာစာရင်း <ArrowUpRight size={16}/></Link>
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bl-panel p-3">
        <nav aria-label="အစီရင်ခံစာ ကာလ" className="flex flex-wrap gap-1 rounded-xl bl-field p-1">
          {[1,7,15,30].map(n => <Link key={n} href={"/dashboard/reports?days="+n+(n===1 || end===data.today?"":"&end="+encodeURIComponent(end))}
            aria-current={n===days.length&&(n!==1||end===data.today)?"page":undefined}
            className={control+" "+(n===days.length&&(n!==1||end===data.today)?"bl-selected text-bl-blue":"text-bl-muted hover:bg-bl-accent")}>{n===1?"ယနေ့":n+" ရက်"}</Link>)}
        </nav>
        <form action="/dashboard/reports" className="flex min-w-0 flex-wrap items-end gap-2 text-sm">
          <input type="hidden" name="days" value={days.length}/>
          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-xs text-bl-muted">နောက်ဆုံးရက်</span>
            <span className="flex min-h-11 items-center gap-2 rounded-xl bl-field px-3"><CalendarDays size={17} className="shrink-0 text-bl-blue"/>
              <input type="date" name="end" key={end} defaultValue={end} max={data.today} required className="min-w-0 bg-transparent text-bl-ink outline-none focus-visible:outline-2 focus-visible:outline-bl-blue"/>
            </span>
          </label>
          <button type="submit" className={control+" bl-action hover:brightness-95"}>ကြည့်ရန်</button>
        </form>
      </div>

      {!count && <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-bl-border bg-bl-accent/30 p-3 text-sm text-bl-muted">
        <span>ရွေးချယ်ထားသော ကာလတွင် အရောင်းစာရင်း မရှိသေးပါ။</span>
        {data.latest && <Link className="font-medium text-bl-blue hover:underline" href={"/dashboard/reports?days=7&end="+encodeURIComponent(data.latest)}>နောက်ဆုံးရောင်းခဲ့သော {data.latest} အထိ ကြည့်ရန်</Link>}
      </div>}
      {data.skipped>0 && <p role="alert" className="flex items-start gap-2 rounded-xl border border-bl-border bg-bl-warning/10 p-3 text-sm text-bl-warning"><AlertCircle size={19} className="shrink-0"/> ရက်စွဲမမှန်သော သို့မဟုတ် ငွေကြေးမတူသော ပြေစာ {number(data.skipped)} ခု ချန်ထားသည်။</p>}

      <section aria-label="အစီရင်ခံစာ အနှစ်ချုပ်" className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(({label,value,Icon,color,featured})=><div key={label} className={panel+" relative isolate overflow-hidden"}>
          {featured&&<div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 -z-10 size-40 rounded-full bg-bl-blue/20 blur-2xl"/>}
          <span className={"grid size-10 place-items-center rounded-xl bl-selected "+color}><Icon size={20} strokeWidth={1.8}/></span>
          <p className="mt-3 text-xs font-medium leading-relaxed text-bl-muted sm:text-sm">{label}</p>
          <p className={"mt-1 break-words text-[clamp(1.05rem,2vw,2rem)] font-bold leading-relaxed tracking-tight tabular-nums "+(featured?"text-bl-blue":"text-bl-ink")}>{value}</p>
        </div>)}
      </section>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-bl-border bg-bl-accent/20 px-4 py-3 text-xs text-bl-muted sm:text-sm">
        <span>တစ်ပြေစာ ပျမ်းမျှ <strong className="ml-2 tabular-nums text-bl-ink">{count?money(total/count):"—"}</strong></span>
        {other!==0&&<span>အခြားငွေပေးချေမှု <strong className="tabular-nums text-bl-ink">{money(other)}</strong></span>}
        <span>API မှ ရရှိသော ပြေစာ {number(data.received)} ခု</span>
      </div>

      <SalesTrend days={days} money={money}/>
      <Breakdown data={data} money={money}/>

      {data.scope==="SHOP"&&<div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <StockSpectrum rows={data.inventory}/>
        <section className={panel}>
          <header className="mb-4 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-semibold"><Users size={19} className="text-bl-blue"/> ဝန်ထမ်းအလိုက် ရောင်းအား</h2>
            <span className="rounded-lg bl-selected px-2 py-1 text-xs tabular-nums">{number(data.staff.length)} ဦး</span>
          </header>
          <div className="min-w-0 overflow-x-auto">
            <table className="w-full min-w-[300px] text-left text-sm">
              <thead className="border-y border-bl-border bg-bl-accent/30 text-xs text-bl-muted"><tr><th scope="col" className="px-2 py-3 font-medium">ဝန်ထမ်း</th><th scope="col" className="px-2 py-3 text-right font-medium">ပြေစာ</th><th scope="col" className="px-2 py-3 text-right font-medium">ရောင်းရငွေ</th></tr></thead>
              <tbody className="divide-y divide-bl-border">
                {data.staff.map((row,i)=><tr key={i} className="hover:bg-bl-accent/25"><td className="px-2 py-3 break-words">{row.name}</td><td className="px-2 py-3 text-right tabular-nums text-bl-muted">{number(row.count)}</td><td className="whitespace-nowrap px-2 py-3 text-right font-semibold tabular-nums">{money(row.total)}</td></tr>)}
                {!data.staff.length&&<tr><td colSpan={3} className="py-10 text-center text-sm text-bl-muted">ဝန်ထမ်း အရောင်းစာရင်း မရှိသေးပါ။</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </div>}
      <footer className="flex flex-wrap justify-between gap-2 text-xs text-bl-muted"><span>ဆိုင်၏ အချိန်ဇုန် · {c.timezone}</span><span>ရောင်းရငွေသည် အသားတင်အမြတ် မဟုတ်ပါ။</span></footer>
    </section>
  );
}
