"use client";

import {
  useState,
  useRef,
  useMemo,
  type FormEvent,
} from "react";

import {
  Search,
  ScanLine,
  ShoppingCart,
  Package,
  Pencil,
  Trash2,
  Wallet,
  Banknote,
  Smartphone,
  RefreshCw,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Printer,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import {
  type POSProduct,
  type CartItem,
  type PaymentMethod,
  type CheckoutReceipt,
  type CheckoutRequest,
  formatMoney,
  getCartTotal,
  getLineTotal,
  moneyToMinor,
  moneyFromMinor,
  getOriginalLineTotal,
  hasPriceOverride,
  getEffectiveUnitPrice,
} from "@/lib/pos/types";

import ProductSaleDialog, { type ProductSaleSelection } from "./ProductSaleDialog";
import {
  isVissUnit,
  MIN_KYATTHA,
  validStockQuantity,
} from "@/lib/pos/sale-weight";

// Quantities are always stored in the original inventory unit.
function stockMinor(stock: number) {
  return Number.isFinite(stock)
    ? Math.max(0, Math.floor(stock * 100 + 0.000001))
    : 0;
}

function minimumMinor(product: POSProduct) {
  return isVissUnit(product.unit) ? MIN_KYATTHA : 100;
}

function quantityLabel(item: CartItem) {
  if (isVissUnit(item.product.unit) && (item.saleUnit === "kyattha" || !Number.isInteger(item.qty))) {
    return `${Math.round(item.qty * 100)} ကျပ်သား`;
  }
  return `${formatMoney(item.qty)} ${item.product.unit || "Unit"}`;
}

type Props = {
  initialProducts: POSProduct[];
  cashierName: string;
};

type POSCartLine = CartItem & { lineId: number };

function reservedMinor(items: POSCartLine[], productId: number, excludeLineId?: number | null) {
  return items.reduce((sum, item) => item.product.id === productId && item.lineId !== excludeLineId
    ? sum + Math.round(item.qty * 100) : sum, 0);
}

type CompletedSale = {
  receipt: CheckoutReceipt;
  items: POSCartLine[];
  paymentMethod: PaymentMethod;
  cashGiven: number;
  changeAmount: number;
};

const panel =
  "rounded-xl bg-linear-to-br from-blue-50/70 " +
  "via-white to-neutral-100/20 shadow-sm " +
  "ring-1 ring-black/5 " +
  "dark:from-blue-950/40 dark:via-neutral-950 " +
  "dark:to-neutral-800/20 dark:ring-white/10";

const inputClass =
  "h-12 w-full min-w-0 rounded-xl border " +
  "border-neutral-200 bg-white px-4 text-sm " +
  "outline-none focus:border-blue-500 " +
  "focus:ring-2 focus:ring-blue-500/10 " +
  "dark:border-white/10 dark:bg-neutral-900";

const buttonClass =
  "inline-flex min-h-10 items-center " +
  "justify-center gap-2 rounded-lg " +
  "bg-neutral-100 px-3 text-sm font-medium " +
  "hover:bg-neutral-200 disabled:opacity-40 " +
  "dark:bg-white/10 dark:hover:bg-white/15";

const primaryButton =
  "inline-flex min-h-12 items-center " +
  "justify-center gap-2 rounded-xl " +
  "bg-blue-600 px-5 font-semibold text-white " +
  "hover:bg-blue-700 disabled:opacity-40";

const CART_PAGE_SIZE = 5;

const PAGE_SIZES = [24, 48, 72] as const;

const categoryLabels: Record<string, string> = {
  ALL: "အားလုံး",
  FOOD: "အစားအစာ",
  VEGETABLE: "ဟင်းသီးဟင်းရွက်",
  FRESH_FRUIT: "သစ်သီး",
  MEAT: "အသား",
  FISH: "ငါး",
  DRINK: "အချိုရည်",
  SNACK: "မုန့်",
  HOUSEHOLD: "အိမ်သုံးပစ္စည်း",
  BARCODE_PRODUCT: "Barcode",
  OTHER: "အခြား",
};

export default function MiniShopPOS({
  initialProducts,
}: Props) {
  const [products, setProducts] =
    useState(initialProducts);

  const [cart, setCart] =
    useState<POSCartLine[]>([]);
  const nextLineId = useRef(1);
  const [cartPage, setCartPage] = useState(1);
  const [paymentPage, setPaymentPage] = useState(1);

  const [selectedProduct, setSelectedProduct] =
    useState<POSProduct | null>(null);
  const [editingProduct, setEditingProduct] =
    useState<number | null>(null);

  const [query, setQuery] =
    useState("");

  const [category, setCategory] =
    useState("ALL");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(24);

  const [paymentOpen, setPaymentOpen] =
    useState(false);

  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("CASH");

  const [cashGiven, setCashGiven] =
    useState("");

  const [paymentVerified, setPaymentVerified] =
    useState(false);

  const [busy, setBusy] =
    useState(false);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState("");

  const [printError, setPrintError] = useState("");

  const [completed, setCompleted] =
    useState<CompletedSale | null>(null);

  const [uncertain, setUncertain] =
    useState(false);

  const requestRef =
    useRef<CheckoutRequest | null>(null);

  const savingRef =
    useRef(false);

  const searchRef =
    useRef<HTMLInputElement>(null);

  const total = getCartTotal(cart);
  const cartPages = Math.max(1, Math.ceil(cart.length / CART_PAGE_SIZE));
  const currentCartPage = Math.min(cartPage, cartPages);
  const currentPaymentPage = Math.min(paymentPage, cartPages);
  const visibleCart = cart.slice((currentCartPage - 1) * CART_PAGE_SIZE, currentCartPage * CART_PAGE_SIZE);
  const visiblePaymentCart = cart.slice((currentPaymentPage - 1) * CART_PAGE_SIZE, currentPaymentPage * CART_PAGE_SIZE);

  const cashAmount = Number(cashGiven || 0);

  const change = moneyFromMinor(
    Math.max(
      0,
      moneyToMinor(cashAmount) -
        moneyToMinor(total)
    )
  );

  const categories = useMemo(
    () => [
      "ALL",
      ...Array.from(
        new Set(
          products.map(
            (product) => product.category
          )
        )
      ),
    ],
    [products]
  );

  const filteredProducts = useMemo(() => {
    const text =
      query.trim().toLowerCase();

    return products.filter((product) => {
      const matchesCategory =
        category === "ALL" ||
        product.category === category;

      const matchesSearch =
        !text ||
        [
          product.name,
          product.sku,
          product.barcode,
        ].some((value) =>
          value.toLowerCase().includes(text)
        );

      return (
        matchesCategory &&
        matchesSearch
      );
    });
  }, [products, category, query]);

  // Filter the complete catalog before slicing the current page.
  const totalProducts = filteredProducts.length;
  const totalPages = Math.max(1, Math.ceil(totalProducts / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalProducts);
  const paginatedProducts = filteredProducts.slice(startIndex, endIndex);

  const visiblePages = Array.from(
    new Set([1, currentPage - 1, currentPage, currentPage + 1, totalPages])
  ).filter((value) => value >= 1 && value <= totalPages)
    .sort((a, b) => a - b);

  function invalidateRequest() {
    requestRef.current = null;
    setUncertain(false);
  }

  function addProduct(product: POSProduct) {
    if (locked) return;

    const reserved = reservedMinor(cart, product.id) / 100;

    const availableMinor = stockMinor(product.stock) - Math.round(reserved * 100);
    if (!product.available || availableMinor < minimumMinor(product)) {
      setError(`${product.name} လက်ကျန် မလုံလောက်ပါ။`);
      return;
    }
    if (cart.length >= 100) {
      setError("အများဆုံး စာရင်း ၁၀၀ ကြောင်းသာ ထည့်နိုင်ပါသည်။");
      return;
    }
    setError("");
    setEditingProduct(null);
    setSelectedProduct(product);
  }

  function editProduct(item: POSCartLine) {
    if (locked) return;
    setError("");
    setEditingProduct(item.lineId);
    setSelectedProduct(item.product);
  }

  function closeProductDialog() {
    setSelectedProduct(null);
    setEditingProduct(null);
    setTimeout(() => searchRef.current?.focus(), 0);
  }

  function confirmProduct(quantity: number, selection: ProductSaleSelection) {
    if (!selectedProduct || busy || refreshing || uncertain || paymentOpen) return;
    const product = selectedProduct;
    const quantityMinor = Math.round(quantity * 100);
    const isViss = isVissUnit(product.unit);
    const validSaleUnit = selection.saleUnit === "kyattha"
      ? isViss && Number.isSafeInteger(selection.saleQuantity) && selection.saleQuantity >= MIN_KYATTHA && selection.saleQuantity === quantityMinor
      : selection.saleUnit === "stock" && selection.saleQuantity === quantity && Number.isSafeInteger(quantity);
    if (!validStockQuantity(quantity) || quantityMinor < minimumMinor(product) || !validSaleUnit) {
      setError("ရောင်းချမည့် အရေအတွက် မှားနေပါသည်။");
      return;
    }
    const custom = selection.customLineTotal;
    if (custom !== undefined && (!Number.isFinite(custom) || custom <= 0 ||
        !Number.isSafeInteger(moneyToMinor(custom)) || Math.abs(custom - moneyFromMinor(moneyToMinor(custom))) > 0.000001)) {
      setError("ရောင်းဈေး မှားနေပါသည်။");
      return;
    }
    const existing = cart.find((item) => item.lineId === editingProduct);
    if (!existing && cart.length >= 100) {
      setError("အများဆုံး စာရင်း ၁၀၀ ကြောင်းသာ ထည့်နိုင်ပါသည်။");
      return;
    }
    if (!product.available || reservedMinor(cart, product.id, editingProduct) + quantityMinor > stockMinor(product.stock)) {
      setError("ပစ္စည်းလက်ကျန် မလုံလောက်ပါ။");
      return;
    }
    const nextItem: POSCartLine = {
      lineId: existing?.lineId ?? nextLineId.current++,
      product,
      qty: quantityMinor / 100,
      saleUnit: selection.saleUnit,
      saleQuantity: selection.saleQuantity,
      customLineTotal: custom,
    };
    const lineMinor = moneyToMinor(getLineTotal(nextItem));
    if (!Number.isSafeInteger(lineMinor) || lineMinor <= 0) {
      setError("ရောင်းရငွေ မှားနေပါသည်။");
      return;
    }
    invalidateRequest();
    setError("");
    setCart((previous) => existing
      ? previous.map((item) => item.lineId === existing.lineId ? nextItem : item)
      : [...previous, nextItem]);
    if (!existing) setCartPage(Math.ceil((cart.length + 1) / CART_PAGE_SIZE));
    closeProductDialog();
  }

  function removeProduct(id: number) {
    if (
      busy ||
      refreshing ||
      paymentOpen ||
      uncertain
    ) return;

    invalidateRequest();

    setCartPage(Math.min(currentCartPage, Math.max(1, Math.ceil((cart.length - 1) / CART_PAGE_SIZE))));
    setCart((previous) =>
      previous.filter(
        (item) => item.lineId !== id
      )
    );
  }

  function clearCart() {
    if (
      busy ||
      refreshing ||
      paymentOpen ||
      uncertain
    ) return;

    invalidateRequest();

    setCart([]);
    setCartPage(1);
    setPaymentPage(1);
    setError("");

    searchRef.current?.focus();
  }

  // USB / Bluetooth barcode scanner
  function handleSearch(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (locked) return;

    const text = query.trim();

    if (!text) return;

    const found = products.find(
      (product) =>
        product.barcode === text ||
        product.sku.toLowerCase() ===
          text.toLowerCase()
    );

    if (!found) {
      setError("Barcode နှင့် ကိုက်ညီသော ပစ္စည်း မတွေ့ပါ။");
      return;
    }

    addProduct(found);
    setQuery("");
    setPage(1);
  }

  async function refreshProducts() {
    if (refreshing) return;

    setRefreshing(true);

    try {
      const response = await fetch(
        "/api/pos/products",
        { cache: "no-store" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.message ||
            "Product refresh failed."
        );
      }

      if (!Array.isArray(data.products)) {
        throw new Error("Invalid products.");
      }

      const nextProducts =
        data.products as POSProduct[];

      setProducts(nextProducts);
      setPage(1);
      setCategory((current) =>
        current === "ALL" || nextProducts.some((product) => product.category === current)
          ? current : "ALL"
      );

      // Keep agreed quantities/custom totals intact. Never silently resize a sale.
      setCart((previous) => previous.map((item) => {
        const product = nextProducts.find((entry) => entry.id === item.product.id);
        return { ...item, product: product ?? { ...item.product, available: false } };
      }));
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Refresh failed."
      );
    } finally {
      setRefreshing(false);
    }
  }

  function openPayment() {
    if (
      !cart.length ||
      locked
    ) return;

    const invalid = cart.find((item) => !item.product.available ||
      reservedMinor(cart, item.product.id) > stockMinor(item.product.stock));
    if (invalid) {
      setError(`${invalid.product.name} လက်ကျန် မလုံလောက်ပါ။ Cart ကို ပြန်ပြင်ပါ။`);
      return;
    }
    setError("");
    setPaymentMethod("CASH");
    setCashGiven(String(total));
    setPaymentVerified(false);
    setPaymentPage(1);
    setPaymentOpen(true);

    invalidateRequest();
  }

  function closePayment() {
    if (busy || uncertain) return;

    setPaymentOpen(false);
    setError("");

    invalidateRequest();
  }

  async function checkout() {
    if (
      savingRef.current ||
      cart.length === 0
    ) return;

    if (
      paymentMethod === "CASH" &&
      (
        !Number.isFinite(cashAmount) ||
        cashAmount < total
      )
    ) {
      setError("လက်ခံငွေ မလုံလောက်ပါ။");
      return;
    }

    if (
      paymentMethod === "MOBILE_PAY" &&
      !paymentVerified
    ) {
      setError("ငွေလွှဲလက်ခံရရှိမှု အတည်ပြုပေးပါ။");
      return;
    }

    savingRef.current = true;

    setBusy(true);
    setError("");

    // Reuse the same request ID on retry
    const payload =
      requestRef.current ?? {
        requestId: crypto.randomUUID(),

        paymentMethod,

        cashGiven:
          paymentMethod === "CASH"
            ? cashAmount
            : total,

        expectedTotal: total,

        items: cart.map((item) => ({
          productId: item.product.id,
          qty: item.qty,
          saleUnit: item.saleUnit,
          saleQuantity: item.saleQuantity,
          customLineTotal: item.customLineTotal,
        })),
      };

    requestRef.current = payload;

    try {
      const response = await fetch(
        "/api/pos/checkout",
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify(payload),
        }
      );

      const data = await response
        .json()
        .catch(() => null);

      if (
        !response.ok ||
        !data?.ok ||
        !data?.receipt?.receiptNo
      ) {
        // A fresh request explicitly rejected before submission can be edited.
        // A previously uncertain attempt must stay locked even if retry fails preflight.
        const unknown = uncertain || data?.uncertain !== false;
        setUncertain(unknown);
        if (!unknown) requestRef.current = null;
        setError([
          data?.message || "Checkout ကို အတည်မပြုနိုင်ပါ။",
          `HTTP ${response.status} | ${data?.code || "CHECKOUT_ERROR"}`,
          data?.stage ? `Stage: ${data.stage}` : "",
          `Request ID: ${payload.requestId}`,
        ].filter(Boolean).join("\n"));
        return;
      }

      setCompleted({
        receipt: data.receipt,

        items: cart.map((item) => ({
          ...item,
        })),

        paymentMethod:
          payload.paymentMethod,

        cashGiven:
          payload.cashGiven,

        changeAmount:
          data.changeAmount ?? 0,
      });

      setCart([]);
    setCartPage(1);
    setPaymentPage(1);
      setPaymentOpen(false);
      setUncertain(false);

      requestRef.current = null;

      await refreshProducts();

    } catch (error) {
      setUncertain(true);

      setError(
        error instanceof Error
          ? error.message
          : "Checkout failed."
      );
    } finally {
      savingRef.current = false;
      setBusy(false);
    }
  }

  // Print only the completed receipt, outside the dashboard layout.
  async function printReceipt() {
    setPrintError("");
    const receipt = document.getElementById("pos-receipt");
    if (!completed || !receipt) {
      setPrintError("Print ထုတ်ရန် Receipt မတွေ့ပါ။");
      return;
    }

    // Open synchronously from the click to avoid popup blockers.
    const popup = window.open("", "_blank", "width=480,height=800");
    if (!popup) {
      setPrintError("Print Window ဖွင့်၍မရပါ။ Browser Popup ကို Allow လုပ်ပေးပါ။");
      return;
    }

    try {
      popup.opener = null;
      const doc = popup.document;
      doc.open();
      doc.write(`<!doctype html>
<html lang="my"><head><meta charset="utf-8">
<title>Binhlaig Shop Receipt</title>
<style>
  @page { size: auto; margin: 3mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: white; color: black; }
  body { font-family: "Noto Sans Myanmar", "Pyidaungsu", "Myanmar Text", Arial, sans-serif; font-size: 12px; line-height: 1.6; }
  #pos-receipt { width: 100%; max-width: 72mm; margin: 0 auto; padding: 2mm; overflow-wrap: anywhere; }
  h3 { font-size: 18px; margin: 0 0 5px; font-weight: 700; }
  p { margin: 3px 0; }
  hr { border: 0; border-top: 1px dashed black; margin: 10px 0; }
  .text-center { text-align: center; }
  .flex { display: flex; align-items: baseline; }
  .justify-between { justify-content: space-between; }
  .gap-2 { gap: 8px; }
  .flex > :first-child { min-width: 0; }
  .flex > :last-child { flex-shrink: 0; text-align: right; }
  .font-bold { font-weight: 700; }
  .text-xs { font-size: 11px; }
  .text-lg { font-size: 18px; }
  .break-all { overflow-wrap: anywhere; }
  .tabular-nums { font-variant-numeric: tabular-nums; }
  .space-y-1 > * + * { margin-top: 4px; }
  .space-y-3 > * + * { margin-top: 12px; }
  .pt-3 { padding-top: 12px; }
  #pos-receipt > .space-y-1 { break-inside: avoid; }
</style></head><body></body></html>`);
      doc.close();
      // Clone the rendered receipt; do not interpolate sale data into HTML.
      doc.body.appendChild(doc.importNode(receipt, true));
      await doc.fonts.ready;
      if (popup.closed) return;
      popup.addEventListener("afterprint", () => popup.close(), { once: true });
      popup.focus();
      popup.print();
    } catch (error) {
      console.error("[POS Receipt Print Error]", error);
      setPrintError("Receipt Print ထုတ်၍မရပါ။ ထပ်မံစမ်းကြည့်ပါ။");
      if (!popup.closed) popup.close();
    }
  }

  const locked =
    busy ||
    refreshing ||
    paymentOpen ||
    uncertain ||
    selectedProduct !== null ||
    completed !== null;

  return (
    <main className="w-full min-w-0 space-y-4 p-3 text-neutral-950 sm:p-4 lg:p-5 dark:text-neutral-50">

      {/* Error */}
      {error && !paymentOpen && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl bg-red-500/10 p-4 text-sm text-red-600 print:hidden dark:text-red-300"
        >
          <AlertCircle className="size-5 shrink-0" />
          <span className="whitespace-pre-line break-words">{error}</span>
        </div>
      )}

      {/* POS Workspace */}
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_350px] xl:grid-cols-[minmax(0,1fr)_400px] print:hidden">

        {/* Product Workspace */}
        <section className={`${panel} min-w-0 space-y-4 p-3 sm:p-4`}>

          {/* Barcode Search */}
          <form
            onSubmit={handleSearch}
            className="flex gap-2"
          >
            <div className="relative min-w-0 flex-1">

              <Search
                size={19}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
              />

              <input
                ref={searchRef}
                value={query}
                disabled={locked}
                autoComplete="off"
                aria-label="Search product or barcode"
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                }}
                placeholder="ပစ္စည်းအမည် / Barcode"
                className={`${inputClass} pl-10`}
              />

            </div>

            <button
              type="submit"
              disabled={locked}
              className={primaryButton}
              aria-label="Add scanned product"
            >
              <ScanLine size={21} />
            </button>

            <button type="button" disabled={locked} onClick={() => { invalidateRequest(); void refreshProducts(); }} title="Refresh Products" aria-label="Refresh Products" className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 transition-all hover:bg-blue-500/20 active:scale-95 disabled:opacity-40 dark:text-blue-400">
              <RefreshCw size={19} className={refreshing ? "animate-spin" : ""} />
            </button>
          </form>

          {/* Categories */}
          <div className="flex gap-2 overflow-x-auto pb-2">

            {categories.map((item) => (
              <button
                key={item}
                type="button"
                disabled={locked}
                aria-pressed={category === item}
                onClick={() => {
                  setCategory(item);
                  setPage(1);
                }}
                className={`shrink-0 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors ${
                  category === item
                    ? "bg-blue-600 text-white"
                    : "bg-neutral-100 text-neutral-600 hover:bg-blue-100 dark:bg-white/5 dark:text-neutral-300"
                }`}
              >
                {categoryLabels[item] || item}
              </button>
            ))}

          </div>

          {/* Catalog toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500">
            <span aria-live="polite" className="tabular-nums">
              Products: {totalProducts === 0 ? 0 : startIndex + 1}–{endIndex} / {totalProducts}
            </span>
            <label className="flex items-center gap-2">
              <span>Per page</span>
              <select
                aria-label="Products per page"
                value={pageSize}
                disabled={locked}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setPage(1);
                }}
                className="h-9 rounded-lg border border-neutral-200 bg-white px-2 text-xs text-neutral-800 dark:border-white/10 dark:bg-neutral-900 dark:text-neutral-100"
              >
                {PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </label>
          </div>

          {/* Compact product cards: responsive to the catalog's actual width */}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,120px),1fr))] gap-3 p-1">
            {paginatedProducts.map((product) => {
              const inCart = reservedMinor(cart, product.id) / 100;
              const remainingMinor = Math.max(0, stockMinor(product.stock) - Math.round(inCart * 100));
              const outOfStock = !product.available || stockMinor(product.stock) < minimumMinor(product);
              const disabled = locked || outOfStock || remainingMinor < minimumMinor(product);

              return (
                <button
                  key={product.id}
                  type="button"
                  disabled={disabled}
                  title={product.name}
                  aria-label={`${product.name}, ${formatMoney(product.price)} / ${product.unit || "Unit"}`}
                  onClick={() => addProduct(product)}
                  className={`group relative isolate flex min-h-[148px] min-w-0 flex-col overflow-hidden rounded-xl p-2.5 text-left ring-1 touch-manipulation transition-all duration-300 ease-out enabled:hover:-translate-y-0.5 enabled:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-blue-500 disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:transition-none motion-reduce:transform-none ${inCart > 0 ? "bg-blue-50 ring-blue-400/70 shadow-[0_0_26px_rgba(59,130,246,0.35)] dark:bg-blue-950/40 dark:ring-blue-400/70" : "bg-linear-to-b from-white to-blue-50/40 ring-blue-200/70 shadow-[0_0_26px_rgba(59,130,246,0.15)] enabled:hover:ring-blue-400/80 enabled:hover:shadow-[0_0_26px_rgba(59,130,246,0.35)] dark:from-neutral-900 dark:to-blue-950/30 dark:ring-blue-500/40 dark:shadow-[0_0_26px_rgba(59,130,246,0.35)]"}`}
                >
                  <div aria-hidden="true" className="pointer-events-none absolute -top-10 left-1/2 -z-10 h-28 w-28 -translate-x-1/2 rounded-full bg-blue-400/15 blur-2xl dark:bg-blue-500/25" />
                  <div className="relative flex h-16 w-full shrink-0 items-center justify-center">
                    <div className="flex size-[52px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/60 dark:bg-white/5">
                      {product.image ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img src={product.image} alt="" loading="lazy" draggable={false} className="h-full w-full object-contain drop-shadow-md transition-transform duration-300 group-enabled:group-hover:scale-[1.08] motion-reduce:transition-none" />
                      ) : <Package className="size-8 text-blue-500/60 dark:text-blue-400/70" />}
                    </div>
                    {inCart > 0 && <span className="absolute -right-1 -top-1 max-w-full truncate rounded-md bg-blue-600 px-1.5 py-1 text-[10px] font-semibold text-white shadow-md">{quantityLabel({ product, qty: inCart })}</span>}
                  </div>
                  <h3 className="mt-1 line-clamp-2 min-h-8 wrap-break-word text-xs font-semibold leading-4 text-neutral-800 dark:text-neutral-100">{product.name}</h3>
                  <p className="mt-1 truncate text-sm font-bold tabular-nums text-blue-600 dark:text-blue-400">
                    {formatMoney(product.price)} <span className="text-[10px] font-normal text-neutral-500">/ {product.unit || "Unit"}</span>
                  </p>
                  <p className={`mt-auto truncate text-[10px] tabular-nums ${outOfStock || remainingMinor < minimumMinor(product) ? "text-red-500" : "text-neutral-500 dark:text-neutral-400"}`}>
                    {outOfStock ? "Out of Stock" : `Stock: ${formatMoney(remainingMinor / 100)} ${product.unit || ""}`}
                  </p>
                </button>
              );
            })}
          </div>

          {totalProducts === 0 ? (
            <div className="flex flex-col items-center gap-3 py-12 text-neutral-400">
              <Package size={32} />
              <p className="text-sm">ကုန်ပစ္စည်း မတွေ့ပါ။</p>
              <button type="button" disabled={locked} className={buttonClass} onClick={() => { setQuery(""); setCategory("ALL"); setPage(1); }}>အားလုံးပြရန်</button>
            </div>
          ) : (
            <nav aria-label="Product pagination" className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200/70 pt-3 dark:border-white/10">
              <span className="text-xs tabular-nums text-neutral-500">Page {currentPage} of {totalPages}</span>
              <div className="flex flex-wrap items-center gap-1">
                <button type="button" aria-label="Previous page" disabled={locked || currentPage === 1} onClick={() => setPage(currentPage - 1)} className={`${buttonClass} min-h-9 px-2`}>
                  <ChevronLeft size={16} />
                </button>
                {visiblePages.map((value, index) => (
                  <span key={value} className="flex items-center gap-1">
                    {index > 0 && value - visiblePages[index - 1] > 1 && <span aria-hidden="true" className="px-1 text-xs text-neutral-400">…</span>}
                    <button type="button" aria-label={`Page ${value}`} aria-current={value === currentPage ? "page" : undefined} disabled={locked} onClick={() => setPage(value)} className={`min-h-9 min-w-9 rounded-lg px-2 text-xs font-semibold tabular-nums touch-manipulation disabled:opacity-50 ${value === currentPage ? "bg-blue-600 text-white" : "bg-neutral-100 hover:bg-blue-100 dark:bg-white/10 dark:hover:bg-white/15"}`}>
                      {value}
                    </button>
                  </span>
                ))}
                <button type="button" aria-label="Next page" disabled={locked || currentPage === totalPages} onClick={() => setPage(currentPage + 1)} className={`${buttonClass} min-h-9 px-2`}>
                  <ChevronRight size={16} />
                </button>
              </div>
            </nav>
          )}

        </section>

        {/* Shopping Cart */}
        <aside className={`${panel} min-w-0 overflow-hidden lg:sticky lg:top-4`}>

          {/* Cart Header */}
          <div className="flex items-center justify-between border-b border-neutral-200/70 p-4 dark:border-white/10">

            <div className="flex items-center gap-2">
              <ShoppingCart
                size={21}
                className="text-blue-600"
              />

              <h2 className="font-semibold">
                Current Sale
              </h2>
            </div>

            <span className="rounded-lg bg-blue-500/10 px-3 py-1.5 text-xs font-semibold text-blue-600">
              {cart.length} Items
            </span>

          </div>

          {/* Cart List */}
          <div className="min-h-0 max-h-[44dvh] space-y-2 overflow-y-auto overscroll-contain p-3">

            {visibleCart.map((item) => (
              <div
                key={item.lineId}
                className="rounded-xl bg-white p-3 ring-1 ring-black/5 dark:bg-white/5 dark:ring-white/5"
              >

                <div className="flex items-start justify-between gap-2">

                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold">
                      {item.product.name}
                    </h3>

                    {hasPriceOverride(item) && (
                      <p className="mt-1 text-xs text-neutral-500 line-through">မူလစုစုပေါင်း {formatMoney(getOriginalLineTotal(item))} ကျပ်</p>
                    )}
                    <p className={`mt-1 text-xs ${hasPriceOverride(item) ? "font-semibold text-amber-600 dark:text-amber-400" : "text-neutral-500"}`}>
                      {formatMoney(getEffectiveUnitPrice(item))} / {item.product.unit || "Unit"}
                    </p>
                    {hasPriceOverride(item) && <p className="text-xs text-amber-600">စိတ်ကြိုက်ရောင်းဈေး</p>}
                  </div>

                  <button
                    type="button"
                    disabled={locked}
                    aria-label={`Remove ${item.product.name}`}
                    onClick={() =>
                      removeProduct(item.lineId)
                    }
                    className="rounded-lg p-2 text-red-500 hover:bg-red-500/10 disabled:opacity-30"
                  >
                    <Trash2 size={16} />
                  </button>

                </div>

                <div className="mt-3 flex items-center justify-between gap-2">

                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => editProduct(item)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-blue-500/10 px-3 py-2 text-sm font-semibold text-blue-600 disabled:opacity-40 dark:text-blue-400"
                    aria-label={`Edit ${item.product.name}`}
                  >
                    <Pencil size={16} />
                    {quantityLabel(item)}
                  </button>

                  <p className="text-sm font-semibold tabular-nums">
                    {formatMoney(getLineTotal(item))}
                  </p>

                </div>

              </div>
            ))}

            {cart.length === 0 && (
              <div className="flex min-h-52 flex-col items-center justify-center gap-3 text-neutral-400">

                <ShoppingCart className="size-12 opacity-40" />

                <p className="text-sm">
                  Cart is empty
                </p>

                <p className="text-xs">
                  ကုန်ပစ္စည်း ရွေးချယ်ပေးပါ။
                </p>

              </div>
            )}

          </div>

          {cart.length > 0 && (
              <nav aria-label="Cart" className="flex items-center justify-between gap-2 border-t border-neutral-200/70 px-3 py-2 dark:border-white/10">
                <button type="button" aria-label="Previous Cart page" disabled={locked || currentCartPage === 1} onClick={() => setCartPage(currentCartPage - 1)} className={`${buttonClass} min-h-12 min-w-12 touch-manipulation`}><ChevronLeft size={20} /></button>
                <div className="min-w-0 text-center tabular-nums" aria-live="polite">
                  <p className="text-xs font-semibold">{(currentCartPage - 1) * CART_PAGE_SIZE + 1}–{Math.min(currentCartPage * CART_PAGE_SIZE, cart.length)} / {cart.length}</p>
                  <p className="text-[11px] text-neutral-500">Page {currentCartPage} / {cartPages}</p>
                </div>
                <button type="button" aria-label="Next Cart page" disabled={locked || currentCartPage === cartPages} onClick={() => setCartPage(currentCartPage + 1)} className={`${buttonClass} min-h-12 min-w-12 touch-manipulation`}><ChevronRight size={20} /></button>
              </nav>
            )}

          {/* Checkout Summary */}
          <div className="space-y-4 border-t border-neutral-200/70 p-4 dark:border-white/10">

            <div className="flex justify-between text-sm">
              <span className="text-neutral-500">
                Subtotal
              </span>

              <span className="tabular-nums">
                {formatMoney(total)}
              </span>
            </div>

            <div className="flex justify-between text-sm">
              <span className="text-neutral-500">
                Tax
              </span>

              <span>0</span>
            </div>

            <div className="rounded-xl bg-blue-500/5 p-4 dark:bg-blue-500/10">

              <p className="text-xs text-neutral-500">
                စုစုပေါင်းကျသင့်ငွေ
              </p>

              <p className="mt-2 text-3xl font-bold tracking-tight tabular-nums text-blue-600 dark:text-blue-400">
                {formatMoney(total)}
              </p>

            </div>

            <button
              type="button"
              disabled={
                cart.length === 0 || locked
              }
              onClick={openPayment}
              className={`${primaryButton} min-h-14 w-full`}
            >
              <Wallet size={21} />
              ငွေရှင်းမည်
            </button>

            <button
              type="button"
              disabled={
                cart.length === 0 || locked
              }
              onClick={clearCart}
              className={`${buttonClass} w-full`}
            >
              <Trash2 size={16} />
              Clear Cart
            </button>

          </div>

        </aside>

      </div>

      {/* Product Sale Dialog */}
      {selectedProduct && (
        <ProductSaleDialog
          key={`${selectedProduct.id}-${editingProduct ?? "new"}`}
          product={selectedProduct}
          availableStock={Math.max(0, stockMinor(selectedProduct.stock) - reservedMinor(cart, selectedProduct.id, editingProduct)) / 100}
          initialQuantity={cart.find((item) => item.lineId === editingProduct)?.qty}
          initialSaleUnit={cart.find((item) => item.lineId === editingProduct)?.saleUnit}
          initialCustomLineTotal={cart.find((item) => item.lineId === editingProduct)?.customLineTotal}
          onClose={closeProductDialog}
          onConfirm={confirmProduct}
        />
      )}

      {/* Payment Dialog — tablet responsive */}
      {paymentOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-black/60 p-2 backdrop-blur-sm sm:p-4 print:hidden">
          <section role="dialog" aria-modal="true" aria-labelledby="payment-title"
            className="flex max-h-[calc(100dvh-1rem)] w-full max-w-[960px] min-w-0 flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-blue-500/20 dark:bg-neutral-950 sm:max-h-[calc(100dvh-2rem)]"
            onKeyDown={(event) => { if (event.key === 'Escape' && !busy && !uncertain) closePayment(); }}>
            <div className="flex shrink-0 items-center justify-between border-b border-neutral-200/70 px-4 py-3 dark:border-white/10 sm:px-6">

              <div>
                <h2 id="payment-title" className="text-xl font-semibold">
                  Payment
                </h2>

                <p className="mt-1 text-xs text-neutral-500">
                  ငွေပေးချေမှု
                </p>
              </div>

              <button
                type="button"
                disabled={busy || uncertain}
                onClick={closePayment}
                aria-label="Close payment"
                className={`${buttonClass} size-12 touch-manipulation`}
              >
                <X size={20} />
              </button>

            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-5">
              <div className="grid min-w-0 items-start gap-3 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] sm:gap-4">
                <div className="min-w-0 space-y-3">
            <div className="rounded-xl bg-blue-500/10 p-4 text-center">

              <p className="text-sm text-neutral-500">
                Amount Due
              </p>

              <p className="mt-1 break-all text-4xl font-bold tabular-nums text-blue-600 dark:text-blue-400">
                {formatMoney(total)}
              </p>

            </div>

            {/* Payment Methods */}
            <div className="grid grid-cols-2 gap-3">

              {([
                ["CASH", "Cash", Banknote],
                ["MOBILE_PAY", "Mobile Pay", Smartphone],
              ] as const).map(
                ([value, label, Icon]) => (
                  <button
                    key={value}
                    type="button"
                    disabled={busy || uncertain}
                    onClick={() => {
                      setPaymentMethod(value);
                      setPaymentVerified(false);
                      invalidateRequest();
                    }}
                    className={`flex min-h-16 flex-row items-center justify-center gap-2 rounded-xl touch-manipulation ring-1 ${
                      paymentMethod === value
                        ? "bg-blue-500/10 text-blue-600 ring-blue-500"
                        : "bg-neutral-100 ring-transparent dark:bg-white/5"
                    }`}
                  >
                    <Icon size={26} />

                    <span className="text-sm font-semibold">
                      {label}
                    </span>
                  </button>
                )
              )}

            </div>

                  <div className="rounded-xl bg-neutral-100 p-3 dark:bg-white/5">
                    <p className="mb-2 text-xs font-semibold text-neutral-500">Current Sale · {cart.length} Items</p>
                    <div className="max-h-[220px] space-y-2 overflow-y-auto overscroll-contain">
                      {visiblePaymentCart.map((item) => (
                        <div key={item.lineId} className="flex items-start justify-between gap-2 text-sm">
                          <div className="min-w-0"><p className="break-words font-medium">{item.product.name}</p><p className="text-xs text-neutral-500">{quantityLabel(item)}</p></div>
                          <span className="shrink-0 tabular-nums">{formatMoney(getLineTotal(item))}</span>
                        </div>
                      ))}
                    </div>
                    {cart.length > 0 && (
              <nav aria-label="Payment items" className="flex items-center justify-between gap-2 border-t border-neutral-200/70 px-3 py-2 dark:border-white/10">
                <button type="button" aria-label="Previous Payment items page" disabled={busy || currentPaymentPage === 1} onClick={() => setPaymentPage(currentPaymentPage - 1)} className={`${buttonClass} min-h-12 min-w-12 touch-manipulation`}><ChevronLeft size={20} /></button>
                <div className="min-w-0 text-center tabular-nums" aria-live="polite">
                  <p className="text-xs font-semibold">{(currentPaymentPage - 1) * CART_PAGE_SIZE + 1}–{Math.min(currentPaymentPage * CART_PAGE_SIZE, cart.length)} / {cart.length}</p>
                  <p className="text-[11px] text-neutral-500">Page {currentPaymentPage} / {cartPages}</p>
                </div>
                <button type="button" aria-label="Next Payment items page" disabled={busy || currentPaymentPage === cartPages} onClick={() => setPaymentPage(currentPaymentPage + 1)} className={`${buttonClass} min-h-12 min-w-12 touch-manipulation`}><ChevronRight size={20} /></button>
              </nav>
            )}
                  </div>
                </div>
                <div className="min-w-0 rounded-xl bg-neutral-50 p-3 ring-1 ring-neutral-200/70 dark:bg-white/5 dark:ring-white/10 sm:p-4">
            {paymentMethod === "CASH" ? (
              <div className="space-y-3">

                <label
                  htmlFor="cash-received"
                  className="text-sm font-medium"
                >
                  လက်ခံရရှိငွေ
                </label>

                <input
                  id="cash-received"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  disabled={busy || uncertain}
                  value={cashGiven}
                  onChange={(event) => {
                    setCashGiven(event.target.value);
                    invalidateRequest();
                  }}
                  className={`${inputClass} h-14 text-right text-2xl font-semibold tabular-nums`}
                />

                {/* Quick Cash Buttons */}
                <div className="grid grid-cols-3 gap-2">

                  {[1000, 5000, 10000, 20000, 50000].map(
                    (amount) => (
                      <button
                        key={amount}
                        type="button"
                        disabled={busy || uncertain}
                        onClick={() => {
                          setCashGiven(String(amount));
                          invalidateRequest();
                        }}
                        className={`${buttonClass} min-h-12 touch-manipulation tabular-nums`}
                      >
                        {formatMoney(amount)}
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    disabled={busy || uncertain}
                    onClick={() => {
                      setCashGiven(String(total));
                      invalidateRequest();
                    }}
                    className="min-h-12 touch-manipulation rounded-lg bg-blue-500/10 px-3 py-2 text-sm font-semibold text-blue-600"
                  >
                    Exact
                  </button>

                </div>

                {/* Change */}
                <div className="flex items-center justify-between rounded-xl bg-emerald-500/10 p-4">

                  <span className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                    ပြန်အမ်းငွေ
                  </span>

                  <span className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatMoney(change)}
                  </span>

                </div>

              </div>
            ) : (
              <label className="flex items-start gap-3 rounded-xl bg-neutral-100 p-4 text-sm dark:bg-white/5">

                <input
                  type="checkbox"
                  disabled={busy || uncertain}
                  checked={paymentVerified}
                  onChange={(event) =>
                    setPaymentVerified(
                      event.target.checked
                    )
                  }
                  className="mt-1 size-6 shrink-0"
                />

                Mobile Banking မှ ငွေလွှဲရရှိပြီးကြောင်း အတည်ပြုပါသည်။

              </label>
            )}

                </div>
              </div>
              <div className="mt-3 space-y-2">
            {error && (
              <p
                role="alert"
                className="whitespace-pre-line break-all rounded-xl bg-red-500/10 p-3 text-sm text-red-500"
              >
                {error}
              </p>
            )}

            {uncertain && (
              <p className="text-xs leading-relaxed text-amber-600">
                Receipt သိမ်းဆည်းမှုကို အတည်မပြုနိုင်သေးပါ။
                Receipt စာရင်းကို စစ်ဆေးပါ။
                ပြန်စမ်းပါက မူလ Request ID ကို အသုံးပြုပါမည်။
              </p>
            )}

              </div>
            </div>
            <footer className="grid shrink-0 grid-cols-[1fr_2fr] gap-2 border-t border-neutral-200/70 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-white/10 dark:bg-neutral-950 sm:px-5">
              <button type="button" disabled={busy || uncertain} onClick={closePayment} className={`${buttonClass} min-h-14 touch-manipulation`}>ပယ်ဖျက်မည်</button>
            <button
              type="button"
              disabled={
                busy ||
                (
                  paymentMethod === "CASH" &&
                  (
                    !Number.isFinite(cashAmount) ||
                    cashAmount < total
                  )
                ) ||
                (
                  paymentMethod === "MOBILE_PAY" &&
                  !paymentVerified
                )
              }
              onClick={checkout}
              className={`${primaryButton} min-h-14 w-full touch-manipulation`}
            >
              {busy ? (
                <Loader2 className="size-5 animate-spin" />
              ) : (
                <CheckCircle2 size={21} />
              )}

              {busy
                ? "Processing..."
                : uncertain
                  ? "Retry Same Payment"
                  : "ငွေရှင်းမှု အတည်ပြုမည်"}
            </button>

            </footer>
          </section>
        </div>
      )}

      {/* Receipt Dialog */}
      {completed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-3 backdrop-blur-sm print:static print:bg-transparent print:p-0">

          <section className="max-h-[92dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl bg-white p-5 text-neutral-950 shadow-xl print:max-h-none print:max-w-none print:overflow-visible print:rounded-none print:p-0 print:shadow-none">

            <div className="space-y-3 text-center print:hidden">

              <CheckCircle2 className="mx-auto size-14 text-emerald-500" />

              <h2 className="text-xl font-semibold">
                Payment Successful
              </h2>

              <p className="text-sm text-neutral-500">
                ငွေရှင်းပြီးပါပြီ။
              </p>

            </div>

            {/* Printable Receipt */}
            <div id="pos-receipt" className="space-y-3 border border-dashed border-neutral-300 p-4 print:border-0">

              <div className="text-center">

                <h3 className="text-lg font-bold">
                  Binhlaig Shop
                </h3>

                <p className="mt-1 text-xs">
                  Sales Receipt
                </p>

                <p className="mt-2 break-all text-[10px]">
                  {completed.receipt.receiptNo}
                </p>

                <p className="mt-1 text-[10px]">
                  {completed.receipt.createdAt}
                </p>

              </div>

              <hr className="border-dashed" />

              {completed.items.map((item) => (
                <div
                  key={item.lineId}
                  className="space-y-1 text-xs"
                >
                  <p>{item.product.name}</p>

                  <div className="flex justify-between gap-2">

                    <span>
                      {quantityLabel(item)}
                      {" · "}
                      {formatMoney(getEffectiveUnitPrice(item))} / {item.product.unit || "Unit"}
                    </span>

                    <span className="tabular-nums">
                      {formatMoney(getLineTotal(item))}
                    </span>

                  </div>
                </div>
              ))}

              <hr className="border-dashed" />

              <div className="flex justify-between font-bold">
                <span>Total</span>
                <span>
                  {formatMoney(
                    completed.receipt.grandTotal
                  )}
                </span>
              </div>

              <div className="flex justify-between text-xs">
                <span>Payment</span>
                <span>{completed.paymentMethod}</span>
              </div>

              <div className="flex justify-between text-xs">
                <span>Received</span>
                <span>
                  {formatMoney(completed.cashGiven)}
                </span>
              </div>

              <div className="flex justify-between text-xs">
                <span>Change</span>
                <span>
                  {formatMoney(completed.changeAmount)}
                </span>
              </div>

              <p className="pt-3 text-center text-xs">
                Thank you for shopping!
              </p>

            </div>

            {printError && (
              <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">
                {printError}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3 print:hidden">

              <button
                type="button"
                onClick={() => void printReceipt()}
                className={buttonClass}
              >
                <Printer size={18} />
                Print Receipt
              </button>

              <button
                type="button"
                onClick={() => {
                  setPrintError("");
                  setCompleted(null);
                  searchRef.current?.focus();
                }}
                className={primaryButton}
              >
                New Sale
              </button>

            </div>

          </section>

        </div>
      )}

    </main>
  );
}
