import { Suspense } from "react";
import { cookies, headers } from "next/headers";
import { readSpringAccess, springAccessCookie } from "../../../lib/spring-access";
import { getShopAuth } from "../../../lib/auth";
import { redirect } from "next/navigation";

type Product = {
  id: number;
  product_name: string;
  barcode: string | null;
  product_price: number | null;
  product_quantity_amount: number | null;
  remainingStock: number | null;
};

const number = new Intl.NumberFormat("en", { maximumFractionDigits: 3 });

async function loadProducts(token: string, query: string, barcode: string) {
  const baseUrl = process.env.SPRING_API_BASE_URL;
  if (!baseUrl) return { error: "Spring API လိပ်စာ သတ်မှတ်ပေးပါ။", products: [] };

  let response: Response;
  try {
    const path = barcode ? "/api/products/by-barcode/" + encodeURIComponent(barcode) : "/api/products";
    const url = new URL(path, baseUrl);
    if (query && !barcode) url.searchParams.set("q", query);

    response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return { error: "ဆိုင် API နှင့် ချိတ်ဆက်၍ မရပါ။", products: [] };
  }

  if (response.status === 401) redirect("/sign-in");
  if (response.status === 403) return { error: "ဤအကောင့်တွင် ပစ္စည်းစာရင်းကြည့်ရန် ခွင့်မရှိပါ။", products: [] };
  if (barcode && response.status === 404) return { products: [] };
  if (!response.ok) return { error: "ပစ္စည်းစာရင်း ရယူ၍ မရပါ။", products: [] };

  const payload = await response.json().catch(() => null);
  const rows = barcode ? [payload] : payload;
  if (!Array.isArray(rows) || rows.some((item) => !item || typeof item.id !== "number" || typeof item.product_name !== "string")) {
    return { error: "ဆိုင် API မှ ပစ္စည်းစာရင်းပုံစံ မှားနေပါသည်။", products: [] };
  }
  return { products: rows as Product[] };
}

type ProductsPageProps = {
  searchParams: Promise<{ q?: string | string[]; barcode?: string | string[] }>;
};

export default function ProductsPage(props: ProductsPageProps) {
  return (
    <Suspense fallback={<ProductsLoading />}>
      <ProductsContent {...props} />
    </Suspense>
  );
}

function ProductsLoading() {
  return (
    <main className="mx-auto my-10 w-[94%] max-w-[68rem]" role="status" aria-busy="true">
      <h1 className="mb-4 text-2xl">ပစ္စည်းစာရင်း</h1>
      <div className="h-11 animate-pulse rounded-lg bg-neutral-500/10" />
      <div className="mt-5 h-48 animate-pulse rounded-xl bg-neutral-500/10" />
      <p className="mt-4 text-sm text-neutral-500">ပစ္စည်းစာရင်း ဖတ်နေပါသည်…</p>
    </main>
  );
}

async function ProductsContent({
  searchParams,
}: ProductsPageProps) {
  const requestHeaders = await headers();
  const auth = getShopAuth();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) redirect("/sign-in");
  const value = (await cookies()).get(springAccessCookie)?.value;
  const token = value && readSpringAccess(value, session.session.id);
  if (!token) redirect("/sign-in");

  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const barcode = typeof params.barcode === "string" ? params.barcode.trim().slice(0, 120) : "";
  const { error, products } = await loadProducts(token, query, barcode);

  return (
    <main className="shop-products">
      <h1>ပစ္စည်းစာရင်း</h1>
      <div className="shop-product-search">
        <form action="/shop/products">
          <label htmlFor="product-query">ပစ္စည်းရှာရန်</label>
          <input id="product-query" name="q" defaultValue={query} maxLength={120} />
          <button>ရှာမည်</button>
        </form>
        <form action="/shop/products">
          <label htmlFor="product-barcode">Barcode</label>
          <input id="product-barcode" name="barcode" defaultValue={barcode} maxLength={120} required autoComplete="off" />
          <button>ရှာမည်</button>
        </form>
        {(query || barcode) && <a href="/shop/products">အားလုံးပြရန်</a>}
      </div>
      {error ? <p role="alert">{error}</p> : products.length === 0 ? <p>ပစ္စည်း မတွေ့ပါ။</p> : (
        <div className="shop-product-table">
          <table>
            <thead><tr><th scope="col">ပစ္စည်းအမည်</th><th scope="col">Barcode</th><th scope="col">ရောင်းဈေး</th><th scope="col">လက်ကျန်</th></tr></thead>
            <tbody>
              {products.map((product) => {
                const quantity = product.remainingStock ?? product.product_quantity_amount;
                return (
                  <tr key={product.id}>
                    <td>{product.product_name}</td>
                    <td>{product.barcode || "—"}</td>
                    <td>{typeof product.product_price === "number" ? number.format(product.product_price) : "—"}</td>
                    <td>{typeof quantity === "number" ? number.format(quantity) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <style>{`
        .shop-products { width: min(94%, 68rem); margin: 2.5rem auto; }
        .shop-products h1 { margin: 0 0 1rem; font-size: 1.65rem; }
        .shop-product-search { display: flex; flex-wrap: wrap; align-items: end; gap: 1rem; margin-bottom: 1.25rem; }
        .shop-product-search form { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .4rem; flex: 1 1 17rem; }
        .shop-product-search label { grid-column: 1 / -1; font-weight: 600; }
        .shop-product-search input, .shop-product-search button { min-height: 44px; border-radius: .55rem; padding: .45rem .7rem; }
        .shop-product-search input { min-width: 0; border: 1px solid #aebbd0; background: #fff; color: #152449; }
        .shop-product-search button { border: 0; background: #1c3769; color: #fff; cursor: pointer; }
        .shop-product-search a { color: #1c3769; padding-block: .55rem; }
        .shop-product-table { overflow: auto; border: 1px solid #dce4f1; border-radius: .8rem; background: white; }
        .shop-product-table table { width: 100%; min-width: 30rem; border-collapse: collapse; }
        .shop-product-table th, .shop-product-table td { padding: .75rem 1rem; text-align: start; border-bottom: 1px solid #e6edf7; }
        .shop-product-table th { background: #e9eff9; }
        .shop-product-table tr:last-child td { border-bottom: 0; }
      `}</style>
    </main>
  );
}
