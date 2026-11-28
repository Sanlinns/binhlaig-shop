import Link from "next/link";
import { Suspense } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { MongoClient, ObjectId } from "mongodb";
import { getShopAuth } from "@/lib/auth";
import { readSpringAccess, springAccessCookie } from "@/lib/spring-access";
import ProductsTable, { type ImportResult, type ProductRow } from "../products/products-table";

type CatalogProduct = Omit<ProductRow, "id"> & { _id: ObjectId };
let officeClient: MongoClient | undefined;
const panel = "relative isolate overflow-hidden rounded-xl bg-linear-to-br from-blue-50/70 via-white to-neutral-100/20 p-4 shadow-lg ring-1 ring-black/5 sm:p-6 dark:from-blue-950/40 dark:via-neutral-950 dark:to-neutral-800/20 dark:ring-white/10";

async function loadOfficeProducts(uri: string): Promise<ProductRow[]> {
  officeClient ??= new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  const rows = await officeClient.db("dailydata").collection<CatalogProduct>("shop_catalog")
    .find({})
    .project<CatalogProduct>({ name: 1, code: 1, unit: 1, category: 1, price: 1, stock: 1 })
    .sort({ _id: -1 }).maxTimeMS(8000).toArray();

  return rows.map(({ _id, ...product }) => ({ id: String(_id), ...product }));
}

