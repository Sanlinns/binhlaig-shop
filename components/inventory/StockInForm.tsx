"use client";
import { useMoneyFormatter } from "@/components/currency/CurrencyProvider";


import {
  useMemo,
  useRef,
  useState,
} from "react";

import Link from "next/link";

import {
  ArrowLeft,
  ArrowRight,
  Package,
  PackagePlus,
  Search,
  CheckCircle2,
  TriangleAlert,
  RefreshCw,
  Boxes,
  X,
  Check,
  LoaderCircle,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import {
  type InventoryProduct,
  type InventoryResponse,
  type StockInRequest,
  type StockInResponse,
  formatQuantity,
  } from "@/lib/inventory/types";

/* ========================================
   DESIGN SYSTEM
======================================== */

const panel = `
  min-w-0 rounded-xl
  bg-white/75
  shadow-sm backdrop-blur-xl
  dark:bg-neutral-900/70
`;

const inputClass = `
  min-h-11 w-full min-w-0
  rounded-lg bg-neutral-100
  px-3 text-sm outline-none
  transition-all
  focus:ring-2 focus:ring-blue-500/40
  disabled:opacity-50
  dark:bg-white/5
`;

const buttonClass = `
  inline-flex min-h-10
  items-center justify-center gap-2
  rounded-lg bg-neutral-100
  px-3 text-sm font-medium
  transition-colors
  hover:bg-neutral-200
  disabled:cursor-not-allowed
  disabled:opacity-40
  dark:bg-white/5
  dark:hover:bg-white/10
`;

const primaryButton = `
  inline-flex min-h-12
  items-center justify-center gap-2
  rounded-xl bg-blue-600
  px-4 text-sm font-semibold
  text-white transition-all
  hover:bg-blue-700
  disabled:cursor-not-allowed
  disabled:opacity-40
`;

/* ========================================
   QUANTITY HELPERS
======================================== */

function readQuantity(value: string) {
  const text = value.trim();

  if (
    !/^\d+(?:\.\d{1,2})?$/.test(text)
  ) {
    return null;
  }

  const quantity = Number(text);

  if (
    !Number.isFinite(quantity) ||
    quantity <= 0 ||
    quantity > 9999999999.99
  ) {
    return null;
  }

  return quantity;
}

function addQuantity(
  first: number,
  second: number
) {
  return (
    Math.round(first * 100) +
    Math.round(second * 100)
  ) / 100;
}

/* ========================================
   PRODUCT IMAGE
======================================== */

function ProductImage({
  product,
  large = false,
}: {
  product: InventoryProduct;
  large?: boolean;
}) {


  const [failed, setFailed] =
    useState(false);

  return (
    <div
      className={`
        flex shrink-0 items-center
        justify-center overflow-hidden
        rounded-xl
        bg-blue-500/5
        dark:bg-blue-500/10

        ${large ? "size-16" : "size-12"}
      `}
    >
      {product.image && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          onError={() => setFailed(true)}
          className="
            size-full object-contain
          "
        />
      ) : (
        <Package
          size={large ? 30 : 23}
          className="text-blue-500/70"
        />
      )}
    </div>
  );
}

/* ========================================
   MAIN COMPONENT
======================================== */

