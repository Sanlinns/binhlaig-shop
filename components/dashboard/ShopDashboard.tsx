"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity, ArrowUpRight, Banknote, ChartNoAxesCombined, Package, PackagePlus,
  PackageX, ReceiptText, RefreshCw, ShoppingCart, Smartphone, Wallet,
  ChevronRight, Boxes, AlertCircle
} from "lucide-react";
import { useMoneyFormatter } from "@/components/currency/CurrencyProvider";
import { formatShopDate } from "@/lib/currency/timezone";
import { getPaymentLabel } from "@/lib/sales/utils";
import type { DashboardOverview } from "@/lib/dashboard/types";
import WeeklySalesChart from "./WeeklySalesChart";

const panel = "min-w-0 rounded-2xl bl-surface-frame p-4 sm:p-5";
const count = (n: number) => n.toLocaleString("en-US");
const quickLinks = [
  {label:"ငွေရှင်းစက်", href:"/dashboard/pos", icon:ShoppingCart},
  {label:"ကုန်ပစ္စည်းများ", href:"/dashboard/products", icon:Package},
  {label:"ပစ္စည်းအသစ်", href:"/dashboard/products/create", icon:PackagePlus},
  {label:"ရောင်းအားစာရင်း", href:"/dashboard/sales", icon:ReceiptText},
  {label:"တိုက်ရိုက်ရောင်းအား", href:"/dashboard/sales/live", icon:Activity},
];

