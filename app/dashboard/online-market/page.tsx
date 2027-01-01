import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/session";
import { POSApiError } from "@/lib/pos/server";
import { loadStore, loadProducts, marketError } from "@/lib/market-merchant/server";
import { validCurrency } from "@/lib/market-merchant/type";
import OnlineMarketDashboard from "@/components/market-merchant/OnlineMarketDashboard";

type Query = Promise<{ q?: string | string[]; page?: string | string[] }>;

function Notice({ message, loading = false }: { message: string; loading?: boolean }) {
  return <section lang="my" className="mx-auto w-full min-w-0 max-w-[1840px] text-[#101e37] dark:text-[#f0f4fc]">
    <h1 className="font-[Georgia,serif] text-[clamp(2rem,3.2vw,2.9rem)] font-semibold tracking-tight">Online Market</h1>
    <p role={loading?"status":"alert"} className="mt-3 border-y border-[#a7bad8] py-4 text-sm text-[#455775] dark:border-[#40536f] dark:text-[#d2def0]">{message}</p>
    {loading&&<div aria-hidden="true" className="space-y-4 py-4 motion-safe:animate-pulse"><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[0,1,2,3].map(i=><div key={i} className="h-20 rounded-lg bg-blue-500/10"/>)}</div><div className="grid gap-4 min-[1100px]:grid-cols-[minmax(0,1.72fr)_minmax(0,1fr)]"><div className="h-64 rounded-lg bg-blue-500/10"/><div className="h-64 rounded-lg bg-blue-500/10"/></div></div>}
  </section>;
}

async function Content({ searchParams }: { searchParams: Query }) {
  const session = await requireSession();
  const currency = session.currency.currencyCode;
  if (!validCurrency(currency)) return <Notice message="ဤဆိုင်၏ Currency ကို Online Market တွင် အသုံးပြု၍ မရပါ။" />;
  const query = await searchParams;
  const search = typeof query.q === "string" ? query.q.trim().slice(0, 120) : "";
  const page = typeof query.page === "string" && /^\d{1,6}$/.test(query.page) ? Math.min(100000, Number(query.page)) : 0;

  let store;
  try { store = await loadStore(session.token); }
  catch (error) {
    if (error instanceof POSApiError && error.status === 401) redirect("/sign-in?expired=1");
    return <Notice message={marketError(error)} />;
  }
  let products = null, productError = "";
  try { products = await loadProducts(session.token, page, search); }
  catch (error) {
    if (error instanceof POSApiError && error.status === 401) redirect("/sign-in?expired=1");
    productError = marketError(error);
  }
  if (products && page > 0 && page >= products.totalPages) {
    redirect("/dashboard/online-market?" + new URLSearchParams({ q: search, page: String(Math.max(0, products.totalPages - 1)) }));
  }
  return <OnlineMarketDashboard store={store} products={products} productError={productError} search={search} currency={session.currency} />;
}

export default function Page({ searchParams }: { searchParams: Query }) {
  return <Suspense fallback={<Notice loading message="Online Market အချက်အလက် ရယူနေပါသည်…" />}><Content searchParams={searchParams} /></Suspense>;
}
