import type { ShopReport } from "@/lib/reports/server";

const palette = ["#6366f1","#14b8a6","#f59e0b","#a855f7","#0ea5e9","#94a3b8"];

export default function Breakdown({ data, money }: {
  data: ShopReport; money: (amount: number) => string;
}) {
  const { total, cash, mobile, other, products } = data;
  const percent = total > 0 ? Math.max(0,Math.min(100,100*cash/total)) : 0;
  const rows = products?.slice(0,5) ?? [];
  if (products && products.length > 5) rows.push({
    name: "အခြား", total: products.slice(5).reduce((sum,p) => sum+p.total,0),
  });
  const sum = rows.reduce((s,p) => s+p.total,0);
  let end = 0;
  const gradient = sum > 0 ? rows.map((p,i) => {
    const start = end;
    end += 100*p.total/sum;
    return palette[i]+" "+start+"% "+end+"%";
  }).join(",") : "";
  return <div className="grid gap-4 lg:grid-cols-2">
    <section className="rounded-3xl border p-5">
      <h2 className="font-semibold">ငွေပေးချေမှု</h2>
      <div className="mt-6 flex flex-wrap items-center gap-6">
        <div className="relative grid size-36 place-items-center overflow-hidden rounded-full border-4 border-teal-400/30 bg-teal-400/10">
          <div style={{height:percent+"%"}} className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-teal-600 to-cyan-400 transition-all duration-700">
            {percent > 0 && percent < 100 && <span className="absolute -top-1.5 h-3 w-full rounded-[50%] bg-cyan-400"/>}
          </div>
          <strong className="relative rounded-xl bg-slate-950/75 px-3 py-2 text-sm text-white">Cash {total ? percent.toFixed(1)+"%" : "—"}</strong>
        </div>
        <dl className="min-w-40 flex-1 space-y-3 text-sm">
          <dt>ငွေသား</dt><dd className="font-bold">{money(cash)}</dd>
          <dt>Mobile Pay</dt><dd className="font-bold">{money(mobile)}</dd>
          {other !== 0 && <><dt>အခြား</dt><dd>{money(other)}</dd></>}
        </dl>
      </div>
    </section>
    <section className="rounded-3xl border p-5">
      <h2 className="font-semibold">ပစ္စည်းအလိုက် ရောင်းရငွေ</h2>
      <p className="mt-2 text-xs leading-6 opacity-70">ဘောင်ချာပါ ပစ္စည်းတစ်ကြောင်းချင်း၏ တန်ဖိုးအလိုက် တွက်ထားသည်။</p>
      {!products ? <p className="mt-4">ပစ္စည်းအသေးစိတ် မပြည့်စုံပါ။</p> :
        <div className="mt-4 flex flex-wrap items-center gap-5">
          {gradient && <div aria-hidden="true" className="size-32 rounded-full"
            style={{background:"conic-gradient("+gradient+")",maskImage:"radial-gradient(circle,transparent 43%,black 44%)"}}/>}
          <div className="min-w-44 flex-1 space-y-2 text-sm">
            {rows.map((p,i) => <div key={i} className="flex items-center gap-2">
              <span className="size-2 shrink-0 rounded-full" style={{background:palette[i]}}/>
              <span className="flex-1 break-words">{p.name}</span><strong>{money(p.total)}</strong>
            </div>)}
          </div>
        </div>}
    </section>
  </div>;
}