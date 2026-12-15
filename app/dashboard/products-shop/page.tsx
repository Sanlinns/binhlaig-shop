import Link from "next/link";
import { Suspense } from "react";
import { requireSession } from "@/lib/session";

const panel = "relative isolate overflow-hidden rounded-xl bg-linear-to-br from-blue-50/70 via-white to-neutral-100/20 p-4 shadow-lg ring-1 ring-black/5 sm:p-6 dark:from-blue-950/40 dark:via-neutral-950 dark:to-neutral-800/20 dark:ring-white/10";

async function ProductsContent() {
  await requireSession();
  const error = "Office Report မှ ပစ္စည်းသွင်းခြင်းကို ယာယီမရနိုင်ပါ။ ဆိုင်ပစ္စည်းစာရင်း သို့မဟုတ် ပစ္စည်းအမျိုးအစားစာရင်းကို အသုံးပြုပေးပါ။";
  return (
    <div className="w-full min-w-0 space-y-4 p-4 text-neutral-950 sm:p-6 lg:px-8 dark:text-neutral-50">
      <section className={panel}>
        <div aria-hidden="true" className="pointer-events-none absolute -right-28 -top-28 -z-10 size-72 rounded-full bg-blue-400/25 blur-3xl" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="m-0 text-xl font-semibold">Office Report မှ ပစ္စည်းစာရင်းသွင်းရန်</h1>
          <Link href="/dashboard/products" className="rounded-lg border border-blue-200 px-3 py-2 text-sm font-medium text-blue-800 dark:border-blue-800 dark:text-blue-200">ဆိုင်ပစ္စည်းစာရင်း</Link>
        </div>
      </section>
      <section className={panel} aria-labelledby="product-list-title">
        <h2 id="product-list-title" className="mb-4 font-semibold">Office Report ကုန်ပစ္စည်းစာရင်း</h2>
        <p role="alert" className="text-red-700 dark:text-red-300">{error}</p>
      </section>
    </div>
  );
}

export default function ProductsPage() {
  return <Suspense fallback={<p className="p-4" role="status">ပစ္စည်းစာရင်း ဖတ်နေပါသည်…</p>}><ProductsContent /></Suspense>;
}
