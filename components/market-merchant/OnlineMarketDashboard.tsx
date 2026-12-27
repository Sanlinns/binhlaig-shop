"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Store, Package, Search, ChevronLeft, ChevronRight, Globe, Truck, ShoppingBag } from "lucide-react";
import { saveMarketStore, publishMarketStore, publishMarketProduct } from "@/app/dashboard/online-market/action";
import { EMPTY_STORE, type MarketStore, type ProductPage, type StoreInput, type ActionResult } from "@/lib/market-merchant/type";
import type { ShopCurrency } from "@/lib/currency/config";
import { formatMoney } from "@/lib/currency/format";

const card = "rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900";
const field = "mt-1.5 w-full rounded-xl border border-zinc-200 bg-transparent px-3 py-2.5 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 dark:border-zinc-700";
const primary = "rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50";
const secondary = "rounded-xl border border-zinc-200 px-4 py-2.5 text-sm font-medium hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800";
const label = "block text-sm font-medium";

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
    <fieldset disabled={busy} className="space-y-4 disabled:opacity-70">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>ဆိုင်အမည်<input name="name" defaultValue={initial.name} required maxLength={180} className={field} /></label>
        <label className={label}>Online URL အမည်<input name="slug" defaultValue={initial.slug} required maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="binhlaig-market" className={field} /><span className="mt-1 block text-xs font-normal text-zinc-500">ဥပမာ binhlaig-market · URL ပြောင်းလဲပါက လင့်ခ်ဟောင်း မရနိုင်ပါ။</span></label>
      </div>
      <label className={label}>ဆိုင်အကြောင်း<textarea name="description" defaultValue={initial.description} maxLength={2000} rows={3} className={field} /></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>Logo URL<input name="logoUrl" defaultValue={initial.logoUrl} maxLength={512} placeholder="https://... သို့ /uploads/..." className={field} /></label>
        <label className={label}>Cover image URL<input name="coverImageUrl" defaultValue={initial.coverImageUrl} maxLength={512} placeholder="https://... သို့ /uploads/..." className={field} /></label>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <div className="rounded-lg bg-zinc-100 px-3 py-2 text-sm dark:bg-zinc-800">ငွေကြေး: <strong>{currency.currencyCode}</strong></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="delivery" defaultChecked={initial.deliveryEnabled} className="size-4 accent-orange-600" /><Truck size={17} /> Delivery</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="pickup" defaultChecked={initial.pickupEnabled} className="size-4 accent-orange-600" /><ShoppingBag size={17} /> ဆိုင်တွင်ယူရန်</label>
      </div>
      <button type="submit" className={primary}>{busy ? "သိမ်းဆည်းနေပါသည်…" : store ? "ဆိုင်အချက်အလက် သိမ်းရန်" : "Online ဆိုင်ဖွင့်ရန်"}</button>
    </fieldset>
  </form>;
}

