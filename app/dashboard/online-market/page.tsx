import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/session";
import { POSApiError } from "@/lib/pos/server";
import { loadStore, loadProducts, marketError } from "@/lib/market-merchant/server";
import { validCurrency } from "@/lib/market-merchant/type";
import OnlineMarketDashboard from "@/components/market-merchant/OnlineMarketDashboard";

type Query = Promise<{ q?: string | string[]; page?: string | string[] }>;

function Notice({ message }: { message: string }) {
  return <div className="mx-auto max-w-5xl p-6"><h1 className="text-2xl font-semibold">Online Market</h1><p role="status" className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">{message}</p></div>;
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
  return <Suspense fallback={<Notice message="Online Market အချက်အလက် ရယူနေပါသည်…" />}><Content searchParams={searchParams} /></Suspense>;
}