export default function ShopDashboard({
  initialData,
}: {
  initialData: DashboardOverview;
}) {
  const { config: currency, formatMoney } = useMoneyFormatter();
  const formatDate = (value: string) => formatShopDate(value, currency);
  const [data, setData] =
    useState(initialData);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState("");

  const [blocked, setBlocked] =
    useState(false);

  const [refreshKey, setRefreshKey] =
    useState(0);

  /* ========================================
     AUTO REFRESH
     30 SECONDS
  ======================================== */

  useEffect(() => {
    if (blocked) return;

    let disposed = false;
    let busy = false;

    let timer:
      | ReturnType<typeof setTimeout>
      | undefined;

    let controller:
      | AbortController
      | undefined;

    const clearTimer = () => {
      if (timer !== undefined) {
        clearTimeout(timer);
      }

      timer = undefined;
    };

    function schedule() {
      clearTimer();

      if (
        !disposed &&
        document.visibilityState === "visible"
      ) {
        timer = setTimeout(refresh, 30000);
      }
    }

    async function refresh() {
      if (
        disposed ||
        busy ||
        document.visibilityState !== "visible"
      ) {
        return;
      }

      clearTimer();

      busy = true;

      const request = new AbortController();

      controller = request;

      const timeout = setTimeout(
        () => request.abort(),
        25000
      );

      setRefreshing(true);

      try {
        const response = await fetch(
          "/api/dashboard/overview",
          {
            cache: "no-store",
            credentials: "same-origin",
            signal: request.signal,
          }
        );

        const result = await response
          .json()
          .catch(() => null);

        if (disposed) return;

        /* =================================
           SESSION VALIDATION
        ================================= */

        if (
          response.status === 401 ||
          response.status === 403
        ) {
          setBlocked(true);

          setError(
            response.status === 401
              ? "Session သက်တမ်းကုန်ဆုံးပါပြီ။"
              : "Dashboard ကြည့်ရှုခွင့် မရှိပါ။"
          );

          if (response.status === 401) {
            window.location.assign("/sign-in");
          }

          return;
        }

        /* =================================
           API RESPONSE VALIDATION
        ================================= */

        if (
          !response.ok ||
          !result?.today ||
          !result?.inventory ||
          !Array.isArray(result?.weekly) ||
          !Array.isArray(result?.stockAlerts) ||
          !Array.isArray(result?.recentSales)
        ) {
          throw new Error(
            result?.message ||
              `Dashboard API error (${response.status})`
          );
        }

        /* =================================
           HOURLY DATA VALIDATION
        ================================= */

        if (
          !Array.isArray(result.hourly) ||
          result.hourly.length !== 24
        ) {
          throw new Error(
            "Today Hourly Sales Data မရရှိသေးပါ။"
          );
        }

        const invalidWeeklyData =
          result.weekly.length !== 7 ||
          result.weekly.some(
            (point: {
              date?: string;
              revenue?: number;
              hourly?: unknown[];
            } | null) =>
              !point ||
              typeof point.date !== "string" ||
              !Number.isFinite(point.revenue) ||
              !Array.isArray(point.hourly) ||
              point.hourly.length !== 24
          );

        if (invalidWeeklyData) {
          throw new Error(
            "Weekly Hourly Sales Data မပြည့်စုံသေးပါ။"
          );
        }

        /* =================================
           UPDATE DASHBOARD
        ================================= */

        setData(result as DashboardOverview);

        setError("");
      } catch (e) {
        if (!disposed) {
          setError(
            e instanceof Error &&
              e.name !== "AbortError"
              ? e.message
              : "Dashboard ချိတ်ဆက်မှု ကြာမြင့်နေပါသည်။"
          );
        }
      } finally {
        clearTimeout(timeout);

        busy = false;

        if (!disposed) {
          setRefreshing(false);
          schedule();
        }
      }
    }

    /* ========================================
       BROWSER VISIBILITY
    ======================================== */

    const onVisibility = () => {
      if (
        document.visibilityState === "visible"
      ) {
        void refresh();
      } else {
        clearTimer();
      }
    };

    document.addEventListener(
      "visibilitychange",
      onVisibility
    );

    if (refreshKey > 0) {
      void refresh();
    } else {
      schedule();
    }

    return () => {
      disposed = true;

      clearTimer();

      controller?.abort();

      document.removeEventListener(
        "visibilitychange",
        onVisibility
      );
    };
  }, [refreshKey, blocked]);

  // Keep expired/forbidden sessions blocked as in the original component.
  if (blocked) {
    return <section role="alert" className="rounded-2xl border border-bl-border bg-bl-surface p-5 text-sm text-bl-danger">
      <p>{error}</p>
      <Link href="/sign-in" className="mt-3 inline-flex rounded-xl bl-field px-4 py-2 text-bl-ink">အကောင့်ပြန်ဝင်ရန်</Link>
    </section>;
  }

  const stats = [
    { label: "ယနေ့ ရောင်းရငွေ", value: formatMoney(data.today.revenue), icon: Wallet, href: "/dashboard/sales/live", featured: true },
    { label: "ယခုလ ရောင်းရငွေ", value: formatMoney(data.monthlyRevenue), icon: ChartNoAxesCombined, href: "/dashboard/sales" },
    { label: "ကုန်ပစ္စည်း စုစုပေါင်း", value: count(data.inventory.total), unit: "မျိုး", icon: Package, href: "/dashboard/products" },
    { label: "လက်ကျန်ကုန်ဆုံး", value: count(data.inventory.outOfStock), unit: "မျိုး", icon: PackageX, href: "/dashboard/products" },
  ];
  const payments = [
    { label: "ငွေသား", value: data.today.cashRevenue, icon: Banknote, color: "bg-bl-success", ink: "text-bl-success" },
    { label: "မိုဘိုင်းငွေပေးချေမှု", value: data.today.mobileRevenue, icon: Smartphone, color: "bg-bl-violet", ink: "text-bl-violet" },
    ...(data.today.otherRevenue !== 0 ? [{ label: "အခြားငွေပေးချေမှု", value: data.today.otherRevenue, icon: Wallet, color: "bg-bl-warning", ink: "text-bl-warning" }] : []),
  ];
  const inventory = [
    { label: "ရောင်းချနိုင်", value: data.inventory.available, color: "bg-bl-success", ink:"text-bl-success" },
    { label: "ရောင်းချရန် ပိတ်ထား", value: data.inventory.unavailable, color: "bg-bl-warning", ink:"text-bl-warning" },
    { label: "လက်ကျန်ကုန်ဆုံး", value: data.inventory.outOfStock, color: "bg-bl-danger", ink:"text-bl-danger" },
  ];
  // A breakdown bar is meaningful only for nonnegative payment values.
  const positivePayments = payments.every(item=>Number.isFinite(item.value) && item.value>=0);
  const paymentTotal = payments.reduce((sum,item)=>sum+item.value,0);
  const inventoryTotal = inventory.reduce((sum,item)=>sum+Math.max(0,item.value),0);

  return (
    <div lang="my" className="mx-auto flex w-full min-w-0 max-w-[1840px] flex-col gap-4 text-bl-ink sm:gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[clamp(1.5rem,2.6vw,2.5rem)] font-bold leading-relaxed tracking-tight">ဆိုင် အနှစ်ချုပ်</h1>
          <p className="mt-1 text-sm text-bl-muted">{data.date} · {data.scope === "SHOP" ? "ဆိုင်၏ အရောင်းစာရင်း" : "ကိုယ်ပိုင်အရောင်းစာရင်း"}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="status" className="flex items-center gap-2 rounded-xl bl-field px-3 py-2 text-xs text-bl-muted">
            <span className={"size-2 shrink-0 rounded-full "+(error?"bg-bl-warning":refreshing?"bg-bl-blue motion-safe:animate-pulse":"bg-bl-success")}/>
            <span>{error?"နောက်ဆုံးရရှိသောစာရင်း":refreshing?"ပြန်လည်ရယူနေသည်":formatDate(data.updatedAt)}</span>
          </div>
          <button type="button" disabled={refreshing} onClick={()=>setRefreshKey(v=>v+1)} aria-label="အနှစ်ချုပ် ပြန်လည်ရယူရန်"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bl-field px-3 text-sm font-medium hover:bg-bl-accent disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-bl-blue">
            <RefreshCw size={18} className={refreshing?"motion-safe:animate-spin":""}/>
            <span className="hidden sm:inline">ပြန်လည်ရယူရန်</span>
          </button>
          <Link href="/dashboard/pos" className="inline-flex min-h-11 items-center gap-2 rounded-xl bl-action px-4 text-sm font-semibold transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-bl-blue">
            <ShoppingCart size={19}/> အရောင်းစတင်ရန်
          </Link>
        </div>
      </header>
      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-bl-border bg-amber-500/10 p-3 text-sm text-bl-warning"><AlertCircle size={19} className="shrink-0"/><span>{error} — နောက်ဆုံးရရှိထားသော အချက်အလက်ကို ပြသနေပါသည်။</span></div>}

      <section aria-label="အဓိက အချက်အလက်များ" className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(item=><Link key={item.label} href={item.href} className={panel+" group relative isolate overflow-hidden transition-colors hover:border-bl-blue focus-visible:outline-2 focus-visible:outline-bl-blue"}>
          {item.featured&&<div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 -z-10 size-48 rounded-full bg-bl-blue/15 blur-2xl"/>}
          <div className="flex items-center justify-between gap-2">
            <span className={"grid size-10 shrink-0 place-items-center rounded-xl bl-selected "+(item.label==="လက်ကျန်ကုန်ဆုံး"?"text-bl-danger":"text-bl-blue")}><item.icon size={20} strokeWidth={1.8}/></span>
            <ArrowUpRight size={17} className="text-bl-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transform-none"/>
          </div>
          <p className="mt-4 text-xs font-medium leading-relaxed text-bl-muted sm:text-sm">{item.label}</p>
          <p className={"mt-2 break-words text-[clamp(1.05rem,2.15vw,2rem)] font-bold leading-relaxed tracking-tight tabular-nums "+(item.featured?"text-bl-blue":item.label==="လက်ကျန်ကုန်ဆုံး"?"text-bl-danger":"text-bl-ink")}>{item.value}{item.unit&&<span className="ml-1 text-xs font-medium text-bl-muted">{item.unit}</span>}</p>
        </Link>)}
      </section>

      <nav aria-label="အမြန်သွားရန်" className="flex flex-wrap gap-2 rounded-2xl bl-panel p-2">
        {quickLinks.map(({label,href,icon:Icon})=><Link href={href} key={href} className="flex min-h-11 flex-1 basis-36 items-center justify-center gap-2 rounded-xl px-2 text-xs font-medium text-bl-ink transition-colors hover:bg-bl-accent focus-visible:outline-2 focus-visible:outline-bl-blue sm:text-sm"><Icon size={18} className="shrink-0 text-bl-blue"/>{label}</Link>)}
      </nav>

      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
        <WeeklySalesChart data={data.weekly} hourly={data.hourly} today={data.date}/>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <section className={panel}>
            <div className="flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-base font-semibold"><Wallet size={19} className="text-bl-blue"/> ယနေ့ ငွေပေးချေမှု</h2><span className="rounded-lg bl-selected px-2 py-1 text-xs font-medium tabular-nums">{count(data.today.transactions)} ပြေစာ</span></div>
            {positivePayments && paymentTotal>0&&<div aria-hidden="true" className="my-4 flex h-2 overflow-hidden rounded-full bg-bl-accent">{payments.map(p=><div key={p.label} className={p.color+" transition-[width] duration-500 motion-reduce:transition-none"} style={{width: (p.value/paymentTotal*100)+"%"}}/>)}</div>}
            <dl className="mt-2 divide-y divide-bl-border">{payments.map(item=><div key={item.label} className="flex items-center justify-between gap-2 py-3"><dt className="flex min-w-0 items-center gap-2 text-xs font-medium text-bl-muted"><item.icon size={18} className={item.ink+" shrink-0"}/>{item.label}</dt><dd className="min-w-0 break-words text-right text-sm font-semibold tabular-nums">{formatMoney(item.value)}</dd></div>)}</dl>
            <Link href="/dashboard/sales/live" className="mt-2 flex min-h-10 items-center justify-between rounded-xl bl-field px-3 text-xs font-medium text-bl-blue hover:bg-bl-accent">တိုက်ရိုက်ရောင်းအား<ChevronRight size={17}/></Link>
          </section>

          <section className={panel}>
            <div className="flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-base font-semibold"><Boxes size={19} className="text-bl-blue"/> ကုန်လက်ကျန် အခြေအနေ</h2><Link href="/dashboard/inventory" aria-label="ကုန်လက်ကျန် စာမျက်နှာ" className="grid size-9 place-items-center rounded-xl bl-field text-bl-blue hover:bg-bl-accent"><ArrowUpRight size={17}/></Link></div>
            <div className="mt-3 flex items-baseline gap-2"><strong className="text-2xl font-bold tabular-nums">{count(data.inventory.available)}</strong><span className="text-xs text-bl-muted">/ {count(data.inventory.total)} မျိုး ရောင်းချနိုင်</span></div>
            <div aria-hidden="true" className="my-3 flex h-2.5 overflow-hidden rounded-full bg-bl-accent">{inventory.map(p=><div key={p.label} className={p.color+" transition-[width] duration-500 motion-reduce:transition-none"} style={{width:inventoryTotal>0?Math.max(0,p.value)/inventoryTotal*100+"%":"0%"}}/>)}</div>
            <dl className="divide-y divide-bl-border">{inventory.map(item=><div key={item.label} className="flex items-center justify-between gap-2 py-2.5"><dt className="flex items-center gap-2 text-xs text-bl-muted"><span className={"size-2 rounded-full "+item.color}/>{item.label}</dt><dd className={"font-semibold tabular-nums text-sm "+item.ink}>{count(item.value)}</dd></div>)}</dl>
          </section>
        </div>
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <section className={panel}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold"><ReceiptText size={19} className="text-bl-blue"/> ယနေ့ နောက်ဆုံးအရောင်းစာရင်း</h2>
            <Link href="/dashboard/sales" className="inline-flex items-center gap-1 text-xs font-medium text-bl-blue hover:underline">အားလုံးကြည့်ရန် <ChevronRight size={16}/></Link>
          </div>
          <div className="min-w-0 overflow-x-auto">
            <table className="w-full min-w-[470px] text-left text-sm">
              <thead className="border-y border-bl-border bg-bl-accent/35 text-xs text-bl-muted"><tr><th scope="col" className="px-2 py-3 font-medium">ပြေစာ</th><th scope="col" className="px-2 py-3 font-medium">အချိန်</th><th scope="col" className="px-2 py-3 font-medium">ငွေပေးချေမှု</th><th scope="col" className="px-2 py-3 text-right font-medium">ရောင်းရငွေ</th></tr></thead>
              <tbody className="divide-y divide-bl-border">
                {data.recentSales.map(r=><tr key={r.id} className="hover:bg-bl-accent/25"><td className="whitespace-nowrap px-2 py-3 font-mono text-xs text-bl-blue">{r.receiptNo}</td><td className="whitespace-nowrap px-2 py-3 text-xs text-bl-muted">{formatDate(r.createdAt)}</td><td className="px-2 py-3 text-xs">{r.paymentMethod==="CASH"?"ငွေသား":r.paymentMethod==="MOBILE_PAY"?"မိုဘိုင်း":getPaymentLabel(r.paymentMethod)}</td><td className="whitespace-nowrap px-2 py-3 text-right font-semibold tabular-nums">{formatMoney(r.grandTotal)}</td></tr>)}
                {!data.recentSales.length&&<tr><td colSpan={4} className="py-10 text-center text-sm text-bl-muted">ယနေ့ အရောင်းစာရင်း မရှိသေးပါ။</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
        <section className={panel}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold"><PackageX size={19} className="text-bl-danger"/> လက်ကျန်ကုန်ဆုံးသော ပစ္စည်း</h2>
            <Link href="/dashboard/products" className="inline-flex items-center gap-1 text-xs font-medium text-bl-blue hover:underline">အားလုံးကြည့်ရန် <ChevronRight size={16}/></Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-y border-bl-border bg-bl-accent/35 text-xs text-bl-muted"><tr><th scope="col" className="px-2 py-3 font-medium">ပစ္စည်းအမည်</th><th scope="col" className="px-2 py-3 text-right font-medium">လက်ကျန်</th></tr></thead>
              <tbody className="divide-y divide-bl-border">{data.stockAlerts.map(p=><tr key={p.id} className="hover:bg-bl-accent/25"><td className="break-words px-2 py-3">{p.name}</td><td className="whitespace-nowrap px-2 py-3 text-right"><span className="rounded-md bg-bl-danger/10 px-2 py-1 text-xs font-semibold tabular-nums text-bl-danger">{p.stock} {p.unit}</span></td></tr>)}
              {!data.stockAlerts.length&&<tr><td colSpan={2} className="py-10 text-center text-sm text-bl-muted">လက်ကျန်ကုန်ဆုံးသော ပစ္စည်း မရှိပါ။</td></tr>}</tbody>
            </table>
          </div>
        </section>
      </div>
      <p className="text-right text-xs text-bl-muted">စက္ကန့် ၃၀ တိုင်း အချက်အလက်ပြန်ရယူသည် · ရောင်းရငွေသည် အသားတင်အမြတ် မဟုတ်ပါ။</p>
    </div>
  );
}