export default function StockInForm({
  initialData,
}: {
  initialData: InventoryResponse;
}) {
  const { formatMoney } = useMoneyFormatter();

  const [data, setData] =
    useState(initialData);

  const [query, setQuery] =
    useState("");

  const [category, setCategory] =
    useState("ALL");

  const [selectedId, setSelectedId] =
    useState<number | null>(null);

  const [quantity, setQuantity] =
    useState("");

  const [reason, setReason] =
    useState("ကုန်ပစ္စည်းထပ်မံဝယ်ယူခြင်း");

  const [page, setPage] =
    useState(1);

  const [pageSize, setPageSize] =
    useState(12);

  const [busy, setBusy] =
    useState(false);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [needsRefresh, setNeedsRefresh] =
    useState(false);

  const [pending, setPending] =
    useState<StockInRequest | null>(null);

  const pendingRef =
    useRef<StockInRequest | null>(null);

  const savingRef = useRef(false);

  const refreshingRef = useRef(false);

  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const products = data.products;

  const locked =
    busy ||
    refreshing ||
    pending !== null;

  /* ======================================
     SELECTED PRODUCT
  ====================================== */

  const selectedProduct =
    products.find(
      (product) =>
        product.id === selectedId
    ) ?? null;

  const stockInQuantity =
    readQuantity(quantity);

  const previewQuantity =
    stockInQuantity ?? 0;

  const newRemainingStock =
    selectedProduct
      ? addQuantity(
          selectedProduct.remainingStock,
          previewQuantity
        )
      : 0;

  const newTotalStock =
    selectedProduct
      ? addQuantity(
          selectedProduct.totalStock,
          previewQuantity
        )
      : 0;

  const validStockLimit =
    newRemainingStock <= 9999999999.99 &&
    newTotalStock <= 9999999999.99;

  const canSubmit =
    selectedProduct !== null &&
    !!selectedProduct.unit.trim() &&
    stockInQuantity !== null &&
    reason.trim().length > 0 &&
    reason.trim().length <= 500 &&
    validStockLimit &&
    !locked &&
    !needsRefresh;

  /* ======================================
     PRODUCT FILTER
  ====================================== */

  const categories = useMemo(() => {
    return Array.from(
      new Set(
        products.map(
          (product) => product.category
        )
      )
    ).sort();
  }, [products]);

  const filteredProducts =
    useMemo(() => {
      const keyword =
        query.trim().toLowerCase();

      return products.filter(
        (product) => {
          const matchesQuery =
            !keyword ||
            [
              product.name,
              product.sku,
              product.barcode,
            ].some((value) =>
              value
                .toLowerCase()
                .includes(keyword)
            );

          const matchesCategory =
            category === "ALL" ||
            product.category === category;

          return (
            matchesQuery &&
            matchesCategory
          );
        }
      );
    }, [products, query, category]);

  /* ======================================
     PAGINATION
  ====================================== */

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredProducts.length / pageSize
    )
  );

  const currentPage = Math.min(
    page,
    totalPages
  );

  const startIndex =
    (currentPage - 1) * pageSize;

  const visibleProducts =
    filteredProducts.slice(
      startIndex,
      startIndex + pageSize
    );

  /* ======================================
     SELECT PRODUCT
  ====================================== */

  function selectProduct(
    product: InventoryProduct
  ) {
    if (locked) return;

    setSelectedId(product.id);
    setQuantity("");
    setError("");
    setSuccess("");
  }

  /* ======================================
     REFRESH INVENTORY
  ====================================== */

  async function loadLatestInventory() {
    const response = await fetch(
      "/api/inventory",
      {
        method: "GET",
        cache: "no-store",
        credentials: "same-origin",

        signal:
          AbortSignal.timeout(25000),
      }
    );

    const result = await response
      .json()
      .catch(() => null);

    if (
      !response.ok ||
      !Array.isArray(result?.products) ||
      typeof result?.updatedAt !== "string"
    ) {
      throw new Error(
        result?.message ||
          `Inventory API Error (${response.status})`
      );
    }

    setData(result as InventoryResponse);
    setNeedsRefresh(false);
  }

  async function refreshInventory() {
    if (
      refreshingRef.current ||
      savingRef.current ||
      pendingRef.current
    ) {
      return;
    }

    refreshingRef.current = true;

    setRefreshing(true);
    setError("");

    try {
      await loadLatestInventory();

    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Inventory Update မလုပ်နိုင်ပါ။"
      );

    } finally {
      refreshingRef.current = false;
      setRefreshing(false);
    }
  }

  /* ======================================
     RESET FORM
  ====================================== */

  function resetForm() {
    if (
      locked ||
      pendingRef.current
    ) {
      return;
    }

    setSelectedId(null);
    setQuantity("");

    setReason(
      "ကုန်ပစ္စည်းထပ်မံဝယ်ယူခြင်း"
    );

    setError("");
    setSuccess("");
  }

  /* ======================================
     CONFIRM DIALOG
  ====================================== */

  function openConfirm() {
    if (
      !canSubmit ||
      pendingRef.current
    ) {
      return;
    }

    dialogRef.current?.showModal();
  }

  /* ======================================
     STOCK IN SUBMISSION
  ====================================== */

  async function submitStockIn(
    payload: StockInRequest
  ) {
    if (
      savingRef.current ||
      refreshingRef.current
    ) {
      return;
    }

    const isRetry =
      pendingRef.current !== null;

    savingRef.current = true;

    pendingRef.current = payload;

    setPending(payload);
    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        "/api/inventory/stock-in",
        {
          method: "POST",

          credentials: "same-origin",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify(payload),

          signal:
            AbortSignal.timeout(30000),
        }
      );

      const result = await response
        .json()
        .catch(() => null);

      /* Definitively rejected new request */

      if (
        !isRetry &&
        [400, 401, 403, 404, 422].includes(
          response.status
        )
      ) {
        pendingRef.current = null;
        setPending(null);

        throw new Error(
          result?.message ||
            `Stock In Error (${response.status})`
        );
      }

      if (
        !response.ok ||
        result?.success !== true ||
        result?.product?.id !==
          payload.productId
      ) {
        throw new Error(
          result?.message ||
            `Stock In Error (${response.status})`
        );
      }

      const saved =
        result as StockInResponse;

      /* Confirmed successful request */

      pendingRef.current = null;
      setPending(null);

      setNeedsRefresh(true);

      setQuantity("");

      setSuccess(
        `${saved.product.name} — ` +
        `${formatQuantity(payload.quantity)} ` +
        `${saved.product.unit} ` +
        "ဖြည့်သွင်းပြီးပါပြီ။"
      );

      /*
       * Refresh latest product list.
       * A retry response may contain an older
       * product snapshot.
       */

      try {
        await loadLatestInventory();

      } catch {
        setError(
          "Stock In သိမ်းဆည်းပြီးပါပြီ။ " +
          "လက်ရှိ Stock ကို Refresh ပြန်လုပ်ပေးပါ။"
        );
      }

    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Stock In အခြေအနေ မသေချာပါ။"
      );

    } finally {
      savingRef.current = false;
      setBusy(false);
    }
  }

  function confirmStockIn() {
    if (
      !canSubmit ||
      !selectedProduct ||
      stockInQuantity === null ||
      pendingRef.current ||
      savingRef.current
    ) {
      return;
    }

    const payload: StockInRequest = {
      requestId: crypto.randomUUID(),

      productId: selectedProduct.id,

      quantity: stockInQuantity,

      reason: reason.trim(),
    };

    dialogRef.current?.close();

    void submitStockIn(payload);
  }

  function retryStockIn() {
    const payload = pendingRef.current;

    if (!payload || savingRef.current) {
      return;
    }

    // Reuse exact original request.
    void submitStockIn(payload);
  }

  /* ======================================
     RENDER
  ====================================== */

  return (
    <main
      className="
        mx-auto flex w-full min-w-0
        flex-col gap-3 px-2
        pb-28 pt-2 sm:px-4
        text-neutral-950
        dark:text-neutral-50
      "
    >
      {/* HEADER */}

      <header
        className="
          flex flex-wrap items-center
          justify-between gap-3
        "
      >
        <div className="flex items-center gap-3">

          {!pending ? (
            <Link
              href="/dashboard/inventory"
              aria-label="Back to inventory"
              className={buttonClass}
            >
              <ArrowLeft size={19} />
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className={buttonClass}
              aria-label="Pending stock request"
            >
              <ArrowLeft size={19} />
            </button>
          )}

          <div
            className="
              flex size-11 items-center
              justify-center rounded-xl
              bg-blue-500/10
              text-blue-500
            "
          >
            <PackagePlus size={23} />
          </div>

          <div>
            <h1 className="text-lg font-semibold">
              Stock In Management
            </h1>

            <p className="text-xs text-neutral-500">
              Binhlaig Shop ·
              ကုန်ပစ္စည်းဖြည့်သွင်းခြင်း
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={locked}
          onClick={refreshInventory}
          className={buttonClass}
        >
          <RefreshCw
            size={16}
            className={
              refreshing
                ? "animate-spin"
                : ""
            }
          />

          {refreshing
            ? "Updating..."
            : "Refresh"}
        </button>
      </header>

      {/* SUCCESS MESSAGE */}

      {success && (
        <div
          role="status"
          className="
            flex items-center gap-3
            rounded-xl
            bg-emerald-500/10 p-4
            text-sm text-emerald-600
            dark:text-emerald-400
          "
        >
          <CheckCircle2
            size={22}
            className="shrink-0"
          />

          <p>{success}</p>
        </div>
      )}

      {/* ERROR MESSAGE */}

      {error && (
        <div
          role="alert"
          className="
            flex items-start gap-3
            rounded-xl bg-red-500/10
            p-4 text-sm text-red-600
            dark:text-red-400
          "
        >
          <TriangleAlert
            size={20}
            className="shrink-0"
          />

          <p>{error}</p>
        </div>
      )}

      {/* PENDING REQUEST */}

      {pending && !busy && (
        <section
          className="
            rounded-xl
            bg-amber-500/10 p-4
            text-amber-700
            dark:text-amber-400
          "
        >
          <h2 className="text-sm font-semibold">
            Stock In အခြေအနေ မသေချာပါ။
          </h2>

          <p className="mt-2 text-xs">
            Request အသစ် မပြုလုပ်ပါနှင့်။
            မူလ Request ID ဖြင့် Retry လုပ်ပါ။
            အခြေအနေ မရှင်းမချင်း Page ကို
            Reload သို့မဟုတ် ပိတ်ခြင်း မလုပ်ပါနှင့်။
          </p>

          <p
            className="
              mt-2 break-all font-mono
              text-[10px]
            "
          >
            Request ID: {pending.requestId}
          </p>

          <button
            type="button"
            onClick={retryStockIn}
            className={`
              ${buttonClass} mt-3
            `}
          >
            <RefreshCw size={16} />
            Retry Same Request
          </button>
        </section>
      )}

      {/* MAIN LAYOUT */}

      <div
        className="
          grid min-w-0 grid-cols-1
          items-start gap-3
          md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]
          xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]
        "
      >
        {/* ================================
            PRODUCT LIST
        ================================= */}

        <section className={`${panel} p-3`}>

          <div
            className="
              mb-4 flex items-center
              justify-between gap-2
            "
          >
            <div className="flex items-center gap-2">
              <Boxes
                size={19}
                className="text-blue-500"
              />

              <h2 className="text-sm font-semibold">
                Select Product
              </h2>
            </div>

            <span
              className="
                rounded-md bg-blue-500/10
                px-2 py-1 text-xs
                text-blue-500
              "
            >
              {products.length} Products
            </span>
          </div>

          {/* SEARCH */}

          <div className="relative">
            <Search
              size={17}
              className="
                pointer-events-none absolute
                left-3 top-1/2
                -translate-y-1/2
                text-neutral-400
              "
            />

            <input
              type="search"
              value={query}
              disabled={locked}
              aria-label="Search products"
              placeholder="Search name, SKU, barcode..."
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              className={`${inputClass} pl-10`}
            />
          </div>

          {/* CATEGORY */}

          <div className="mt-2 grid grid-cols-2 gap-2">
            <select
              aria-label="Product category"
              value={category}
              disabled={locked}
              onChange={(event) => {
                setCategory(event.target.value);
                setPage(1);
              }}
              className={inputClass}
            >
              <option value="ALL">
                All Categories
              </option>

              {categories.map((item) => (
                <option
                  key={item}
                  value={item}
                >
                  {item}
                </option>
              ))}
            </select>

            <select
              aria-label="Products per page"
              value={pageSize}
              disabled={locked}
              onChange={(event) => {
                setPageSize(
                  Number(event.target.value)
                );

                setPage(1);
              }}
              className={inputClass}
            >
              <option value={12}>
                12 Products
              </option>

              <option value={24}>
                24 Products
              </option>

              <option value={48}>
                48 Products
              </option>
            </select>
          </div>

          {/* PRODUCTS GRID */}

          <div
            className="
              mt-3 grid grid-cols-1
              gap-2 sm:grid-cols-2
            "
          >
            {visibleProducts.map((product) => {
              const selected =
                product.id === selectedId;

              return (
                <button
                  key={product.id}
                  type="button"
                  disabled={locked}
                  aria-pressed={selected}
                  onClick={() =>
                    selectProduct(product)
                  }
                  className={`
                    relative flex min-w-0
                    items-center gap-3
                    rounded-xl p-3 text-left
                    transition-all
                    disabled:cursor-not-allowed

                    ${
                      selected
                        ? `
                          bg-blue-500/10
                          ring-1 ring-blue-500
                          shadow-[0_0_18px_rgba(59,130,246,0.2)]
                        `
                        : `
                          bg-neutral-500/5
                          hover:bg-blue-500/5
                          dark:bg-white/5
                        `
                    }
                  `}
                >
                  <ProductImage
                    key={`${product.id}-${product.image}`}
                    product={product}
                  />

                  <div className="min-w-0 flex-1">
                    <p
                      className="
                        truncate text-sm
                        font-semibold
                      "
                    >
                      {product.name}
                    </p>

                    <p
                      className="
                        mt-1 truncate
                        text-[10px]
                        text-neutral-500
                      "
                    >
                      {product.sku || "—"}
                    </p>

                    <p
                      className={`
                        mt-1 text-xs
                        font-medium tabular-nums

                        ${
                          product.remainingStock <= 0
                            ? "text-red-500"
                            : "text-emerald-500"
                        }
                      `}
                    >
                      {formatQuantity(
                        product.remainingStock
                      )}
                      {" "}
                      {product.unit || "—"}
                    </p>

                    {!product.available && (
                      <p
                        className="
                          mt-1 text-[10px]
                          text-amber-500
                        "
                      >
                        Sale Disabled
                      </p>
                    )}
                  </div>

                  {selected && (
                    <CheckCircle2
                      size={18}
                      className="
                        absolute right-2 top-2
                        text-blue-500
                      "
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* EMPTY PRODUCTS */}

          {visibleProducts.length === 0 && (
            <div className="py-16 text-center">
              <Package
                size={40}
                className="
                  mx-auto text-neutral-400
                "
              />

              <p
                className="
                  mt-3 text-sm text-neutral-500
                "
              >
                ကုန်ပစ္စည်း မတွေ့ပါ။
              </p>
            </div>
          )}

          {/* PAGINATION */}

          <div
            className="
              mt-4 flex flex-wrap
              items-center justify-between
              gap-2
            "
          >
            <p className="text-xs text-neutral-500">
              {filteredProducts.length} Products
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous page"
                disabled={
                  locked || currentPage <= 1
                }
                onClick={() =>
                  setPage(currentPage - 1)
                }
                className={buttonClass}
              >
                <ChevronLeft size={17} />
              </button>

              <span className="text-xs tabular-nums">
                {currentPage} / {totalPages}
              </span>

              <button
                type="button"
                aria-label="Next page"
                disabled={
                  locked ||
                  currentPage >= totalPages
                }
                onClick={() =>
                  setPage(currentPage + 1)
                }
                className={buttonClass}
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        </section>

        {/* ================================
            STOCK IN FORM
        ================================= */}

        <section
          className={`
            ${panel}
            p-4 sm:p-5
            xl:sticky xl:top-4
          `}
        >
          {!selectedProduct ? (
            <div
              className="
                flex min-h-[400px]
                flex-col items-center
                justify-center text-center
              "
            >
              <div
                className="
                  flex size-20 items-center
                  justify-center rounded-2xl
                  bg-blue-500/10
                "
              >
                <PackagePlus
                  size={38}
                  className="text-blue-500"
                />
              </div>

              <h2 className="mt-4 font-semibold">
                Select a Product
              </h2>

              <p
                className="
                  mt-2 text-sm
                  text-neutral-500
                "
              >
                ဖြည့်သွင်းမည့် ကုန်ပစ္စည်းကို
                ရွေးချယ်ပေးပါ။
              </p>
            </div>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                openConfirm();
              }}
            >
              {/* SELECTED PRODUCT */}

              <div
                className="
                  flex items-center
                  justify-between gap-3
                "
              >
                <div className="flex items-center gap-3">

                  <ProductImage
                    key={selectedProduct.id}
                    product={selectedProduct}
                    large
                  />

                  <div>
                    <h2
                      className="
                        text-base font-semibold
                      "
                    >
                      {selectedProduct.name}
                    </h2>

                    <p
                      className="
                        mt-1 text-xs
                        text-neutral-500
                      "
                    >
                      {selectedProduct.sku}
                    </p>

                    <p className="mt-1 text-xs text-blue-500">
                      {selectedProduct.category}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={locked}
                  aria-label="Clear selected product"
                  onClick={resetForm}
                  className={buttonClass}
                >
                  <X size={17} />
                </button>
              </div>

              {/* STOCK SUMMARY */}

              <div
                className="
                  mt-5 grid grid-cols-2
                  gap-2
                "
              >
                {[
                  {
                    label: "Tracked Total Stock",
                    value:
                      selectedProduct.totalStock,
                    color: "text-blue-500",
                  },
                  {
                    label: "Sold Since Tracking",
                    value:
                      selectedProduct.soldQuantity,
                    color: "text-violet-500",
                  },
                  {
                    label: "Stock Correction",
                    value:
                      selectedProduct.stockCorrection,
                    color: "text-amber-500",
                  },
                  {
                    label: "Remaining Stock",
                    value:
                      selectedProduct.remainingStock,
                    color: "text-emerald-500",
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="
                      rounded-xl
                      bg-neutral-500/5 p-3
                    "
                  >
                    <p
                      className="
                        text-[11px]
                        text-neutral-500
                      "
                    >
                      {item.label}
                    </p>

                    <p
                      className={`
                        mt-2 text-xl font-bold
                        tabular-nums
                        ${item.color}
                      `}
                    >
                      {formatQuantity(
                        item.value
                      )}
                    </p>

                    <p className="text-xs text-neutral-500">
                      {selectedProduct.unit}
                    </p>
                  </div>
                ))}
              </div>

              {/* TRACKING INFORMATION */}

              <p
                className="
                  mt-2 text-[10px]
                  text-neutral-500
                "
              >
                Tracking Started:{" "}
                {selectedProduct.stockTrackingStartedAt
                  ? new Date(
                      selectedProduct.stockTrackingStartedAt
                    ).toLocaleDateString()
                  : "—"}
              </p>

              {/* SELLING PRICE */}

              <div
                className="
                  mt-4 flex items-center
                  justify-between gap-2
                  rounded-lg
                  bg-neutral-500/5 p-3
                "
              >
                <span className="text-xs text-neutral-500">
                  လက်ရှိရောင်းဈေး
                </span>

                <p className="text-sm font-semibold">
                  {formatMoney(
                    selectedProduct.price
                  )}
                  {" "}
                </p>
              </div>

              {/* QUANTITY INPUT */}

              <div className="mt-5">
                <label
                  htmlFor="stock-quantity"
                  className="text-sm font-semibold"
                >
                  ဖြည့်သွင်းမည့်ပမာဏ
                </label>

                <div className="relative mt-2">
                  <input
                    id="stock-quantity"
                    type="text"
                    inputMode="decimal"
                    value={quantity}
                    disabled={locked}
                    autoComplete="off"
                    placeholder="0.00"
                    onChange={(event) =>
                      setQuantity(
                        event.target.value
                      )
                    }
                    className={`
                      ${inputClass}
                      min-h-14 pr-24
                      text-xl font-semibold
                      tabular-nums
                    `}
                  />

                  <span
                    className="
                      pointer-events-none
                      absolute right-3 top-1/2
                      -translate-y-1/2
                      text-sm text-neutral-500
                    "
                  >
                    {selectedProduct.unit ||
                      "Unit မရှိပါ"}
                  </span>
                </div>

                {quantity &&
                  stockInQuantity === null && (
                    <p className="mt-1 text-xs text-red-500">
                      သုညထက်ကြီးပြီး ဒသမနှစ်လုံးအထိ
                      ထည့်ပေးပါ။
                    </p>
                  )}

                {!selectedProduct.unit.trim() && (
                  <p className="mt-1 text-xs text-red-500">
                    ကုန်ပစ္စည်းယူနစ်
                    သတ်မှတ်ပေးရန်လိုပါသည်။
                  </p>
                )}

                {!validStockLimit && (
                  <p className="mt-1 text-xs text-red-500">
                    Stock သတ်မှတ်ပမာဏထက်
                    ကျော်လွန်နေပါသည်။
                  </p>
                )}

                {/* QUICK QUANTITY BUTTONS */}

                <div
                  className="
                    mt-2 grid grid-cols-4
                    gap-2
                  "
                >
                  {[1, 5, 10, 20].map((value) => (
                    <button
                      key={value}
                      type="button"
                      disabled={locked}
                      onClick={() =>
                        setQuantity(
                          String(
                            addQuantity(
                              previewQuantity,
                              value
                            )
                          )
                        )
                      }
                      className={buttonClass}
                    >
                      +{value}
                    </button>
                  ))}
                </div>
              </div>

              {/* REASON */}

              <div className="mt-4">
                <label
                  htmlFor="stock-reason"
                  className="text-sm font-semibold"
                >
                  အကြောင်းအရင်း
                </label>

                <textarea
                  id="stock-reason"
                  rows={3}
                  maxLength={500}
                  value={reason}
                  disabled={locked}
                  onChange={(event) =>
                    setReason(event.target.value)
                  }
                  className={`
                    ${inputClass}
                    mt-2 resize-y py-3
                  `}
                  placeholder="ဖြည့်သွင်းရသည့် အကြောင်းအရင်း..."
                />

                <p className="mt-1 text-right text-[10px] text-neutral-500">
                  {reason.length} / 500
                </p>
              </div>

              {/* STOCK PREVIEW */}

              <div
                className="
                  mt-4 rounded-xl
                  bg-linear-to-br
                  from-blue-500/10
                  to-emerald-500/10
                  p-4
                "
              >
                <p
                  className="
                    mb-3 text-xs
                    font-semibold
                  "
                >
                  Stock Preview
                </p>

                <div
                  className="
                    flex items-center
                    justify-between gap-2
                  "
                >
                  <div className="min-w-0">
                    <p className="text-[11px] text-neutral-500">
                      မူလလက်ကျန်
                    </p>

                    <p
                      className="
                        mt-2 text-2xl
                        font-bold tabular-nums
                      "
                    >
                      {formatQuantity(
                        selectedProduct.remainingStock
                      )}
                    </p>

                    <p className="text-xs text-neutral-500">
                      {selectedProduct.unit}
                    </p>
                  </div>

                  <div
                    className="
                      flex flex-col items-center
                      text-blue-500
                    "
                  >
                    <span className="text-xs font-semibold">
                      +{formatQuantity(
                        previewQuantity
                      )}
                    </span>

                    <ArrowRight size={24} />
                  </div>

                  <div className="min-w-0 text-right">
                    <p className="text-[11px] text-neutral-500">
                      အသစ်လက်ကျန်
                    </p>

                    <p
                      className="
                        mt-2 text-2xl
                        font-bold tabular-nums
                        text-emerald-500
                      "
                    >
                      {formatQuantity(
                        newRemainingStock
                      )}
                    </p>

                    <p className="text-xs text-neutral-500">
                      {selectedProduct.unit}
                    </p>
                  </div>
                </div>

                <div
                  className="
                    mt-4 flex items-center
                    justify-between gap-2
                    border-t border-neutral-500/10
                    pt-3 text-xs
                  "
                >
                  <span className="text-neutral-500">
                    New Total Stock
                  </span>

                  <span className="font-semibold tabular-nums">
                    {formatQuantity(newTotalStock)}
                    {" "}
                    {selectedProduct.unit}
                  </span>
                </div>

                <p className="mt-3 text-[10px] text-neutral-500">
                  အခြား POS အရောင်းများရှိပါက
                  သိမ်းဆည်းပြီးလက်ကျန် ပြောင်းလဲနိုင်ပါသည်။
                </p>
              </div>

              {/* FORM ACTIONS */}

              <div
                className="
                  mt-5 grid
                  grid-cols-[1fr_2fr]
                  gap-2
                "
              >
                <button
                  type="button"
                  disabled={locked}
                  onClick={resetForm}
                  className={buttonClass}
                >
                  Clear
                </button>

                <button
                  type="submit"
                  disabled={!canSubmit}
                  className={primaryButton}
                >
                  {busy ? (
                    <LoaderCircle
                      size={19}
                      className="animate-spin"
                    />
                  ) : (
                    <PackagePlus size={19} />
                  )}

                  {busy
                    ? "Saving..."
                    : "Confirm Stock In"}
                </button>
              </div>

              {needsRefresh && (
                <p className="mt-2 text-xs text-amber-500">
                  နောက်ထပ် Stock In မလုပ်မီ
                  Refresh လုပ်ပေးပါ။
                </p>
              )}
            </form>
          )}
        </section>
      </div>

      {/* =================================
          CONFIRM DIALOG
      ================================== */}

      <dialog
        ref={dialogRef}
        className="
          fixed inset-0 m-auto
          max-h-[90dvh]
          w-[calc(100%-2rem)] max-w-md
          overflow-y-auto
          rounded-2xl bg-white p-5
          text-neutral-950 shadow-2xl
          backdrop:bg-black/50
          backdrop:backdrop-blur-sm
          dark:bg-neutral-950
          dark:text-neutral-50
        "
      >
        {selectedProduct && (
          <>
            <div
              className="
                flex items-center
                justify-between gap-3
              "
            >
              <h2 className="font-semibold">
                Confirm Stock In
              </h2>

              <button
                type="button"
                aria-label="Close confirmation"
                onClick={() =>
                  dialogRef.current?.close()
                }
                className={buttonClass}
              >
                <X size={18} />
              </button>
            </div>

            <div
              className="
                mx-auto mt-4 flex size-16
                items-center justify-center
                rounded-2xl
                bg-emerald-500/10
              "
            >
              <PackagePlus
                size={32}
                className="text-emerald-500"
              />
            </div>

            <h3
              className="
                mt-3 text-center
                text-lg font-semibold
              "
            >
              {selectedProduct.name}
            </h3>

            <p
              className="
                mt-2 text-center text-xs
                text-neutral-500
              "
            >
              ကုန်ပစ္စည်းဖြည့်သွင်းမှုကို
              အတည်ပြုပါ။
            </p>

            <div
              className="
                mt-5 space-y-3
                rounded-xl
                bg-neutral-500/5 p-4
                text-sm
              "
            >
              <div className="flex justify-between gap-3">
                <span>မူလလက်ကျန်</span>

                <strong>
                  {formatQuantity(
                    selectedProduct.remainingStock
                  )}
                  {" "}
                  {selectedProduct.unit}
                </strong>
              </div>

              <div className="flex justify-between gap-3">
                <span>Stock In</span>

                <strong className="text-blue-500">
                  +{formatQuantity(
                    previewQuantity
                  )}
                  {" "}
                  {selectedProduct.unit}
                </strong>
              </div>

              <div
                className="
                  flex justify-between gap-3
                  border-t border-neutral-500/10
                  pt-3
                "
              >
                <span>အသစ်လက်ကျန်</span>

                <strong className="text-emerald-500">
                  {formatQuantity(
                    newRemainingStock
                  )}
                  {" "}
                  {selectedProduct.unit}
                </strong>
              </div>
            </div>

            <p
              className="
                mt-3 break-words
                text-xs text-neutral-500
              "
            >
              အကြောင်းအရင်း: {reason}
            </p>

            <div
              className="
                mt-5 grid
                grid-cols-[1fr_2fr]
                gap-2
              "
            >
              <button
                type="button"
                onClick={() =>
                  dialogRef.current?.close()
                }
                className={buttonClass}
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={!canSubmit}
                onClick={confirmStockIn}
                className="
                  inline-flex min-h-12
                  items-center justify-center
                  gap-2 rounded-xl
                  bg-emerald-600 px-4
                  text-sm font-semibold
                  text-white
                  hover:bg-emerald-700
                  disabled:opacity-40
                "
              >
                <Check size={18} />

                အတည်ပြုသိမ်းဆည်းမည်
              </button>
            </div>
          </>
        )}
      </dialog>
    </main>
  );
}