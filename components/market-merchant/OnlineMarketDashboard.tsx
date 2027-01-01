"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Store, Package, Search, ChevronLeft, ChevronRight, Globe, Truck, ShoppingBag, RefreshCw, Save, AlertCircle, ImageIcon, CheckCircle2 } from "lucide-react";
import { saveMarketStore, publishMarketStore, publishMarketProduct } from "@/app/dashboard/online-market/action";
import { EMPTY_STORE, type MarketStore, type ProductPage, type StoreInput, type ActionResult } from "@/lib/market-merchant/type";
import type { ShopCurrency } from "@/lib/currency/config";
import { formatMoney } from "@/lib/currency/format";

const field = "mt-1.5 block min-h-11 w-full min-w-0 rounded-lg border border-[color:var(--ph-border,#a7bad8)] bg-[color:var(--ph-field,#e6efff)] px-3 py-2 text-sm text-[color:var(--ph-ink,#101e37)] placeholder:text-[color:var(--ph-muted,#455775)] focus-visible:outline-2 focus-visible:outline-[color:var(--ph-link,#0649dc)] dark:[color-scheme:dark]";
const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#0750ed] px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-[#003ac5] dark:bg-linear-to-b dark:from-[#2378ff] dark:to-[#0750e8] dark:shadow-[0_4px_16px_#0750ed35] disabled:opacity-45 disabled:cursor-not-allowed";
const secondary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[color:var(--ph-border,#a7bad8)] bg-[color:var(--ph-field,#e6efff)] px-3 py-2 text-sm font-medium text-[color:var(--ph-ink,#101e37)] transition hover:bg-[color:var(--ph-active,#c6dafb)] disabled:opacity-45 disabled:cursor-not-allowed";
const label = "block min-w-0 text-xs font-semibold leading-relaxed";
const muted = "text-[color:var(--ph-muted,#455775)]";
const heading = "font-[Georgia,serif] text-[clamp(1.15rem,1.65vw,1.55rem)] font-semibold tracking-tight";
const rule = "border-[color:var(--ph-border,#a7bad8)]";
const count = (value:number) => value.toLocaleString("en-US");
const purchasePalette = "[--ph-ink:#101e37] [--ph-muted:#455775] [--ph-border:#a7bad8] [--ph-field:#e6efff] [--ph-hover:#cbdcf65c] [--ph-active:#c6dafb] [--ph-primary:#0649e8] [--ph-link:#0649dc] [--ph-card:#eff5ff] [--ph-amber:#a45b12] [--ph-green:#08774d] [--ph-line-start:#8e7bdb] dark:[--ph-ink:#f0f4fc] dark:[--ph-muted:#d2def0] dark:[--ph-border:#40536f] dark:[--ph-field:#142237] dark:[--ph-hover:#20375775] dark:[--ph-active:#203c61] dark:[--ph-link:#73b5ff] dark:[--ph-card:#142237] dark:[--ph-chart-grid:#263a54] dark:[--ph-amber:#f7bf61] dark:[--ph-green:#a1eab9] dark:[--ph-line-start:#baa0ff] relative mx-auto flex w-full min-w-0 max-w-[1840px] flex-col gap-0 text-[color:var(--ph-ink,#101e37)] tabular-nums [&_button]:touch-manipulation [&_a]:touch-manipulation [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-[color:var(--ph-link,#0649dc)] [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-[color:var(--ph-link,#0649dc)] [&_input:focus-visible]:outline-2 [&_input:focus-visible]:outline-[color:var(--ph-link,#0649dc)] [&_select:focus-visible]:outline-2 [&_select:focus-visible]:outline-[color:var(--ph-link,#0649dc)] [&_summary:focus-visible]:outline-2 [&_summary:focus-visible]:outline-[color:var(--ph-link,#0649dc)] [&_button:disabled]:cursor-not-allowed [&_button:disabled]:opacity-45 motion-reduce:[&_*]:transition-none";

function StoreForm({ store, currency, busy, onSave }: {
  store: MarketStore | null; currency: ShopCurrency; busy: boolean; onSave: (input: StoreInput) => void;
}) {
  const initial = store ? { ...store, description: store.description ?? "", logoUrl: store.logoUrl ?? "", coverImageUrl: store.coverImageUrl ?? "" } : EMPTY_STORE;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    onSave({
      name: String(data.get("name") ?? ""), slug: String(data.get("slug") ?? ""),
      description: String(data.get("description") ?? ""), logoUrl: String(data.get("logoUrl") ?? ""),
      coverImageUrl: String(data.get("coverImageUrl") ?? ""), deliveryEnabled: data.get("delivery") === "on",
      pickupEnabled: data.get("pickup") === "on",
    });
  }
  return <form onSubmit={submit}>
    <fieldset disabled={busy} className="min-w-0 space-y-3 disabled:opacity-70">
      <label className={label}>ဆိုင်အမည် <span className="text-red-600 dark:text-red-300">*</span><input name="name" defaultValue={initial.name} required maxLength={180} className={field}/></label>
      <label className={label}>Online URL အမည် <span className="text-red-600 dark:text-red-300">*</span><input name="slug" defaultValue={initial.slug} required maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="binhlaig-market" className={field}/><span className={"mt-1 block text-[11px] font-normal "+muted}>ဥပမာ binhlaig-market · URL ပြောင်းလဲပါက လင့်ခ်ဟောင်း မရနိုင်ပါ။</span></label>
      <label className={label}>ဆိုင်အကြောင်း<textarea name="description" defaultValue={initial.description} maxLength={2000} rows={3} className={field+" resize-y"}/></label>
      <label className={label}><span className="flex items-center gap-1.5"><ImageIcon size={15}/> Logo URL</span><input name="logoUrl" defaultValue={initial.logoUrl} maxLength={512} placeholder="https://... သို့ /uploads/..." className={field}/></label>
      <label className={label}><span className="flex items-center gap-1.5"><ImageIcon size={15}/> Cover image URL</span><input name="coverImageUrl" defaultValue={initial.coverImageUrl} maxLength={512} placeholder="https://... သို့ /uploads/..." className={field}/></label>
      <div className={"border-t pt-3 "+rule}>
        <p className="mb-2 text-xs font-semibold">ပို့ဆောင်မှု ရွေးချယ်ရန်</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className={"flex min-h-11 min-w-0 items-center gap-2 rounded-lg border bg-[color:var(--ph-field,#e6efff)] px-3 text-xs "+rule}><input type="checkbox" name="delivery" defaultChecked={initial.deliveryEnabled} className="size-4 shrink-0 accent-blue-600"/><Truck size={17} className="shrink-0"/> ပို့ဆောင်ရန်</label>
          <label className={"flex min-h-11 min-w-0 items-center gap-2 rounded-lg border bg-[color:var(--ph-field,#e6efff)] px-3 text-xs "+rule}><input type="checkbox" name="pickup" defaultChecked={initial.pickupEnabled} className="size-4 shrink-0 accent-blue-600"/><ShoppingBag size={17} className="shrink-0"/> ဆိုင်တွင်ယူရန်</label>
        </div>
      </div>
      <div className={"flex items-center justify-between border-t py-3 text-xs "+rule}><span className={muted}>ဆိုင်၏ငွေကြေး</span><strong>{currency.currencyCode}</strong></div>
      <button type="submit" disabled={busy} className={primary+" w-full"}><Save size={18}/>{busy?"သိမ်းဆည်းနေပါသည်…":store?"ဆိုင်အချက်အလက် သိမ်းရန်":"Online ဆိုင်ဖွင့်ရန်"}</button>
    </fieldset>
  </form>;
}

export default function OnlineMarketDashboard({ store, products, productError, search, currency }: {
  store: MarketStore | null; products: ProductPage | null; productError: string; search: string; currency: ShopCurrency;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const lock = useRef(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  async function run(action: () => Promise<ActionResult>, success: string) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage(null);
    try {
      const result = await action();
      setMessage(result.ok ? { text: success, error: false } : { text: result.message, error: true });
    } catch {
      setMessage({ text: "အခြေအနေ အတည်မပြုနိုင်ပါ။ Refresh လုပ်ပြီး ပြန်စစ်ပါ။", error: true });
    } finally {
      // Re-read authoritative database state, including on uncertain errors.
      router.refresh();
      lock.current = false;
      setBusy(false);
    }
  }

  const visible = Boolean(store?.published && store.status === "ACTIVE");
  const pageLink = (page: number) => "/dashboard/online-market?" + new URLSearchParams({ q: search, page: String(page) });
  const pending = busy || refreshing;
  const rows = products?.items ?? [];
  // Publication counts are scoped to the current server page, not the entire shop.
  const published = rows.filter(p => p.published).length;
  const unpublished = rows.length - published;
  const storeStatus = !store ? "မဖွင့်ရသေး" : visible ? "ပြသထားသည်" : "မပြသသေး";
  const statusColor = visible ? "text-[color:var(--ph-green,#08774d)]" : "text-[color:var(--ph-amber,#a45b12)]";

  return <div lang="my" className={purchasePalette}>
    <header className="flex flex-wrap items-center justify-between gap-3 pb-2 sm:pb-3">
      <div className="min-w-0"><h1 className="font-[Georgia,serif] text-[clamp(2rem,3.2vw,2.9rem)] font-semibold leading-normal tracking-tight">Online Market</h1>
        <p className={"text-xs leading-relaxed "+muted}>Online ဆိုင်နှင့် POS ကုန်ပစ္စည်းများ စီမံရန်</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <button type="button" disabled={pending} onClick={()=>startRefresh(()=>router.refresh())} className={secondary} aria-label="စာရင်းပြန်လည်ရယူရန်"><RefreshCw size={18} className={refreshing?"motion-safe:animate-spin":""}/><span className="hidden sm:inline">ပြန်လည်ရယူရန်</span></button>
        <span aria-hidden="true" className={"hidden h-7 border-l sm:block "+rule}/>
        <Link href="/dashboard/products" className={primary}><Package size={18}/> POS ကုန်ပစ္စည်းများ</Link>
      </div>
    </header>

    {message&&<div role={message.error?"alert":"status"} className={"mb-3 flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm "+rule+" "+(message.error?"bg-red-500/10 text-red-700 dark:text-red-300":"bg-emerald-500/10 text-[color:var(--ph-green,#08774d)]")}>
      {message.error?<AlertCircle size={18} className="shrink-0"/>:<CheckCircle2 size={18} className="shrink-0"/>}<span className="min-w-0 break-words">{message.text}</span>
    </div>}

    <section aria-label="Online ဆိုင် အနှစ်ချုပ်" className={"grid grid-cols-2 gap-y-4 border-y py-5 sm:grid-cols-[1.15fr_repeat(3,minmax(0,1fr))] sm:gap-y-0 "+rule}>
      {[
        {label:search?"ရှာဖွေမှုရလဒ်":"ကုန်ပစ္စည်း စုစုပေါင်း",value:products?count(products.totalElements):"—",unit:products?" မျိုး":""},
        {label:"တင်ထားပြီး · ဤစာမျက်နှာ",value:products?count(published):"—",unit:products?" မျိုး":"",color:"text-[color:var(--ph-green,#08774d)]"},
        {label:"မတင်ရသေး · ဤစာမျက်နှာ",value:products?count(unpublished):"—",unit:products?" မျိုး":"",color:"text-[color:var(--ph-amber,#a45b12)]"},
        {label:"ဆိုင်အခြေအနေ",value:storeStatus,unit:"",color:statusColor}
      ].map((item,i)=><div key={item.label} className={"min-w-0 px-3 even:border-l sm:px-[clamp(15px,2.8vw,44px)] sm:[&:not(:first-child)]:border-l "+rule}>
        <p className="mb-2 text-[11px] font-semibold leading-relaxed sm:text-xs">{item.label}</p>
        <p className={"break-words font-[Georgia,serif] font-medium tracking-tight "+(i===0?"text-[clamp(1.65rem,3.15vw,3.1rem)] leading-none":i===3?"text-lg leading-relaxed sm:text-xl":"text-[clamp(1.4rem,2.45vw,2.45rem)] leading-none")+" "+(item.color??"")}>{item.value}{item.unit&&<span className="inline-block text-[.51em] tracking-normal">{item.unit}</span>}</p>
      </div>)}
    </section>

    <div className={"flex flex-wrap items-center justify-between gap-2 border-b "+rule}>
      <nav aria-label="Online Market အပိုင်းများ" className="flex flex-wrap items-stretch text-sm font-semibold">
        <a href="#market-products" className="relative inline-flex min-h-11 items-center gap-2 px-3 text-[color:var(--ph-link,#0649dc)] hover:bg-[color:var(--ph-hover,#cbdcf65c)]"><Package size={17}/> ကုန်ပစ္စည်းစာရင်း</a>
        <a href="#market-store" className={"inline-flex min-h-11 items-center gap-2 px-3 hover:text-[color:var(--ph-link,#0649dc)] "+muted}><Store size={17}/> ဆိုင်အချက်အလက်</a>
      </nav>
      <span className={"px-2 text-xs "+muted}>{currency.currencyCode}</span>
    </div>

    <div className="mt-6 grid min-w-0 grid-cols-1 items-start gap-6 min-[1100px]:grid-cols-[minmax(0,1.72fr)_minmax(0,1fr)]">
      <section id="market-products" className="flex min-w-0 scroll-mt-4 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className={heading}>Online ကုန်ပစ္စည်းစာရင်း</h2>
          <form action="/dashboard/online-market" method="get" className="flex min-w-0 flex-1 basis-52 items-center gap-2 sm:flex-none sm:basis-auto">
            <div className={"flex min-w-0 flex-1 items-center gap-2 rounded-lg border bg-[color:var(--ph-field,#e6efff)] px-2.5 focus-within:ring-1 focus-within:ring-blue-500 "+rule}>
              <Search size={17} className="shrink-0 text-[color:var(--ph-muted,#455775)]"/>
              <input key={search} aria-label="ကုန်ပစ္စည်းရှာရန်" name="q" defaultValue={search} maxLength={120} placeholder="ကုန်ပစ္စည်း ရှာရန်…" className="min-h-11 w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-[color:var(--ph-muted,#455775)] sm:w-44"/>
            </div>
            <button type="submit" disabled={pending} className={secondary}>ရှာရန်</button>
          </form>
        </div>
        <div className={"flex flex-wrap items-center justify-between gap-2 text-xs "+muted}>
          <span>{products?count(products.totalElements)+" မျိုး":"စာရင်း မရရှိသေးပါ"}{search?" · ရှာဖွေမှု: "+search:""}</span>
          {search&&<Link href="/dashboard/online-market" className="font-medium text-[color:var(--ph-link,#0649dc)] hover:underline">ရှာဖွေမှု ဖယ်ရန်</Link>}
        </div>
        {!store&&<p className={"rounded-lg border bg-amber-500/10 p-3 text-xs text-[color:var(--ph-amber,#a45b12)] "+rule}>ကုန်ပစ္စည်း Online တင်ရန် <a href="#market-store" className="font-semibold underline">ဆိုင်ကို အရင်ဖွင့်ပါ။</a></p>}
        {productError&&<p role="alert" className={"rounded-lg border bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300 "+rule}>{productError}</p>}
        {products&&rows.length>0&&<div role="region" aria-label="Online ကုန်ပစ္စည်းဇယား" tabIndex={0} className="w-full min-w-0 overflow-x-auto focus-visible:outline-2 focus-visible:outline-[color:var(--ph-link,#0649dc)]">
          <table className="w-full min-w-[585px] border-collapse text-left text-[13px] leading-relaxed [&_th]:border-b [&_th]:border-[color:var(--ph-border,#a7bad8)] [&_th]:px-2 [&_th]:py-[11px] [&_th]:text-[11px] [&_th]:font-bold [&_th]:whitespace-nowrap [&_th]:text-[color:var(--ph-muted,#455775)] [&_td]:border-b [&_td]:border-[color:var(--ph-border,#a7bad8)] [&_td]:px-2 [&_td]:py-2 [&_td]:align-middle [&_tr:hover_td]:bg-[color:var(--ph-hover,#cbdcf65c)]">
            <thead><tr><th scope="col">ကုန်ပစ္စည်း</th><th scope="col" className="text-right">ရောင်းစျေး</th><th scope="col">အခြေအနေ</th><th scope="col" className="text-right">လုပ်ဆောင်ရန်</th></tr></thead>
            <tbody>{rows.map(p=><tr key={p.id}>
              <td><div className="flex min-w-0 items-center gap-2.5">
                <span className={"grid size-10 shrink-0 place-items-center rounded-lg border bg-[color:var(--ph-field,#e6efff)] text-[color:var(--ph-link,#0649dc)] "+rule}><Package size={19}/></span>
                <div className="min-w-0"><p className="max-w-[270px] break-words font-semibold">{p.name}</p><p className={"mt-0.5 break-words text-[11px] "+muted}>{p.category??"—"} · #{p.id}</p></div>
              </div></td>
              <td className="whitespace-nowrap text-right"><p className="font-semibold tabular-nums">{formatMoney(p.price,currency)}</p>{p.unit&&<p className={"text-[11px] "+muted}>/ {p.unit}</p>}</td>
              <td><span className={"inline-flex whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-semibold "+(p.published?"bg-emerald-500/10 text-[color:var(--ph-green,#08774d)]":"bg-[color:var(--ph-hover,#cbdcf65c)] "+muted)}>{p.published?(visible?"တင်ထားပြီး":"ပြင်ဆင်ထားပြီး"):"မတင်ရသေး"}</span></td>
              <td className="text-right"><button type="button" disabled={pending||!store} className={(p.published?secondary:primary)+" min-w-20 whitespace-nowrap"} aria-label={p.name+(p.published?" ဖျောက်ရန်":" Online တင်ရန်")} onClick={()=>void run(()=>publishMarketProduct(p.id,!p.published),p.published?"ကုန်ပစ္စည်း Online မှ ဖျောက်ပြီးပါပြီ။":"ကုန်ပစ္စည်း Publish ပြုလုပ်ပြီးပါပြီ။")}>{p.published?"ဖျောက်ရန်":"တင်ရန်"}</button></td>
            </tr>)}</tbody>
          </table>
        </div>}
        {products&&rows.length===0&&<div className={"flex min-h-56 flex-col items-center justify-center gap-3 border-y text-center "+rule+" "+muted}><Package size={32}/><p className="text-sm">ကုန်ပစ္စည်း မတွေ့ပါ။</p>{search&&<Link href="/dashboard/online-market" className={secondary}>စာရင်းအားလုံး ကြည့်ရန်</Link>}</div>}
        {products&&products.totalPages>1&&<nav aria-label="ကုန်ပစ္စည်း စာမျက်နှာများ" className="flex items-center justify-between gap-2 text-xs">
          {products.page>0?<Link className={secondary} href={pageLink(products.page-1)} aria-label="ယခင်စာမျက်နှာ"><ChevronLeft size={18}/> ယခင်</Link>:<span aria-disabled="true" className={secondary+" opacity-40"}><ChevronLeft size={18}/> ယခင်</span>}
          <span className={muted}>စာမျက်နှာ {products.page+1} / {products.totalPages}</span>
          {products.page+1<products.totalPages?<Link className={secondary} href={pageLink(products.page+1)} aria-label="နောက်စာမျက်နှာ">နောက် <ChevronRight size={18}/></Link>:<span aria-disabled="true" className={secondary+" opacity-40"}>နောက် <ChevronRight size={18}/></span>}
        </nav>}
        <p className={"text-xs leading-relaxed "+muted}>Online တင်ခြင်း၊ ဖျောက်ခြင်းသည် POS ပစ္စည်း၊ ရောင်းစျေးနှင့် stock ကို မပြောင်းလဲပါ။ တင်ထားပြီးဖြစ်သော်လည်း stock နှင့် ဆိုင်အခြေအနေပေါ်မူတည်၍ Online တွင် ပြသမှု ကွာခြားနိုင်ပါသည်။</p>
      </section>

      <aside id="market-store" className={"flex min-w-0 scroll-mt-4 flex-col gap-4 border-t pt-4 min-[1100px]:border-t-0 min-[1100px]:border-l min-[1100px]:pt-0 min-[1100px]:pl-[22px] "+rule}>
        <section>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className={heading+" flex items-center gap-2"}><Globe size={20}/> Online ဆိုင်အခြေအနေ</h2>
            <span className={"inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold "+(visible?"bg-emerald-500/10 text-[color:var(--ph-green,#08774d)]":"bg-amber-500/10 text-[color:var(--ph-amber,#a45b12)]")}><span className="size-2 rounded-full bg-current"/>{storeStatus}</span>
          </div>
          <div className={"mt-3 border-y py-3 "+rule}>
            <div className="flex min-w-0 items-center gap-3"><span className={"grid size-12 shrink-0 place-items-center rounded-lg border bg-[color:var(--ph-field,#e6efff)] text-[color:var(--ph-link,#0649dc)] "+rule}><Store size={24}/></span><div className="min-w-0"><h3 className="break-words text-base font-semibold">{store?.name??"Online ဆိုင် မဖွင့်ရသေးပါ"}</h3>{store&&<p className={"mt-1 break-all text-xs "+muted}>{store.slug}</p>}</div></div>
            <p className={"mt-3 text-xs leading-relaxed "+muted}>{!store?"အောက်တွင် ဆိုင်အချက်အလက် ဖြည့်ပါ။":visible?"Publish အတည်ပြုထားပါသည်။":store.status!=="ACTIVE"?"ဆိုင်သည် Active မဖြစ်သေးသဖြင့် Online တွင် မပြသပါ။":"Online တွင် ဆိုင်ကို မပြသသေးပါ။"}</p>
          </div>
          {store&&<button type="button" className={(store.published?secondary:primary)+" mt-3 w-full"} disabled={pending||(!store.published&&store.status!=="ACTIVE")} onClick={()=>{
            const next=!store.published;
            if(!window.confirm(next?"ဆိုင်ကို Online Market တွင် Publish လုပ်မည်လား?":"Online ဆိုင်ကို ယာယီဖျောက်မည်လား? POS stock မပြောင်းလဲပါ။"))return;
            void run(()=>publishMarketStore(next),next?"ဆိုင် Publish ပြုလုပ်ပြီးပါပြီ။":"ဆိုင်ကို Online မှ ဖျောက်ထားပြီးပါပြီ။");
          }}><Globe size={17}/>{store.published?"Online ဆိုင် ဖျောက်ရန်":"Online ဆိုင် ပြသရန်"}</button>}
        </section>
        <section className={"border-t pt-4 "+rule}>
          <h2 className={heading+" mb-3 flex items-center gap-2"}><Store size={20}/> {store?"ဆိုင်အချက်အလက် ပြင်ဆင်ရန်":"Online ဆိုင်ဖွင့်ရန်"}</h2>
          <StoreForm key={JSON.stringify(store)} store={store} currency={currency} busy={pending} onSave={input=>void run(()=>saveMarketStore(store?"update":"create",input),"ဆိုင်အချက်အလက် သိမ်းဆည်းပြီးပါပြီ။")}/>
        </section>
      </aside>
    </div>
  </div>;
}