function readText(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function readDecimal(form: FormData, key: string) {
  return readText(form, key).replace(/[၀-၉]/g, (digit) => String(digit.charCodeAt(0) - 0x1040));
}

async function importProduct(form: FormData): Promise<ImportResult> {
  "use server";

  const session = await getShopAuth().api.getSession({ headers: await headers() });
  const value = (await cookies()).get(springAccessCookie)?.value;
  const token = session && value && readSpringAccess(value, session.session.id);
  if (!token) return { ok: false, message: "ဆိုင် session သက်တမ်းကုန်ပါပြီ။ ပြန်ဝင်ပြီး စမ်းပါ။" };

  const uri = process.env.MONGODB_URL;
  const springUrl = process.env.SPRING_API_BASE_URL;
  if (!uri || !springUrl) return { ok: false, message: "MongoDB သို့မဟုတ် Spring API ချိတ်ဆက်မှု မပြည့်စုံပါ။" };

  const sourceId = readText(form, "sourceId");
  const name = readText(form, "name");
  const sku = readText(form, "sku");
  const category = readText(form, "category");
  const barcode = readText(form, "barcode");
  const price = readDecimal(form, "price");
  const quantity = readDecimal(form, "quantity");
  const decimal = /^\d{1,10}(?:\.\d{1,2})?$/;
  if (!/^[a-f\d]{24}$/i.test(sourceId) || !name || name.length > 120 || !sku || sku.length > 40 ||
      category.length > 120 || barcode.length > 120 || !decimal.test(price) || !decimal.test(quantity)) {
    return { ok: false, message: "ပစ္စည်းကုဒ်၊ အမည်၊ ဈေးနှုန်းနဲ့ စတင်လက်ကျန်ကို ပြန်စစ်ပါ။ ဈေးနှုန်းနဲ့ လက်ကျန်မှာ ဒသမ ၂ နေရာအထိ ထည့်နိုင်ပါတယ်။" };
  }

  let unit = "";
  try {
    officeClient ??= new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
    const selected = await officeClient.db("dailydata").collection<CatalogProduct>("shop_catalog")
      .findOne({ _id: new ObjectId(sourceId) }, { projection: { unit: 1 }, maxTimeMS: 5000 });
    if (!selected) return { ok: false, message: "Office Report မှာ ရွေးထားတဲ့ ပစ္စည်းကို မတွေ့တော့ပါ။" };
    unit = typeof selected.unit === "string" ? selected.unit.trim() : "";
  } catch {
    return { ok: false, message: "Office Report ပစ္စည်းကို အတည်ပြု၍ မရပါ။ စာရင်းကို ပြန်ဖတ်ပါ။" };
  }

  const body = new FormData();
  body.set("sku", sku);
  body.set("product_name", name);
  body.set("product_price", price);
  body.set("product_quantity_amount", quantity);
  if (category) body.set("category", category);
  if (barcode) body.set("barcode", barcode);
  if (unit) body.set("unit", unit);

  let response: Response;
  try {
    response = await fetch(new URL("/api/products", springUrl), {
      method: "POST",
      body,
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return { ok: false, message: "သိမ်းဆည်းမှုရလဒ် မရရှိပါ။ ထပ်မသိမ်းခင် Spring ပစ္စည်းစာရင်းကို စစ်ပါ။" };
  }

  if (response.ok) return { ok: true, message: `${sku} ကို ဆိုင်စာရင်းထဲ ထည့်ပြီးပါပြီ။` };
  if (response.status === 401) return { ok: false, message: "ဆိုင် session သက်တမ်းကုန်ပါပြီ။ ပြန်ဝင်ပြီး စမ်းပါ။" };
  if (response.status === 403) return { ok: false, message: "လက်ရှိဆိုင်အကောင့်မှာ ပစ္စည်းထည့်ခွင့် မရှိပါ။" };

  const failure = await response.text().catch(() => "");
  if (response.status === 409 || /SKU already exists|duplicate key/i.test(failure)) {
    return { ok: false, message: "ဒီပစ္စည်းကုဒ်ကို ဆိုင်စာရင်းမှာ သုံးထားပြီးပါပြီ။ Spring ပစ္စည်းစာရင်းကို စစ်ပါ။" };
  }
  return { ok: false, message: "Spring API မှာ ပစ္စည်းသိမ်း၍ မရပါ။ ပစ္စည်းအချက်အလက်နဲ့ ဆိုင်စာရင်းကို ပြန်စစ်ပါ။" };
}

async function ProductsContent() {
  const requestHeaders = await headers();
  const session = await getShopAuth().api.getSession({ headers: requestHeaders });
  if (!session?.user.id) redirect("/sign-in");

  const uri = process.env.MONGODB_URL;
  let error = "";
  let rows: ProductRow[] = [];

  if (!uri) {
    error = "Office Report စာရင်းချိတ်ဆက်မှု မပြည့်စုံသေးပါ။";
  } else {
    try {
      rows = await loadOfficeProducts(uri);
    } catch {
      error = "Office Report ပစ္စည်းစာရင်းကို ဖတ်၍ မရပါ။";
    }
  }

  return (
    <div className="w-full min-w-0 space-y-4 p-4 text-neutral-950 sm:p-6 lg:px-8 dark:text-neutral-50">
      <section className={panel}>
        <div aria-hidden="true" className="pointer-events-none absolute -right-28 -top-28 -z-10 size-72 rounded-full bg-blue-400/25 blur-3xl" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="m-0 text-xl font-semibold">Office Report မှ ပစ္စည်းစာရင်းသွင်းရန်</h1>
          <Link href="/dashboard/products" className="rounded-lg border border-blue-200 px-3 py-2 text-sm font-medium text-blue-800 dark:border-blue-800 dark:text-blue-200">ဆိုင်ပစ္စည်းစာရင်း</Link>
        </div>
        {!error && <p className="mt-2 inline-flex rounded-full bg-blue-100 px-3 py-1 text-sm text-blue-800 dark:bg-blue-950 dark:text-blue-200">
          ပစ္စည်းအမျိုးအစား {rows.length} မျိုး
        </p>}
      </section>
      <section className={panel} aria-labelledby="product-list-title">
        <h2 id="product-list-title" className="mb-4 font-semibold">Office Report ကုန်ပစ္စည်းစာရင်း</h2>
        {error ? <p role="alert" className="text-red-700 dark:text-red-300">{error}</p> : <ProductsTable rows={rows} importAction={importProduct} />}
      </section>
    </div>
  );
}

export default function ProductsPage() {
  return <Suspense fallback={<p className="p-4" role="status">ပစ္စည်းစာရင်း ဖတ်နေပါသည်…</p>}><ProductsContent /></Suspense>;
}