export default function OnlineMarketDashboard({ store, products, productError, search, currency }: {
  store: MarketStore | null; products: ProductPage | null; productError: string; search: string; currency: ShopCurrency;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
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
  return <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 pb-36 text-zinc-950 sm:px-6 dark:text-zinc-100">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="rounded-2xl bg-orange-100 p-3 text-orange-700 dark:bg-orange-500/15 dark:text-orange-400"><Store size={27} /></div>
        <div><h1 className="text-2xl font-bold tracking-tight">Online Market</h1><p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">POS ကုန်ပစ္စည်းများကို Online ဆိုင်တွင် ရောင်းချရန် စီမံပါ။</p></div>
      </div>
      <Link href="/dashboard/products" className={secondary}>POS ကုန်ပစ္စည်းများ</Link>
    </header>

    {message && <div role={message.error ? "alert" : "status"} className={"rounded-xl border p-3 text-sm " + (message.error ? "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300" : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300")}>{message.text}</div>}

    <section className="rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50 to-white p-5 dark:border-orange-900/50 dark:from-zinc-900 dark:to-zinc-950">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><div className="flex items-center gap-2 text-sm font-medium text-zinc-600 dark:text-zinc-400"><Globe size={16} /> Online ဆိုင်အခြေအနေ</div>
          <h2 className="mt-2 text-xl font-bold">{store?.name ?? "Online ဆိုင် မဖွင့်ရသေးပါ"}</h2>
          <p className="mt-1 text-sm text-zinc-500">{!store ? "အောက်တွင် ဆိုင်အချက်အလက်ဖြည့်ပါ။" : visible ? "Publish အတည်ပြုထားပါသည်။" : "Online တွင် ဆိုင်ကို မပြသသေးပါ။"}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={"rounded-full px-3 py-1.5 text-xs font-semibold " + (visible ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-zinc-500/10 text-zinc-600 dark:text-zinc-300")}>{visible ? "Published" : "Unpublished"}</span>
          {store && <button className={store.published ? secondary : primary} disabled={busy || (!store.published && store.status !== "ACTIVE")} onClick={() => {
            const next = !store.published;
            if (!window.confirm(next ? "ဆိုင်ကို Online Market တွင် Publish လုပ်မည်လား?" : "Online ဆိုင်ကို ယာယီဖျောက်မည်လား? POS stock မပြောင်းလဲပါ။")) return;
            void run(() => publishMarketStore(next), next ? "ဆိုင် Publish ပြုလုပ်ပြီးပါပြီ။" : "ဆိုင်ကို Online မှ ဖျောက်ထားပြီးပါပြီ။");
          }}>{store.published ? "Unpublish ဆိုင်" : "Publish ဆိုင်"}</button>}
        </div>
      </div>
    </section>

    <section className={card}>
      <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold"><Store size={20} /> {store ? "ဆိုင်အချက်အလက် ပြင်ဆင်ရန်" : "Online ဆိုင်ဖွင့်ရန်"}</h2>
      <StoreForm key={JSON.stringify(store)} store={store} currency={currency} busy={busy} onSave={input => void run(() => saveMarketStore(store ? "update" : "create", input), "ဆိုင်အချက်အလက် သိမ်းဆည်းပြီးပါပြီ။")} />
    </section>

    <section className={card}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="flex items-center gap-2 text-lg font-semibold"><Package size={20} /> Online ကုန်ပစ္စည်းများ</h2><p className="mt-1 text-sm text-zinc-500">POS ပစ္စည်းစာရင်းမှ ရွေးချယ်တင်ပါ။ {products ? "စုစုပေါင်း " + products.totalElements.toLocaleString() + " ခု" : ""}</p></div>
        <form action="/dashboard/online-market" method="get" className="flex gap-2">
          <input aria-label="ကုန်ပစ္စည်းရှာရန်" name="q" defaultValue={search} maxLength={120} placeholder="ကုန်ပစ္စည်း ရှာရန်" className="min-w-0 w-44 rounded-xl border border-zinc-200 bg-transparent px-3 py-2 text-sm dark:border-zinc-700 sm:w-64" />
          <button aria-label="ရှာရန်" className={secondary}><Search size={18} /></button>
        </form>
      </div>
      {!store && <p className="mb-4 rounded-lg bg-amber-500/10 p-3 text-sm">ကုန်ပစ္စည်း Online တင်ရန် ဆိုင်ကို အရင်ဖွင့်ပါ။</p>}
      {productError && <p role="alert" className="rounded-lg bg-red-500/10 p-3 text-sm">{productError}</p>}
      {products && products.items.length === 0 && <p className="py-12 text-center text-sm text-zinc-500">ကုန်ပစ္စည်း မတွေ့ပါ။</p>}
      {products && products.items.length > 0 && <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
        {products.items.map(p => <div key={p.id} className="flex flex-wrap items-center gap-3 py-3 sm:flex-nowrap">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="shrink-0 rounded-xl bg-zinc-100 p-3 text-zinc-500 dark:bg-zinc-800"><Package size={22} /></div>
            <div className="min-w-0"><p className="break-words font-medium">{p.name}</p><p className="mt-1 text-xs text-zinc-500">{p.category ?? "—"} · #{p.id}</p></div>
          </div>
          <div className="min-w-24 text-sm font-semibold">{formatMoney(p.price, currency)}{p.unit ? " / " + p.unit : ""}</div>
          <span className={"rounded-full px-2.5 py-1 text-xs " + (p.published ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-zinc-500/10 text-zinc-500")}>{p.published ? (visible ? "Published" : "ပြင်ဆင်ထားပြီး") : "မတင်ရသေး"}</span>
          <button disabled={busy || !store} className={p.published ? secondary : primary} aria-label={p.name + (p.published ? " ဖျောက်ရန်" : " Online တင်ရန်")} onClick={() => void run(() => publishMarketProduct(p.id, !p.published), p.published ? "ကုန်ပစ္စည်း Online မှ ဖျောက်ပြီးပါပြီ။" : "ကုန်ပစ္စည်း Publish ပြုလုပ်ပြီးပါပြီ။")}>{p.published ? "ဖျောက်ရန်" : "တင်ရန်"}</button>
        </div>)}
      </div>}
      {products && products.totalPages > 1 && <nav aria-label="ကုန်ပစ္စည်း စာမျက်နှာများ" className="mt-4 flex items-center justify-between border-t border-zinc-200 pt-4 text-sm dark:border-zinc-800">
        {products.page > 0 ? <Link className={secondary} href={pageLink(products.page - 1)}><ChevronLeft size={18} /></Link> : <span className="p-3 text-zinc-400"><ChevronLeft size={18} /></span>}
        <span>{products.page + 1} / {products.totalPages}</span>
        {products.page + 1 < products.totalPages ? <Link className={secondary} href={pageLink(products.page + 1)}><ChevronRight size={18} /></Link> : <span className="p-3 text-zinc-400"><ChevronRight size={18} /></span>}
      </nav>}
    </section>
    <p className="text-xs text-zinc-500">Publish/Unpublish ပြုလုပ်ခြင်းသည် မူလ POS ပစ္စည်း၊ ရောင်းစျေးနှင့် stock ကို မပြောင်းလဲပါ။ Published ဖြစ်သော်လည်း stock နှင့် ဆိုင်အခြေအနေပေါ်မူတည်၍ Online တွင် ပြသမှု ကွာခြားနိုင်ပါသည်။</p>
  </main>;
}
