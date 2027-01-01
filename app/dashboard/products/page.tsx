import { requireSession } from "@/lib/session";

import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Plus,
  FileSpreadsheet,
  Barcode,
  CheckCircle2,
} from "lucide-react";



import ProductsTable, {
  type ProductRow,
} from "./products-table";

type SpringProduct = {
  id: number;
  product_name: string;
  sku: string | null;
  unit?: string | null;
  barcode: string | null;
  category: string | null;
  product_price: number | null;
  remainingStock: number | null;
  product_quantity_amount: number | null;
};

type Props = {
  searchParams: Promise<{
    imported?: string | string[];
    created?: string | string[];
  }>;
};

const secondary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#a4b7d7] bg-white/25 px-3 text-sm font-semibold transition hover:bg-white/60 dark:border-[#40536f] dark:bg-[#142237]/75 dark:hover:bg-[#203757]";
const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#0750ed] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#003ac5] dark:bg-linear-to-b dark:from-[#2378ff] dark:to-[#0750e8] dark:shadow-[0_4px_16px_#0750ed35] active:scale-[.98]";

async function loadShopProducts(
  token: string
): Promise<ProductRow[] | string> {
  const base = process.env.SPRING_API_BASE_URL;

  if (!base) {
    return "Spring API လိပ်စာ သတ်မှတ်ပေးပါ။";
  }

  let response: Response;

  try {
    response = await fetch(
      new URL("/api/products", base),
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },

        cache: "no-store",
        redirect: "error",

        signal: AbortSignal.timeout(8000),
      }
    );
  } catch {
    return "Spring API နှင့် ချိတ်ဆက်၍ မရပါ။";
  }

  if (response.status === 401) {
    redirect("/sign-in");
  }

  if (response.status === 403) {
    return "ဆိုင်ပစ္စည်းစာရင်း ကြည့်ရန် ခွင့်မရှိပါ။";
  }

  if (!response.ok) {
    return "ဆိုင်ပစ္စည်းစာရင်း ဖတ်၍ မရပါ။";
  }

  const data: unknown = await response
    .json()
    .catch(() => null);

  if (
    !Array.isArray(data) ||
    data.some(
      (row) =>
        !row ||
        typeof row.id !== "number" ||
        typeof row.product_name !== "string"
    )
  ) {
    return "Spring API မှ ပစ္စည်းစာရင်းပုံစံ မှားနေပါသည်။";
  }

  return (data as SpringProduct[]).map(
    (product) => ({
      id: String(product.id),

      name: product.product_name,

      code: product.sku ?? "",

      barcode: product.barcode ?? "",

      category: product.category ?? "",

      unit:
        typeof product.unit === "string"
          ? product.unit.trim()
          : "",

      price: product.product_price ?? 0,

      stock:
        product.remainingStock ??
        product.product_quantity_amount ??
        0,
    })
  );
}

async function ShopProductsContent({
  searchParams,
}: Props) {
  const { token } = await requireSession();

  const { imported, created } =
    await searchParams;

  const result = await loadShopProducts(token);

  return (
    <div lang="my" className="mx-auto w-full min-w-0 max-w-[1840px] text-[#101e37] dark:text-[#f0f4fc]">
      <header className="flex flex-wrap items-center justify-between gap-4 pb-5">
        <h1 className="font-[Georgia,serif] text-[clamp(1.8rem,3vw,2.8rem)] font-semibold leading-normal tracking-tight">
          ဆိုင်ကုန်ပစ္စည်း
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/dashboard/products/barcodes" className={secondary}>
            <Barcode size={18}/> ဘားကုဒ်ပုံနှိပ်ရန်
          </Link>
          <Link href="/dashboard/product-shop" className={secondary}>
            <FileSpreadsheet size={17}/> ပြင်ပစာရင်းမှ သွင်းရန်
          </Link>
          <Link href="/dashboard/products/create" className={primary}>
            <Plus size={20}/> ပစ္စည်းအသစ်ထည့်ရန်
          </Link>
        </div>
      </header>

      {(imported === "1" || created === "1") && (
        <div role="status" className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 size={18} className="shrink-0"/>
          {created === "1" ? "ကုန်ပစ္စည်းအသစ် သိမ်းဆည်းပြီးပါပြီ။" : "ဆိုင်စာရင်းထဲ ပစ္စည်းထည့်ပြီးပါပြီ။"}
        </div>
      )}

      {typeof result === "string" ? (
        <p role="alert" className="border-y border-red-500/25 bg-red-500/5 p-4 text-sm text-red-700 dark:text-red-300">{result}</p>
      ) : (
        <ProductsTable rows={result}/>
      )}
    </div>
  );
}

export default function ShopProductsPage(
  props: Props
) {
  return (
    <Suspense
      fallback={
        <p className="p-4" role="status">
          ဆိုင်ပစ္စည်းစာရင်း ဖတ်နေပါသည်…
        </p>
      }
    >
      <ShopProductsContent {...props} />
    </Suspense>
  );
}

