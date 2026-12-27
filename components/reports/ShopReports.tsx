"use client";

import Link from "next/link";
import type { ShopReport } from "@/lib/reports/server";
import SalesTrend from "./SalesTrend";
import Breakdown from "./Breakdown";
import StockSpectrum from "./StockSpectrum";

export default function ShopReports({ data,busy,refresh }: { data: ShopReport; busy: boolean; refresh: () => void }) {
  const end = data.days[data.days.length-1].date;
  const { currency: c, days, total, count, cash, mobile, other } = data;
  const format = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: c.currencyDecimalDigits, maximumFractionDigits: c.currencyDecimalDigits,
  });
  const money = (amount: number) => c.currencyPosition === "BEFORE"
    ? c.currencySymbol + format.format(amount / 100)
    : format.format(amount / 100) + " " + c.currencySymbol;
  const cards = [
    ["ရောင်းရငွေ", money(total), "#6366f1"],
    ["ငွေသား", money(cash), "#0d9488"],
    ["Mobile Pay", money(mobile), "#a855f7"],
    ["ဘောင်ချာ", count.toLocaleString("en-US") + " ခု", "#ea8b20"],
  ];
  return <section className="mx-auto max-w-[1500px] space-y-5 p-3 text-slate-900 sm:p-6 dark:text-slate-100">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-xl font-bold leading-loose">{data.scope === "SHOP" ? "ဆိုင်အရောင်း အစီရင်ခံစာ" : "ကျွန်ုပ်၏ အရောင်းစာရင်း"}</h1>
        <p className="text-xs opacity-70">{days[0].date} — {days[days.length-1].date} · {c.timezone} · {c.currencyCode}</p>
      </div>
      <nav className="flex flex-wrap gap-1 rounded-2xl border p-1 text-sm">
        {[1,7,15,30].map(n => <Link key={n} href={"/dashboard/reports?days=" + n + (n === 1 || end === data.today ? "" : "&end=" + end)}
          aria-current={n === days.length ? "page" : undefined}
          className={"rounded-xl px-3 py-3 " + (n === days.length ? "bg-indigo-600 text-white" : "hover:bg-indigo-400/10")}>
          {n === 1 ? "ယနေ့" : n + " ရက်"}
        </Link>)}
        <button aria-label="စာရင်းပြန်ယူရန်" disabled={busy} className="px-3 text-lg"
          onClick={refresh}>{busy ? "…" : "↻"}</button>
      </nav>
    </header>
    <form action="/dashboard/reports" className="flex flex-wrap items-center gap-3 text-sm">
      <input type="hidden" name="days" value={days.length}/>
      <label>နောက်ဆုံးရက် <input type="date" name="end" defaultValue={end} max={data.today}
        className="rounded-lg border bg-transparent p-2" required/></label>
      <button className="rounded-lg border px-4 py-2">ကြည့်ရန်</button>
      <span className="opacity-70">API မှ ဘောင်ချာ {data.received} ခု · စစ်ဆေးချိန် {new Date(data.checkedAt).toLocaleTimeString("en-GB",{timeZone:c.timezone})}</span>
    </form>
    {!count && data.latest && <Link className="block text-indigo-500 underline"
      href={"/dashboard/reports?days=7&end="+data.latest}>နောက်ဆုံးရောင်းခဲ့သော {data.latest} အထိ ၇ ရက်စာ ကြည့်ရန်</Link>}
    {data.skipped > 0 && <p role="alert" className="rounded-xl bg-amber-400/15 p-3">ရက်စွဲမမှန်သော သို့မဟုတ် ငွေကြေးမတူသော ဘောင်ချာ {data.skipped} ခု ချန်ထားသည်။</p>}
    {!count && <p role="status">ရွေးထားသည့်ကာလတွင် အရောင်းမရှိပါ။</p>}
     <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map(([label,value,color]) => <div key={label} className="rounded-3xl border p-4 shadow-sm sm:p-5"
        style={{backgroundImage:"radial-gradient(circle at 95% 0%,"+color+"30,transparent 72%)"}}>
        <p className="flex items-center gap-2 text-sm"><span className="size-2 rounded-full" style={{background:color}}/>{label}</p>
        <p className="mt-3 break-words text-lg font-bold tabular-nums xl:text-2xl">{value}</p>
      </div>)}
    </div>
    <p className="text-sm opacity-80">တစ်ဘောင်ချာ ပျမ်းမျှ {count ? money(total/count) : "—"} {other !== 0 && " · အခြား " + money(other)}</p>
    <SalesTrend days={days} money={money}/>
    <Breakdown data={data} money={money}/>
    {data.scope === "SHOP" && <>
      <StockSpectrum rows={data.inventory}/>
      <section className="rounded-3xl border p-5">
        <h2 className="mb-4 font-semibold">ဝန်ထမ်းအလိုက် ရောင်းအား</h2>
        {data.staff.map((row,i) => <div key={i} className="flex flex-wrap justify-between gap-3 border-t py-3 text-sm">
          <span>{row.name} · {row.count} ခု</span><strong>{money(row.total)}</strong>
        </div>)}
      </section>
    </>}
    <Link className="inline-block py-3 text-indigo-600 dark:text-indigo-300" href="/dashboard/sales">ဘောင်ချာစာရင်း ကြည့်ရန် →</Link>
  </section>;
}
