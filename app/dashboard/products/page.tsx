
import { Suspense } from "react";
import Link from "next/link";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  Plus,
  FileSpreadsheet,
  CheckCircle2,
} from "lucide-react";

import { getShopAuth } from "@/lib/auth";

import {
  readSpringAccess,
  springAccessCookie,
} from "@/lib/spring-access";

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

const panel =
  "rounded-xl bg-linear-to-br from-blue-50/70 " +
  "via-white to-neutral-100/20 p-4 shadow-lg " +
  "ring-1 ring-black/5 sm:p-6 " +
  "dark:from-blue-950/40 dark:via-neutral-950 " +
  "dark:to-neutral-800/20 dark:ring-white/10";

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
  const requestHeaders = await headers();

  const session = await getShopAuth().api.getSession({
    headers: requestHeaders,
  });

  if (!session) {
    redirect("/sign-in");
  }

  const cookieStore = await cookies();

  const value =
    cookieStore.get(springAccessCookie)?.value;

  const token =
    value &&
    readSpringAccess(
      value,
      session.session.id
    );

  if (!token) {
    redirect("/sign-in");
  }

  const { imported, created } =
    await searchParams;

  const result = await loadShopProducts(token);

  return (
    <div className="w-full min-w-0 space-y-4 p-4 text-neutral-950 sm:p-6 lg:px-8 dark:text-neutral-50">

      {/* Page header */}
      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-4">

          <div>
            <p className="text-xs text-neutral-500">
              Binhlaig Shop / Inventory
            </p>

            <h1 className="mt-1 text-xl font-semibold">
              ဆိုင်ကုန်ပစ္စည်း
            </h1>

            {Array.isArray(result) && (
              <p className="mt-2 text-sm text-blue-800 dark:text-blue-200">
                ပစ္စည်း {result.length} မျိုး
              </p>
            )}
          </div>

          {/* Product actions */}
          <div className="flex flex-wrap items-center gap-2">

            <Link
              href="/dashboard/products/create"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
            >
              <Plus size={18} />
              Create Product
            </Link>

            <Link
              href="/dashboard/product-shop"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-neutral-100 px-4 text-sm font-semibold transition-colors hover:bg-neutral-200 dark:bg-white/10 dark:hover:bg-white/15"
            >
              <FileSpreadsheet size={17} />

              Office Report မှ စာရင်းသွင်းရန်
            </Link>

          </div>
        </div>

        {/* Success notification */}
        {(imported === "1" || created === "1") && (
          <div
            role="status"
            className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-800 dark:text-emerald-300"
          >
            <CheckCircle2 size={18} />

            {created === "1"
              ? "ကုန်ပစ္စည်းအသစ် သိမ်းဆည်းပြီးပါပြီ။"
              : "ဆိုင်စာရင်းထဲ ပစ္စည်းထည့်ပြီးပါပြီ။"}
          </div>
        )}
      </section>

      {/* Product list */}
      <section
        className={panel}
        aria-labelledby="shop-products-title"
      >
        <h2
          id="shop-products-title"
          className="mb-4 font-semibold"
        >
          ဆိုင်ပစ္စည်းစာရင်း
        </h2>

        {typeof result === "string" ? (
          <p
            role="alert"
            className="text-red-700 dark:text-red-300"
          >
            {result}
          </p>
        ) : (
          <ProductsTable rows={result} />
        )}
      </section>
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
