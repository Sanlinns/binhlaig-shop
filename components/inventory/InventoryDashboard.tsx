"use client";
import { useMoneyFormatter } from "@/components/currency/CurrencyProvider";


import {
  useMemo,
  useState,
} from "react";

import Link from "next/link";

import {
  Warehouse,
  Package,
  PackageCheck,
  PackageX,
  TriangleAlert,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Plus,
  Eye,
  X,
  Boxes,
  PackagePlus,
} from "lucide-react";

import {
  type InventoryProduct,
  type InventoryResponse,
  type StockFilter,
  getStockStatus,
  formatQuantity,
  DEFAULT_LOW_STOCK,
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
  h-10 w-full min-w-0 rounded-lg
  bg-neutral-100 px-3 text-sm
  outline-none transition-colors
  focus:ring-2 focus:ring-blue-500/40
  dark:bg-white/5
`;

const buttonClass = `
  inline-flex min-h-10 items-center
  justify-center gap-2 rounded-lg
  bg-neutral-100 px-3 text-sm
  font-medium transition-colors
  hover:bg-neutral-200
  disabled:cursor-not-allowed
  disabled:opacity-40
  dark:bg-white/5 dark:hover:bg-white/10
`;

const th = `
  whitespace-nowrap px-3 py-3
  text-left text-xs font-medium
  text-neutral-500
`;

const td = `
  whitespace-nowrap px-3 py-3
  text-sm
`;

const stockColors = {
  IN_STOCK:
    "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",

  LOW_STOCK:
    "bg-amber-500/10 text-amber-600 dark:text-amber-400",

  OUT_OF_STOCK:
    "bg-red-500/10 text-red-600 dark:text-red-400",
};

const stockLabels = {
  IN_STOCK: "In Stock",
  LOW_STOCK: "Low Stock",
  OUT_OF_STOCK: "Out of Stock",
};

/* ========================================
   PRODUCT IMAGE
======================================== */

function ProductImage({
  product,
}: {
  product: InventoryProduct;
}) {


  const [failed, setFailed] = useState(false);

  return (
    <div
      className="
        flex size-11 shrink-0 items-center
        justify-center overflow-hidden
        rounded-lg bg-blue-500/5
        dark:bg-blue-500/10
      "
    >
      {product.image && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          onError={() => setFailed(true)}
          className="size-full object-contain"
        />
      ) : (
        <Package
          size={21}
          className="text-blue-500/70"
        />
      )}
    </div>
  );
}

/* ========================================
   STOCK BADGE
======================================== */

function StockBadge({
  stock,
  threshold,
}: {
  stock: number;
  threshold: number;
}) {


  const status = getStockStatus(
    stock,
    threshold
  );

  return (
    <span
      className={`
        inline-flex items-center
        rounded-md px-2 py-1
        text-[10px] font-semibold
        ${stockColors[status]}
      `}
    >
      {stockLabels[status]}
    </span>
  );
}

/* ========================================
   MAIN COMPONENT
======================================== */

export default function InventoryDashboard({
  initialData,
}: {
  initialData: InventoryResponse;
}) {
  const { config: currency, formatMoney } = useMoneyFormatter();

  const [data, setData] =
    useState(initialData);

  const [query, setQuery] =
    useState("");

  const [category, setCategory] =
    useState("ALL");

  const [status, setStatus] =
    useState<StockFilter>("ALL");

  const [availability, setAvailability] =
    useState("ALL");

  const [threshold, setThreshold] =
    useState(DEFAULT_LOW_STOCK);

  const [page, setPage] =
    useState(1);

  const [pageSize, setPageSize] =
    useState(24);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState("");

  const [selectedId, setSelectedId] =
    useState<number | null>(null);

  const products = data.products;

  const selectedProduct =
    products.find(
      (product) => product.id === selectedId
    ) ?? null;

  /* ======================================
     SUMMARY
  ====================================== */

  const summary = useMemo(() => {
    return {
      total: products.length,

      inStock: products.filter(
        (p) => p.remainingStock > threshold
      ).length,

      lowStock: products.filter(
        (p) =>
          p.remainingStock > 0 &&
          p.remainingStock <= threshold
      ).length,

      outOfStock: products.filter(
        (p) => p.remainingStock <= 0
      ).length,
    };
  }, [products, threshold]);

  const stats = [
    {
      label: "Total Products",
      description: "ကုန်ပစ္စည်းစုစုပေါင်း",
      value: summary.total,
      icon: Package,
      color: "text-blue-500",
      background: "bg-blue-500/10",
      filter: "ALL" as const,
    },
    {
      label: "In Stock",
      description: "လက်ကျန်လုံလောက်သောပစ္စည်း",
      value: summary.inStock,
      icon: PackageCheck,
      color: "text-emerald-500",
      background: "bg-emerald-500/10",
      filter: "IN_STOCK" as const,
    },
    {
      label: "Low Stock",
      description: "လက်ကျန်နည်းနေသောပစ္စည်း",
      value: summary.lowStock,
      icon: TriangleAlert,
      color: "text-amber-500",
      background: "bg-amber-500/10",
      filter: "LOW_STOCK" as const,
    },
    {
      label: "Out of Stock",
      description: "လက်ကျန်ကုန်ဆုံးသောပစ္စည်း",
      value: summary.outOfStock,
      icon: PackageX,
      color: "text-red-500",
      background: "bg-red-500/10",
      filter: "OUT_OF_STOCK" as const,
    },
  ];

  /* ======================================
     CATEGORIES
  ====================================== */

  const categories = useMemo(() => {
    return Array.from(
      new Set(
        products.map((p) => p.category)
      )
    ).sort();
  }, [products]);

  /* ======================================
     FILTER PRODUCTS
  ====================================== */

  const filtered = useMemo(() => {
    const keyword =
      query.trim().toLowerCase();

    return products.filter((product) => {
      const matchesQuery =
        !keyword ||
        [
          product.name,
          product.sku,
          product.barcode,
          product.category,
        ].some((value) =>
          value.toLowerCase().includes(keyword)
        );

      const matchesCategory =
        category === "ALL" ||
        product.category === category;

      const matchesStatus =
        status === "ALL" ||
        getStockStatus(
          product.remainingStock,
          threshold
        ) === status;

      const matchesAvailability =
        availability === "ALL" ||
        (
          availability === "ENABLED"
            ? product.available
            : !product.available
        );

      return (
        matchesQuery &&
        matchesCategory &&
        matchesStatus &&
        matchesAvailability
      );
    });
  }, [
    products,
    query,
    category,
    status,
    threshold,
    availability,
  ]);

  /* ======================================
     PAGINATION
  ====================================== */

  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / pageSize)
  );

  const currentPage = Math.min(
    page,
    totalPages
  );

  const startIndex =
    (currentPage - 1) * pageSize;

  const visibleProducts = filtered.slice(
    startIndex,
    startIndex + pageSize
  );

  /* ======================================
     REFRESH INVENTORY
  ====================================== */

  async function refreshInventory() {
    if (refreshing) return;

    setRefreshing(true);
    setError("");

    try {
      const response = await fetch(
        "/api/inventory",
        {
          cache: "no-store",
          credentials: "same-origin",
          signal: AbortSignal.timeout(25000),
        }
      );

      const result = await response
        .json()
        .catch(() => null);

      if (response.status === 401) {
        window.location.assign("/sign-in");
        return;
      }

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
      setPage(1);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Inventory refresh မလုပ်နိုင်ပါ။"
      );
    } finally {
      setRefreshing(false);
    }
  }

  function clearFilters() {
    setQuery("");
    setCategory("ALL");
    setStatus("ALL");
    setAvailability("ALL");
    setPage(1);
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
        text-neutral-950 dark:text-neutral-50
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
          <div
            className="
              flex size-11 items-center
              justify-center rounded-xl
              bg-blue-500/10
              text-blue-600 dark:text-blue-400
            "
          >
            <Warehouse size={23} />
          </div>

          <div>
            <h1 className="text-lg font-semibold">
              Inventory Management
            </h1>

            <p className="text-xs text-neutral-500">
              Binhlaig Shop · ကုန်ပစ္စည်းလက်ကျန်
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={refreshInventory}
            disabled={refreshing}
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

          <Link
            href="/dashboard/products/create"
            className="
              inline-flex min-h-10
              items-center justify-center gap-2
              rounded-lg bg-blue-600 px-4
              text-sm font-semibold text-white
              hover:bg-blue-700
            "
          >
            <Plus size={17} />
            New Product
          </Link>


          <Link
            href="/dashboard/inventory/stock-in"
            className="
    inline-flex min-h-10
    items-center justify-center gap-2
    rounded-lg bg-emerald-600
    px-4 text-sm font-semibold
    text-white transition-all

    hover:bg-emerald-700
    hover:shadow-[0_0_20px_rgba(16,185,129,0.3)]
  "
          >
            <PackagePlus size={18} />

            Stock In
          </Link>
        </div>
      </header>

      {/* ERROR */}

      {error && (
        <div
          role="alert"
          className="
            rounded-xl bg-red-500/10
            p-3 text-sm text-red-600
            dark:text-red-400
          "
        >
          <div className="flex items-center gap-2">
            <TriangleAlert size={17} />

            <span>{error}</span>
          </div>

          <p className="mt-1 text-xs">
            ယခင်ရရှိထားသော စာရင်းကို
            ဖော်ပြထားပါသည်။
          </p>
        </div>
      )}

      {/* SUMMARY CARDS */}

      <section
        className="
          grid grid-cols-2 gap-3
          xl:grid-cols-4
        "
      >
        {stats.map((item) => (
          <button
            type="button"
            key={item.label}
            aria-pressed={status === item.filter}
            onClick={() => {
              setStatus(item.filter);
              setPage(1);
            }}
            className={`
              ${panel}
              relative overflow-hidden p-4
              text-left transition-all
              hover:shadow-md
              ${status === item.filter
                ? "ring-1 ring-blue-500/40"
                : ""
              }
            `}
          >
            <div
              className="
                flex items-start
                justify-between gap-2
              "
            >
              <div className="min-w-0">
                <p
                  className="
                    text-xs font-medium
                    text-neutral-500
                  "
                >
                  {item.label}
                </p>

                <p
                  className={`
                    mt-2 text-2xl font-bold
                    tabular-nums sm:text-3xl
                    ${item.color}
                  `}
                >
                  {item.value.toLocaleString()}

                  <span
                    className="
                      ml-1 text-xs font-normal
                    "
                  >
                    မျိုး
                  </span>
                </p>
              </div>

              <div
                className={`
                  flex size-10 shrink-0
                  items-center justify-center
                  rounded-lg
                  ${item.background}
                `}
              >
                <item.icon
                  size={21}
                  className={item.color}
                />
              </div>
            </div>

            <p
              className="
                mt-3 text-[11px]
                text-neutral-500
              "
            >
              {item.description}
            </p>
          </button>
        ))}
      </section>

      {/* FILTERS */}

      <section className={`${panel} p-3`}>
        <div
          className="
            flex flex-wrap items-center
            justify-between gap-2 pb-3
          "
        >
          <div className="flex items-center gap-2">
            <Boxes
              size={18}
              className="text-blue-500"
            />

            <h2 className="text-sm font-semibold">
              Stock Overview
            </h2>
          </div>

          <span className="text-[11px] text-neutral-500">
            Updated{" "}
            {new Date(
              data.updatedAt
             ).toLocaleString("en-GB", { timeZone: currency.timezone })}
          </span>
        </div>

        <div
          className="
            grid grid-cols-2 gap-2
            lg:grid-cols-4
            xl:grid-cols-5
          "
        >
          <div
            className="
              relative col-span-2
              xl:col-span-2
            "
          >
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
              aria-label="Search products"
              value={query}
              placeholder="Search name, SKU, barcode..."
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              className={`${inputClass} pl-10`}
            />
          </div>

          <select
            aria-label="Product category"
            value={category}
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
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <select
            aria-label="Stock status"
            value={status}
            onChange={(event) => {
              setStatus(
                event.target.value as StockFilter
              );
              setPage(1);
            }}
            className={inputClass}
          >
            <option value="ALL">All Stock</option>

            <option value="IN_STOCK">
              In Stock
            </option>

            <option value="LOW_STOCK">
              Low Stock
            </option>

            <option value="OUT_OF_STOCK">
              Out of Stock
            </option>
          </select>

          <select
            aria-label="Product availability"
            value={availability}
            onChange={(event) => {
              setAvailability(event.target.value);
              setPage(1);
            }}
            className={inputClass}
          >
            <option value="ALL">
              All Products
            </option>

            <option value="ENABLED">
              Sale Enabled
            </option>

            <option value="DISABLED">
              Sale Disabled
            </option>
          </select>
        </div>

        <div
          className="
            mt-3 flex flex-wrap
            items-center justify-between gap-2
          "
        >
          <div className="flex items-center gap-2">
            <label
              htmlFor="low-stock-threshold"
              className="text-xs text-neutral-500"
            >
              Low Stock ≤
            </label>

            <input
              id="low-stock-threshold"
              type="number"
              min={0}
              max={9999}
              step="0.01"
              value={threshold}
              onChange={(event) => {
                const value = Number(
                  event.target.value
                );

                setThreshold(
                  Math.min(
                    9999,
                    Math.max(0, value || 0)
                  )
                );

                setPage(1);
              }}
              className="
                h-8 w-20 rounded-lg
                bg-neutral-100 px-2
                text-center text-xs
                outline-none
                dark:bg-white/5
              "
            />
          </div>

          <button
            type="button"
            onClick={clearFilters}
            className="
              text-xs font-medium text-blue-500
              hover:underline
            "
          >
            Clear Filters
          </button>
        </div>
      </section>

      {/* INVENTORY TABLE */}

      <section className={`${panel} overflow-hidden`}>
        <div
          className="
            flex flex-wrap items-center
            justify-between gap-2 p-3
          "
        >
          <div>
            <h2 className="text-sm font-semibold">
              ကုန်ပစ္စည်းလက်ကျန်စာရင်း
            </h2>

            <p className="mt-1 text-xs text-neutral-500">
              {filtered.length} / {products.length}
              {" "}Products
            </p>
          </div>

          <select
            aria-label="Rows per page"
            value={pageSize}
            onChange={(event) => {
              setPageSize(
                Number(event.target.value)
              );
              setPage(1);
            }}
            className="
              h-9 rounded-lg
              bg-neutral-100 px-3
              text-xs outline-none
              dark:bg-white/5
            "
          >
            <option value={24}>24 / page</option>
            <option value={48}>48 / page</option>
            <option value={72}>72 / page</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table
            className="
              w-full min-w-[1100px]
              border-collapse
            "
          >
            <thead
              className="
                bg-neutral-500/5
                dark:bg-white/5
              "
            >
              <tr>
                <th className={th}>No.</th>
                <th className={th}>Product</th>
                <th className={th}>Category</th>
                <th className={th}>Unit</th>

                <th className={`${th} text-right`}>
                  Total Stock
                </th>

                <th className={`${th} text-right`}>
                  Sold Since Tracking
                </th>

                <th className={`${th} text-right`}>
                  Correction
                </th>

                <th className={`${th} text-right`}>
                  Remaining
                </th>

                <th className={`${th} text-right`}>
                  Selling Price
                </th>

                <th className={th}>Status</th>

                <th className={`${th} text-center`}>
                  Action
                </th>
              </tr>
            </thead>

            <tbody>
              {visibleProducts.map((product, index) => (
                <tr
                  key={product.id}
                  className="
                    border-b border-neutral-500/5
                    transition-colors
                    hover:bg-blue-500/5
                  "
                >
                  <td className={`${td} text-neutral-500`}>
                    {startIndex + index + 1}
                  </td>

                  <td className={td}>
                    <div className="flex items-center gap-3">
                      <ProductImage
                        key={`${product.id}-${product.image}`}
                        product={product}
                      />

                      <div className="min-w-0">
                        <p className="font-medium">
                          {product.name}
                        </p>

                        <p
                          className="
                            mt-1 text-[10px]
                            text-neutral-500
                          "
                        >
                          {product.sku || "—"}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td
                    className={`
                      ${td}
                      text-xs text-neutral-500
                    `}
                  >
                    {product.category}
                  </td>

                  <td className={td}>
                    {product.unit || "—"}
                  </td>

                  <td
                    className={`
                      ${td} text-right
                      font-medium tabular-nums
                    `}
                  >
                    {formatQuantity(
                      product.totalStock
                    )}

                    {product.stockTrackingBasis ===
                      "OPENING_BALANCE" && (
                        <p
                          className="
                          mt-1 text-[10px]
                          font-normal text-neutral-500
                        "
                        >
                          Tracked total
                        </p>
                      )}
                  </td>

                  <td
                    className={`
                      ${td} text-right
                      tabular-nums text-blue-500
                    `}
                  >
                    {formatQuantity(
                      product.soldQuantity
                    )}
                  </td>

                  <td
                    className={`
                      ${td} text-right tabular-nums
                      ${product.stockCorrection < 0
                        ? "text-red-500"
                        : product.stockCorrection > 0
                          ? "text-emerald-500"
                          : "text-neutral-400"
                      }
                    `}
                  >
                    {product.stockCorrection > 0
                      ? "+"
                      : ""}

                    {formatQuantity(
                      product.stockCorrection
                    )}
                  </td>

                  <td
                    className={`
                      ${td}
                      text-right font-semibold
                      tabular-nums
                      ${product.remainingStock <= 0
                        ? "text-red-500"
                        : product.remainingStock <= threshold
                          ? "text-amber-500"
                          : "text-emerald-500"
                      }
                    `}
                  >
                    {formatQuantity(
                      product.remainingStock
                    )}
                  </td>

                  <td
                    className={`
                      ${td} text-right tabular-nums
                    `}
                  >
                    {formatMoney(product.price)}
                    {" "}
                  </td>

                  <td className={td}>
                    <div className="flex flex-col items-start gap-1">
                      <StockBadge
                        stock={product.remainingStock}
                        threshold={threshold}
                      />

                      {!product.available && (
                        <span
                          className="
                            text-[10px]
                            text-neutral-500
                          "
                        >
                          Sale Disabled
                        </span>
                      )}
                    </div>
                  </td>

                  <td className={`${td} text-center`}>
                    <button
                      type="button"
                      aria-label={`View ${product.name}`}
                      onClick={() =>
                        setSelectedId(product.id)
                      }
                      className="
                        inline-flex size-9
                        items-center justify-center
                        rounded-lg bg-blue-500/10
                        text-blue-500
                        hover:bg-blue-500/20
                      "
                    >
                      <Eye size={17} />
                    </button>
                  </td>
                </tr>
              ))}

              {visibleProducts.length === 0 && (
                <tr>
                  <td
                    colSpan={11}
                    className="px-4 py-16 text-center"
                  >
                    <Package
                      size={40}
                      className="mx-auto text-neutral-400"
                    />

                    <p className="mt-3 text-sm text-neutral-500">
                      ကုန်ပစ္စည်း မတွေ့ပါ။
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}

        <div
          className="
            flex flex-wrap items-center
            justify-between gap-3 p-3
          "
        >
          <p className="text-xs text-neutral-500">
            Showing{" "}
            {filtered.length === 0
              ? 0
              : startIndex + 1}
            {" – "}
            {Math.min(
              startIndex + pageSize,
              filtered.length
            )}
            {" of "}
            {filtered.length}
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous page"
              disabled={currentPage <= 1}
              onClick={() =>
                setPage(currentPage - 1)
              }
              className={buttonClass}
            >
              <ChevronLeft size={17} />
            </button>

            <span className="px-2 text-sm tabular-nums">
              {currentPage} / {totalPages}
            </span>

            <button
              type="button"
              aria-label="Next page"
              disabled={currentPage >= totalPages}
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

      {/* PRODUCT DETAILS */}

      {selectedProduct && (
        <div
          className="
            fixed inset-0 z-[100]
            flex items-center justify-center
            bg-black/50 p-3 backdrop-blur-sm
          "
          onClick={() => setSelectedId(null)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setSelectedId(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Product stock details"
            onClick={(event) =>
              event.stopPropagation()
            }
            className="
              max-h-[85dvh] w-full max-w-lg
              overflow-y-auto rounded-2xl
              bg-white p-5 shadow-2xl
              dark:bg-neutral-950
            "
          >
            <header
              className="
                flex items-center
                justify-between gap-3
              "
            >
              <div className="flex items-center gap-3">
                <ProductImage
                  key={selectedProduct.id}
                  product={selectedProduct}
                />

                <div>
                  <h3 className="font-semibold">
                    {selectedProduct.name}
                  </h3>

                  <p className="text-xs text-neutral-500">
                    {selectedProduct.sku}
                  </p>
                </div>
              </div>

              <button
                autoFocus
                type="button"
                aria-label="Close details"
                onClick={() => setSelectedId(null)}
                className={buttonClass}
              >
                <X size={18} />
              </button>
            </header>

            <div className="mt-5 grid grid-cols-2 gap-3">
              {[
                {
                  label: "Total Stock",
                  value: selectedProduct.totalStock,
                  color: "text-blue-500",
                },
                {
                  label: "Sold Since Tracking",
                  value: selectedProduct.soldQuantity,
                  color: "text-violet-500",
                },
                {
                  label: "Stock Correction",
                  value: selectedProduct.stockCorrection,
                  color: "text-amber-500",
                },
                {
                  label: "Remaining Stock",
                  value: selectedProduct.remainingStock,
                  color: "text-emerald-500",
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="
                    rounded-xl
                    bg-neutral-500/5 p-4
                  "
                >
                  <p className="text-xs text-neutral-500">
                    {item.label}
                  </p>

                  <p
                    className={`
                      mt-2 text-xl font-bold
                      tabular-nums ${item.color}
                    `}
                  >
                    {formatQuantity(item.value)}
                  </p>

                  <p className="text-xs text-neutral-500">
                    {selectedProduct.unit || "—"}
                  </p>
                </div>
              ))}
            </div>

            <div
              className="
                mt-4 space-y-3 rounded-xl
                bg-neutral-500/5 p-4 text-sm
              "
            >
              <div className="flex justify-between gap-3">
                <span className="text-neutral-500">
                  Opening Balance
                </span>

                <strong>
                  {formatQuantity(
                    selectedProduct.openingBalance
                  )}
                </strong>
              </div>

              <div className="flex justify-between gap-3">
                <span className="text-neutral-500">
                  Recorded Sales Before Tracking
                </span>

                <strong>
                  {formatQuantity(
                    selectedProduct.historicalSoldQuantity
                  )}
                </strong>
              </div>

              <div className="flex justify-between gap-3">
                <span className="text-neutral-500">
                  Tracking Started
                </span>

                <strong className="text-right text-xs">
                  {selectedProduct.stockTrackingStartedAt
                    ? new Date(
                      selectedProduct.stockTrackingStartedAt
                     ).toLocaleString("en-GB", { timeZone: currency.timezone })
                    : "—"}
                </strong>
              </div>

              <div className="flex justify-between gap-3">
                <span className="text-neutral-500">
                  Tracking Basis
                </span>

                <span className="text-xs font-medium">
                  {selectedProduct.stockTrackingBasis}
                </span>
              </div>
            </div>

            {selectedProduct.stockTrackingBasis ===
              "OPENING_BALANCE" && (
                <p
                  className="
                  mt-3 rounded-lg
                  bg-blue-500/10 p-3
                  text-xs text-blue-600
                  dark:text-blue-400
                "
                >
                  Stock Tracking စတင်သည့်နေ့မှ
                  ကုန်ပစ္စည်းစာရင်းကို ဖော်ပြထားခြင်းဖြစ်ပြီး
                  ယခင်အဝယ်စာရင်း အားလုံးမဟုတ်ပါ။
                </p>
              )}

            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className={`
                ${buttonClass} mt-4 w-full
              `}
            >
              Close
            </button>
          </section>
        </div>
      )}
    </main>
  );
}