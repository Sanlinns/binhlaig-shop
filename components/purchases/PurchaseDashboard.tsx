"use client";

import {
  useEffect,
  useState,
} from "react";

import Link from "next/link";

import {
  ShoppingBag,
  CalendarDays,
  Wallet,
  Clock,
  Plus,
  Truck,
  Search,
  RefreshCw,
  Eye,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";

import {
  api,
  pageResult,
} from "@/lib/purchases/client";

import type {
  Purchase,
  PurchaseSummary,
} from "@/lib/purchases/types";

import {
  money,
} from "@/lib/purchases/calculations";

import {
  Heading,
  ErrorBox,
  panel,
  input,
  primary,
  button,
} from "./ui";

/* ========================================
   STATUS STYLE
======================================== */

// Accept finite JSON numbers and decimal strings, but never treat missing
// financial values as zero.
function readAmount(value: unknown): number | null {
  if (typeof value === "string" && /^\d+(?:\.\d+)?$/.test(value.trim())) {
    value = Number(value);
  }
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value : null;
}

function displayAmount(value: unknown, currency = "MMK"): string {
  const amount = readAmount(value);
  return amount === null ? "—" : money(amount, currency);
}

function statusStyle(status: string) {
  switch (status) {
    case "CONFIRMED":
    case "PAID":
      return `
        bg-emerald-500/10
        text-emerald-600
        dark:text-emerald-400
      `;

    case "DRAFT":
    case "PARTIAL":
    case "PARTIALLY_RETURNED":
      return `
        bg-amber-500/10
        text-amber-600
        dark:text-amber-400
      `;

    case "CANCELLED":
    case "UNPAID":
    case "RETURNED":
      return `
        bg-red-500/10
        text-red-600
        dark:text-red-400
      `;

    default:
      return `
        bg-neutral-500/10
        text-neutral-500
      `;
  }
}

/* ========================================
   PURCHASE DASHBOARD
======================================== */

export default function PurchaseDashboard() {
  const [query, setQuery] = useState("");

  const [search, setSearch] = useState("");

  const [status, setStatus] = useState("");

  const [page, setPage] = useState(0);

  const [reload, setReload] = useState(0);

  const [rows, setRows] =
    useState<Purchase[]>([]);

  const [pages, setPages] = useState(0);

  const [summary, setSummary] =
    useState<PurchaseSummary | null>(null);

  const [error, setError] = useState("");

  const [summaryError, setSummaryError] =
    useState("");

  const [loading, setLoading] =
    useState(true);

  /* ======================================
     LOAD PURCHASE LIST
  ====================================== */

  useEffect(() => {
    let live = true;

    setLoading(true);
    setError("");

    const queryParams =
      new URLSearchParams({
        page: String(page),

        size: "15",

        search,

        ...(status ? { status } : {}),
      });

    api<unknown>(
      `purchases?${queryParams}`
    )
      .then(pageResult<Purchase>)

      .then((data) => {
        if (!live) return;

        if (data.content.some((row) => !row || typeof row !== "object" || !Number.isSafeInteger(row.id) || row.id <= 0)) {
          throw new Error("Purchase List API response မမှန်ပါ။");
        }
        setRows(data.content);

        setPages(data.totalPages);
      })

      .catch((error) => {
        if (!live) return;

        setRows([]);
        setPages(0);

        setError(
          error instanceof Error
            ? error.message
            : "Purchase List ဖတ်၍ မရပါ။"
        );
      })

      .finally(() => {
        if (live) {
          setLoading(false);
        }
      });

    return () => {
      live = false;
    };

  }, [
    page,
    search,
    status,
    reload,
  ]);

  /* ======================================
     LOAD DASHBOARD SUMMARY
  ====================================== */

  useEffect(() => {
    let live = true;

    setSummaryError("");

    api<PurchaseSummary>(
      "purchases/summary"
    )
      .then((data) => {
        if (live) {
          if (!data || typeof data !== "object" || Array.isArray(data)) {
            throw new Error("Purchase Summary API response မမှန်ပါ။");
          }
          setSummary(data);
        }
      })

      .catch((error) => {
        if (!live) return;

        setSummary(null);

        setSummaryError(
          error instanceof Error
            ? error.message
            : "Purchase Summary ဖတ်၍ မရပါ။"
        );
      });

    return () => {
      live = false;
    };

  }, [reload]);

  /* ======================================
     SUMMARY CARDS
  ====================================== */

  const metrics = [
    {
      label: "ယနေ့ ဝယ်ယူငွေ",

      value: summary?.todayPurchaseTotal,

      Icon: ShoppingBag,

      color: `
        text-blue-600
        dark:text-blue-400
      `,

      bg: "bg-blue-500/10",
    },
    {
      label: "ယခုလ ဝယ်ယူငွေ",

      value: summary?.monthPurchaseTotal,

      Icon: CalendarDays,

      color: `
        text-cyan-600
        dark:text-cyan-400
      `,

      bg: "bg-cyan-500/10",
    },
    {
      label: "ပေးချေပြီးငွေ",

      value: summary?.paidAmount,

      Icon: Wallet,

      color: `
        text-emerald-600
        dark:text-emerald-400
      `,

      bg: "bg-emerald-500/10",
    },
    {
      label: "ပေးရန်ကျန်ငွေ",

      value: summary?.outstandingAmount,

      Icon: Clock,

      color: `
        text-amber-600
        dark:text-amber-400
      `,

      bg: "bg-amber-500/10",
    },
  ];

  /* ======================================
     SEVEN DAY CHART
  ====================================== */

  const rawSeries = Array.isArray(summary?.lastSevenDays)
    ? summary.lastSevenDays
    : [];

  const series = rawSeries.flatMap((item) => {
    if (!item || typeof item.date !== "string" || !item.date.trim()) {
      return [];
    }
    return [{ date: item.date, total: readAmount(item.total) }];
  });

  const chartWarning = rawSeries.length !== series.length ||
    series.some((item) => item.total === null)
    ? "Weekly Purchase API မှ date သို့မဟုတ် total အချက်အလက် မပြည့်စုံပါ။"
    : "";

  const max = Math.max(1, ...series.map((item) => item.total ?? 0));

  /* ======================================
     RENDER
  ====================================== */

  return (
    <main
      className="
        mx-auto w-full min-w-0
        space-y-4 p-3 sm:p-5
      "
    >

      {/* =================================
          HEADER
      ================================= */}

      <Heading
        title="Purchase Management"
        description="Binhlaig Shop · ဝယ်ယူစာရင်း"
      >
        <Link
          href="/dashboard/suppliers"
          className={button}
        >
          <Truck size={18} />

          Suppliers
        </Link>

        <Link
          href="/dashboard/purchases/new"
          className={primary}
        >
          <Plus size={18} />

          New Purchase
        </Link>
      </Heading>

      <ErrorBox message={summaryError} />

      {/* =================================
          SUMMARY CARDS
      ================================= */}

      <div
        className="
          grid grid-cols-2 gap-3
          xl:grid-cols-4
        "
      >
        {metrics.map((item) => {
          const Icon = item.Icon;

          return (
            <div
              key={item.label}
              className={panel}
            >
              <div
                className="
                  flex items-center
                  justify-between gap-2
                "
              >
                <p className="text-xs text-neutral-500">
                  {item.label}
                </p>

                <div
                  className={`
                    grid size-9 shrink-0
                    place-items-center
                    rounded-lg
                    ${item.bg}
                    ${item.color}
                  `}
                >
                  <Icon size={18} />
                </div>
              </div>

              <p
                className={`
                  mt-2 break-all
                  text-lg font-bold
                  tabular-nums
                  sm:text-xl
                  ${item.color}
                `}
              >
                {displayAmount(item.value)}
              </p>
            </div>
          );
        })}
      </div>

      {/* =================================
          WEEKLY PURCHASE CHART
      ================================= */}

      <ErrorBox message={chartWarning} />

      {series.length > 0 && (
        <section className={panel}>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">
                နောက်ဆုံး ၇ ရက် ဝယ်ယူငွေ
              </h2>

              <p className="mt-1 text-xs text-neutral-500">
                Weekly Purchase Overview
              </p>
            </div>

            <CalendarDays
              size={20}
              className="text-blue-600"
            />
          </div>

          <div
            className="
              mt-5 flex h-44
              items-end gap-2 sm:gap-4
            "
          >
            {series.map((item) => {
              const height =
                Math.max(
                  0,
                  (item.total ?? 0) / max * 75
                );

              return (
                <div
                  key={item.date}
                  className="
                    flex h-full min-w-0
                    flex-1 flex-col
                    justify-end text-center
                  "
                >
                  <span
                    title={displayAmount(item.total)}
                    className="
                      truncate text-[10px]
                      font-medium tabular-nums
                    "
                  >
                    {displayAmount(item.total)}
                  </span>

                  <div
                    title={displayAmount(item.total)}
                    style={{
                      height: `${height}%`,
                    }}
                    className="
                      mt-1 w-full
                      rounded-t-lg
                      bg-linear-to-t
                      from-blue-600
                      to-blue-400
                      transition-all
                      duration-500
                      hover:opacity-75
                      motion-reduce:transition-none
                    "
                  />

                  <span
                    className="
                      mt-2 truncate
                      text-[10px]
                      text-neutral-500
                    "
                  >
                    {item.date.slice(-5)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* =================================
          PURCHASE HISTORY
      ================================= */}

      <section className={panel}>

        <div className="mb-4">
          <h2 className="font-semibold">
            Purchase History
          </h2>

          <p className="mt-1 text-xs text-neutral-500">
            ကုန်ပစ္စည်းဝယ်ယူမှု မှတ်တမ်းများ
          </p>
        </div>

        {/* SEARCH & FILTER */}

        <form
          className="flex flex-wrap gap-2"
          onSubmit={(event) => {
            event.preventDefault();

            setSearch(query.trim());
            setPage(0);
          }}
        >
          <div className="relative min-w-40 flex-1">

            <Search
              size={17}
              className="
                absolute left-3 top-1/2
                -translate-y-1/2
                text-neutral-400
              "
            />

            <input
              className={`${input} pl-10`}
              value={query}
              aria-label="Search purchases"
              onChange={(event) => {
                setQuery(event.target.value);
              }}
              placeholder="Purchase No. / Supplier"
            />
          </div>

          <select
            aria-label="Purchase status"
            value={status}
            className={`
              ${input}
              !w-auto
              dark:bg-neutral-900
            `}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(0);
            }}
          >
            <option value="">
              All Status
            </option>

            <option value="DRAFT">
              Draft
            </option>

            <option value="CONFIRMED">
              Confirmed
            </option>

            <option value="CANCELLED">
              Cancelled
            </option>

            <option value="PARTIALLY_RETURNED">
              Partially Returned
            </option>

            <option value="RETURNED">
              Returned
            </option>
          </select>

          <button
            type="submit"
            className={button}
          >
            <Search size={16} />

            Search
          </button>

          <button
            type="button"
            aria-label="Refresh purchases"
            disabled={loading}
            className={button}
            onClick={() => {
              setReload((value) => value + 1);
            }}
          >
            <RefreshCw
              size={17}
              className={
                loading ? "animate-spin" : ""
              }
            />
          </button>
        </form>

        {/* ERROR */}

        <div className="mt-3">
          <ErrorBox message={error} />
        </div>

        {/* =================================
            PURCHASE TABLE
        ================================= */}

        <div className="mt-3 overflow-x-auto">

          <table
            className="
              w-full min-w-[850px]
              text-left text-sm
            "
          >
            <thead
              className="
                border-b border-neutral-200
                text-xs text-neutral-500
                dark:border-white/10
              "
            >
              <tr>
                <th className="p-3">No.</th>
                <th className="p-3">Purchase No.</th>
                <th className="p-3">Date</th>
                <th className="p-3">Supplier</th>
                <th className="p-3 text-right">Total</th>
                <th className="p-3 text-right">Paid</th>
                <th className="p-3 text-right">Balance</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-center">Action</th>
              </tr>
            </thead>

            <tbody>
              {!loading &&
                rows.map((purchase, index) => (
                  <tr
                    key={purchase.id}
                    className="
                      border-b border-neutral-100
                      hover:bg-neutral-500/5
                      dark:border-white/5
                    "
                  >
                    <td className="p-3 text-xs text-neutral-500">
                      {page * 15 + index + 1}
                    </td>

                    <td className="p-3">
                      <span
                        className="
                          rounded-md
                          bg-blue-500/10
                          px-2 py-1
                          text-xs font-semibold
                          text-blue-600
                          dark:text-blue-400
                        "
                      >
                        {purchase.purchaseNo}
                      </span>
                    </td>

                    <td className="p-3 whitespace-nowrap">
                      {purchase.purchaseDate}
                    </td>

                    <td className="p-3">
                      {purchase.supplierNameSnapshot ||
                        "—"}
                    </td>

                    <td
                      className="
                        whitespace-nowrap p-3
                        text-right font-semibold
                        tabular-nums
                      "
                    >
                      {displayAmount(
                        purchase.grandTotal,
                        purchase.currency
                      )}
                    </td>

                    <td
                      className="
                        whitespace-nowrap p-3
                        text-right tabular-nums
                        text-emerald-600
                      "
                    >
                      {displayAmount(
                        purchase.paidAmount,
                        purchase.currency
                      )}
                    </td>

                    <td
                      className="
                        whitespace-nowrap p-3
                        text-right tabular-nums
                        text-amber-600
                      "
                    >
                      {displayAmount(
                        purchase.outstandingAmount,
                        purchase.currency
                      )}
                    </td>

                    <td className="space-y-1 p-3">
                      <span
                        className={`
                          inline-block
                          rounded-md px-2 py-1
                          text-[10px] font-semibold
                          ${statusStyle(purchase.status)}
                        `}
                      >
                        {purchase.status}
                      </span>

                      <br />

                      <span
                        className={`
                          inline-block
                          rounded-md px-2 py-1
                          text-[10px]
                          ${statusStyle(
                            purchase.paymentStatus
                          )}
                        `}
                      >
                        {purchase.paymentStatus}
                      </span>
                    </td>

                    <td className="p-3 text-center">
                      <Link
                        href={`/dashboard/purchases/${purchase.id}`}
                        title="View Purchase"
                        aria-label={`View ${purchase.purchaseNo}`}
                        className="
                          inline-grid size-9
                          place-items-center
                          rounded-lg
                          bg-blue-500/10
                          text-blue-600
                          hover:bg-blue-500/20
                        "
                      >
                        <Eye size={17} />
                      </Link>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>

          {/* LOADING */}

          {loading && (
            <div
              role="status"
              className="
                flex flex-col items-center
                gap-3 py-12
              "
            >
              <Loader2
                className="
                  size-8 animate-spin
                  text-blue-600
                "
              />

              <p className="text-sm text-neutral-500">
                Loading purchases...
              </p>
            </div>
          )}

          {/* EMPTY STATE */}

          {!loading &&
            !rows.length &&
            !error && (
              <div
                className="
                  flex flex-col items-center
                  gap-3 py-12
                  text-neutral-400
                "
              >
                <ShoppingBag
                  className="size-12 opacity-50"
                />

                <p className="text-sm">
                  ဝယ်ယူစာရင်း မရှိသေးပါ။
                </p>

                <Link
                  href="/dashboard/purchases/new"
                  className={primary}
                >
                  <Plus size={17} />

                  New Purchase
                </Link>
              </div>
            )}
        </div>

        {/* =================================
            PAGINATION
        ================================= */}

        <div
          className="
            mt-4 flex items-center
            justify-between gap-2
          "
        >
          <button
            type="button"
            disabled={loading || page === 0}
            onClick={() => {
              setPage((value) => value - 1);
            }}
            className={button}
          >
            <ChevronLeft size={18} />

            Previous
          </button>

          <span
            className="
              text-xs tabular-nums
              text-neutral-500
            "
          >
            Page {pages ? page + 1 : 0} / {pages}
          </span>

          <button
            type="button"
            disabled={
              loading ||
              page + 1 >= pages
            }
            onClick={() => {
              setPage((value) => value + 1);
            }}
            className={button}
          >
            Next

            <ChevronRight size={18} />
          </button>
        </div>

      </section>
    </main>
  );
}