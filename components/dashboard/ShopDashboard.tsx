"use client";
import { useMoneyFormatter } from "@/components/currency/CurrencyProvider";

import { useEffect, useState } from "react";
import Link from "next/link";

import {
  Activity,
  ArrowUpRight,
  Banknote,
  ChartNoAxesCombined,
  Package,
  PackagePlus,
  PackageX,
  ReceiptText,
  RefreshCw,
  ShoppingCart,
  Smartphone,
  Wallet,
} from "lucide-react";

import type {
  DashboardOverview,
} from "@/lib/dashboard/types";

import {

  getPaymentLabel,
} from "@/lib/sales/utils";

import { formatShopDate } from "@/lib/currency/timezone";
import WeeklySalesChart from "./WeeklySalesChart";

/* ========================================
   COMMON STYLES
======================================== */

const panel = `
  min-w-0 rounded-xl
  bg-white/75 p-3
  shadow-sm backdrop-blur-xl
  dark:bg-neutral-900/70
`;



/* ========================================
   QUICK ACCESS
======================================== */

const quickLinks = [
  {
    title: "POS Register",
    href: "/dashboard/pos",
    icon: ShoppingCart,
    color: "text-blue-500",
  },
  {
    title: "Products",
    href: "/dashboard/products",
    icon: Package,
    color: "text-violet-500",
  },
  {
    title: "New Product",
    href: "/dashboard/products/create",
    icon: PackagePlus,
    color: "text-indigo-500",
  },
  {
    title: "Sales",
    href: "/dashboard/sales",
    icon: ReceiptText,
    color: "text-emerald-500",
  },
  {
    title: "Live Sales",
    href: "/dashboard/sales/live",
    icon: Activity,
    color: "text-cyan-500",
  },
];

/* ========================================
   COMPONENT
======================================== */

export default function ShopDashboard({
  initialData,
}: {
  initialData: DashboardOverview;
}) {
  const { config: currency, formatMoney } = useMoneyFormatter();
  const money = formatMoney;
  const formatDate = (value: string) => formatShopDate(value, currency);
  const [data, setData] =
    useState(initialData);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState("");

  const [blocked, setBlocked] =
    useState(false);

  const [refreshKey, setRefreshKey] =
    useState(0);

  /* ========================================
     AUTO REFRESH
     30 SECONDS
  ======================================== */

  useEffect(() => {
    if (blocked) return;

    let disposed = false;
    let busy = false;

    let timer:
      | ReturnType<typeof setTimeout>
      | undefined;

    let controller:
      | AbortController
      | undefined;

    const clearTimer = () => {
      if (timer !== undefined) {
        clearTimeout(timer);
      }

      timer = undefined;
    };

    function schedule() {
      clearTimer();

      if (
        !disposed &&
        document.visibilityState === "visible"
      ) {
        timer = setTimeout(refresh, 30000);
      }
    }

    async function refresh() {
      if (
        disposed ||
        busy ||
        document.visibilityState !== "visible"
      ) {
        return;
      }

      clearTimer();

      busy = true;

      const request = new AbortController();

      controller = request;

      const timeout = setTimeout(
        () => request.abort(),
        25000
      );

      setRefreshing(true);

      try {
        const response = await fetch(
          "/api/dashboard/overview",
          {
            cache: "no-store",
            credentials: "same-origin",
            signal: request.signal,
          }
        );

        const result = await response
          .json()
          .catch(() => null);

        if (disposed) return;

        /* =================================
           SESSION VALIDATION
        ================================= */

        if (
          response.status === 401 ||
          response.status === 403
        ) {
          setBlocked(true);

          setError(
            response.status === 401
              ? "Session သက်တမ်းကုန်ဆုံးပါပြီ။"
              : "Dashboard ကြည့်ရှုခွင့် မရှိပါ။"
          );

          if (response.status === 401) {
            window.location.assign("/sign-in");
          }

          return;
        }

        /* =================================
           API RESPONSE VALIDATION
        ================================= */

        if (
          !response.ok ||
          !result?.today ||
          !result?.inventory ||
          !Array.isArray(result?.weekly) ||
          !Array.isArray(result?.stockAlerts) ||
          !Array.isArray(result?.recentSales)
        ) {
          throw new Error(
            result?.message ||
              `Dashboard API error (${response.status})`
          );
        }

        /* =================================
           HOURLY DATA VALIDATION
        ================================= */

        if (
          !Array.isArray(result.hourly) ||
          result.hourly.length !== 24
        ) {
          throw new Error(
            "Today Hourly Sales Data မရရှိသေးပါ။"
          );
        }

        const invalidWeeklyData =
          result.weekly.length !== 7 ||
          result.weekly.some(
            (point: {
              date?: string;
              revenue?: number;
              hourly?: unknown[];
            } | null) =>
              !point ||
              typeof point.date !== "string" ||
              !Number.isFinite(point.revenue) ||
              !Array.isArray(point.hourly) ||
              point.hourly.length !== 24
          );

        if (invalidWeeklyData) {
          throw new Error(
            "Weekly Hourly Sales Data မပြည့်စုံသေးပါ။"
          );
        }

        /* =================================
           UPDATE DASHBOARD
        ================================= */

        setData(result as DashboardOverview);

        setError("");
      } catch (e) {
        if (!disposed) {
          setError(
            e instanceof Error &&
              e.name !== "AbortError"
              ? e.message
              : "Dashboard ချိတ်ဆက်မှု ကြာမြင့်နေပါသည်။"
          );
        }
      } finally {
        clearTimeout(timeout);

        busy = false;

        if (!disposed) {
          setRefreshing(false);
          schedule();
        }
      }
    }

    /* ========================================
       BROWSER VISIBILITY
    ======================================== */

    const onVisibility = () => {
      if (
        document.visibilityState === "visible"
      ) {
        void refresh();
      } else {
        clearTimer();
      }
    };

    document.addEventListener(
      "visibilitychange",
      onVisibility
    );

    if (refreshKey > 0) {
      void refresh();
    } else {
      schedule();
    }

    return () => {
      disposed = true;

      clearTimer();

      controller?.abort();

      document.removeEventListener(
        "visibilitychange",
        onVisibility
      );
    };
  }, [refreshKey, blocked]);

  /* ========================================
     BLOCKED SESSION
  ======================================== */

  if (blocked) {
    return (
      <div
        className="
          m-3 rounded-xl
          bg-red-500/10 p-4
          text-sm text-red-500
        "
      >
        {error}{" "}

        <Link
          href="/sign-in"
          className="underline"
        >
          Sign in
        </Link>
      </div>
    );
  }

  /* ========================================
     SUMMARY CARDS
  ======================================== */

  const stats = [
    {
      title: "ယခုလ ရောင်းရငွေ",
      value: money(data.monthlyRevenue),
      icon: ChartNoAxesCombined,
      color:
        "text-blue-600 dark:text-blue-400",
      href: "/dashboard/sales",
    },
    {
      title: "ကုန်ပစ္စည်း စုစုပေါင်း",
      value: `${data.inventory.total} မျိုး`,
      icon: Package,
      color:
        "text-violet-600 dark:text-violet-400",
      href: "/dashboard/products",
    },
    {
      title: "ရောင်းချနိုင်သော ပစ္စည်း",
      value: `${data.inventory.available} မျိုး`,
      icon: Package,
      color:
        "text-emerald-600 dark:text-emerald-400",
      href: "/dashboard/products",
    },
    {
      title: "လက်ကျန်ကုန်ဆုံး",
      value: `${data.inventory.outOfStock} မျိုး`,
      icon: PackageX,
      color:
        "text-red-600 dark:text-red-400",
      href: "/dashboard/products",
    },
  ];

  /* ========================================
     PAYMENT SUMMARY
  ======================================== */

  const payments = [
    {
      label: "Cash",
      value: data.today.cashRevenue,
      icon: Banknote,
      color:
        "text-emerald-600 dark:text-emerald-400",
    },
    {
      label: "Mobile Pay",
      value: data.today.mobileRevenue,
      icon: Smartphone,
      color:
        "text-violet-600 dark:text-violet-400",
    },
    {
      label: "Receipts",
      value: data.today.transactions,
      icon: ReceiptText,
      color:
        "text-blue-600 dark:text-blue-400",
    },
  ];

  /* ========================================
     INVENTORY STATUS
  ======================================== */

  const inventoryItems = [
    {
      label: "ရောင်းချနိုင်",
      value: data.inventory.available,
      color: "bg-emerald-500",
    },
    {
      label: "ရောင်းချရန် ပိတ်ထား",
      value: data.inventory.unavailable,
      color: "bg-amber-500",
    },
    {
      label: "လက်ကျန်ကုန်ဆုံး",
      value: data.inventory.outOfStock,
      color: "bg-red-500",
    },
  ];

  /* ========================================
     RENDER
  ======================================== */

  return (
    <main
      className="
        mx-auto flex w-full min-w-0
        flex-col gap-3 px-2
        pb-28 pt-2 sm:px-4
      "
    >
      {/* =================================
          DASHBOARD HEADER
      ================================= */}

      <header
        className="
          flex flex-wrap items-center
          justify-between gap-2
        "
      >
        <div>
          <h1 className="text-sm font-semibold tracking-tight">
            Binhlaig Shop · Dashboard
          </h1>

          <p className="text-[11px] text-neutral-500">
            {data.date} ·{" "}

            {data.scope === "SHOP"
              ? "Shop Sales"
              : "My Sales (ကိုယ်ပိုင်အရောင်းစာရင်း)"}
          </p>
        </div>

        <div
          className="
            flex items-center gap-2
            text-[10px] text-neutral-500
          "
        >
          <span>
            {error
              ? "Data may be stale"
              : refreshing
                ? "Updating…"
                : `Updated ${formatDate(
                    data.updatedAt
                  )}`}
          </span>

          <button
            type="button"
            disabled={refreshing}
            onClick={() =>
              setRefreshKey((v) => v + 1)
            }
            aria-label="Refresh dashboard"
            title="Refresh"
            className="
              flex size-8 items-center
              justify-center rounded-lg
              bg-blue-500/10 text-blue-500
              transition-colors
              hover:bg-blue-500/20
              disabled:opacity-50
            "
          >
            <RefreshCw
              size={15}
              className={
                refreshing
                  ? "animate-spin"
                  : ""
              }
            />
          </button>
        </div>
      </header>

      {/* =================================
          ERROR MESSAGE
      ================================= */}

      {error && (
        <p
          role="alert"
          className="
            rounded-lg bg-red-500/10
            p-2 text-xs text-red-600
            dark:text-red-400
          "
        >
          {error} — နောက်ဆုံးရရှိထားသော Data
          ကို ပြသနေပါသည်။
        </p>
      )}

      {/* =================================
          REVENUE & SUMMARY CARDS
      ================================= */}

      <div className="grid min-w-0 gap-3 lg:grid-cols-2">

        {/* TODAY REVENUE */}

        <section
          className={`${panel} relative overflow-hidden`}
        >
          <div
            className="
              pointer-events-none absolute
              -right-20 -top-20 size-56
              rounded-full bg-emerald-500/15
              blur-3xl
            "
          />

          <div
            className="
              relative flex items-center
              justify-between
            "
          >
            <p
              className="
                flex items-center gap-2
                text-xs text-neutral-500
              "
            >
              <Wallet
                size={16}
                className="text-emerald-500"
              />

              ယနေ့ ရောင်းရငွေ
            </p>

            <Link
              href="/dashboard/sales/live"
              className="
                flex items-center gap-1
                text-[11px]
                text-emerald-600
                dark:text-emerald-400
              "
            >
              Live Sales

              <ArrowUpRight size={13} />
            </Link>
          </div>

          <p
            className="
              relative my-3 break-words
              text-2xl font-bold tabular-nums
              text-emerald-600
              dark:text-emerald-400
              sm:text-3xl
            "
          >
            {formatMoney(data.today.revenue)}

            <span className="ml-1 text-xs font-normal">

            </span>
          </p>

          {/* PAYMENT BREAKDOWN */}

          <div
            className="
              relative grid grid-cols-3
              gap-2 border-t
              border-neutral-500/10 pt-3
            "
          >
            {payments.map((item) => (
              <div
                key={item.label}
                className="min-w-0"
              >
                <p
                  className="
                    flex items-center gap-1
                    text-[10px] text-neutral-500
                  "
                >
                  <item.icon
                    size={12}
                    className={item.color}
                  />

                  {item.label}
                </p>

                <p
                  className="
                    mt-1 break-words text-xs
                    font-semibold tabular-nums
                    sm:text-sm
                  "
                >
                  {item.label === "Receipts" ? item.value.toLocaleString("en-US") : formatMoney(item.value)}
                </p>
              </div>
            ))}
          </div>

          {data.today.otherRevenue !== 0 && (
            <p className="mt-2 text-[11px] text-neutral-500">
              Other payments:{" "}

              {money(data.today.otherRevenue)}
            </p>
          )}
        </section>

        {/* SUMMARY CARDS */}

        <div className="grid grid-cols-2 gap-2">
          {stats.map((item) => (
            <Link
              key={item.title}
              href={item.href}
              className={`
                ${panel}
                flex items-center gap-2
                transition
                hover:bg-blue-500/5
              `}
            >
              <div
                className={`
                  flex size-8 shrink-0
                  items-center justify-center
                  rounded-lg bg-neutral-500/10
                  ${item.color}
                `}
              >
                <item.icon size={17} />
              </div>

              <div className="min-w-0">
                <p className="text-[10px] text-neutral-500">
                  {item.title}
                </p>

                <p
                  className={`
                    mt-1 break-words
                    text-sm font-semibold
                    tabular-nums
                    ${item.color}
                  `}
                >
                  {item.value}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* =================================
          QUICK ACCESS
      ================================= */}

      <nav
        aria-label="Quick access"
        className={`${panel} flex flex-wrap gap-2`}
      >
        {quickLinks.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="
              flex min-h-9 flex-1 basis-28
              items-center justify-center gap-2
              rounded-lg bg-neutral-500/5
              px-2 py-2 text-xs font-medium
              transition-colors
              hover:bg-blue-500/10
            "
          >
            <item.icon
              size={17}
              className={item.color}
            />

            {item.title}
          </Link>
        ))}
      </nav>

      {/* =================================
          SALES CHART & INVENTORY
      ================================= */}

      <div
        className="
          grid min-w-0 gap-3
          lg:grid-cols-3
        "
      >

        {/* =================================
            INTERACTIVE SALES CHART

            Weekly → Selected Date → Hourly
        ================================= */}

        <div className="min-w-0 lg:col-span-2">

          <WeeklySalesChart
            data={data.weekly}
            hourly={data.hourly}
            today={data.date}
          />

        </div>

        {/* =================================
            INVENTORY STATUS
        ================================= */}

        <section className={panel}>
          <h2 className="text-xs font-semibold">
            Inventory Status
          </h2>

          <p className="mt-3 text-2xl font-semibold tabular-nums">
            {data.inventory.total}

            <span
              className="
                ml-1 text-xs font-normal
                text-neutral-500
              "
            >
              မျိုး
            </span>
          </p>

          {/* INVENTORY PROGRESS */}

          <div
            className="
              my-3 flex h-2
              overflow-hidden rounded-full
              bg-neutral-500/10
            "
          >
            {inventoryItems.map((item) => (
              <span
                key={item.label}
                className={`
                  ${item.color}
                  transition-[width]
                  duration-500
                  motion-reduce:transition-none
                `}
                style={{
                  width: `${
                    data.inventory.total
                      ? (
                          item.value /
                          data.inventory.total
                        ) * 100
                      : 0
                  }%`,
                }}
              />
            ))}
          </div>

          {/* INVENTORY LEGEND */}

          <div className="space-y-3 text-xs">
            {inventoryItems.map((item) => (
              <div
                key={item.label}
                className="flex items-center gap-2"
              >
                <span
                  className={`
                    size-2 rounded-full
                    ${item.color}
                  `}
                />

                <span className="flex-1 text-neutral-500">
                  {item.label}
                </span>

                <span className="font-semibold tabular-nums">
                  {item.value}
                </span>
              </div>
            ))}
          </div>

          <p
            className="
              mt-4 text-[10px]
              text-neutral-500
            "
          >
            Low stock threshold
            မသတ်မှတ်ရသေးပါ။
          </p>
        </section>
      </div>

      {/* =================================
          STOCK ALERTS & RECENT SALES
      ================================= */}

      <div className="grid min-w-0 gap-3 lg:grid-cols-2">

        {/* =================================
            STOCK ALERT TABLE
        ================================= */}

        <section className={panel}>
          <div
            className="
              mb-2 flex items-center
              justify-between
            "
          >
            <h2
              className="
                flex items-center gap-1.5
                text-xs font-semibold
              "
            >
              <PackageX
                size={15}
                className="text-red-500"
              />

              လက်ကျန်ကုန်ဆုံးသော ပစ္စည်း
            </h2>

            <Link
              href="/dashboard/products"
              className="text-[11px] text-blue-500"
            >
              View all
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead
                className="
                  bg-neutral-500/5 text-left
                  text-[11px] text-neutral-500
                "
              >
                <tr>
                  <th className="px-2 py-2 font-medium">
                    ပစ္စည်း
                  </th>

                  <th className="px-2 py-2 text-right font-medium">
                    လက်ကျန်
                  </th>
                </tr>
              </thead>

              <tbody>
                {data.stockAlerts.map((p) => (
                  <tr
                    key={p.id}
                    className="
                      border-b
                      border-neutral-500/10
                      hover:bg-neutral-500/5
                    "
                  >
                    <td className="px-2 py-2">
                      {p.name}
                    </td>

                    <td
                      className="
                        whitespace-nowrap
                        px-2 py-2 text-right
                        text-red-500 tabular-nums
                      "
                    >
                      {p.stock} {p.unit}
                    </td>
                  </tr>
                ))}

                {!data.stockAlerts.length && (
                  <tr>
                    <td
                      colSpan={2}
                      className="
                        py-6 text-center
                        text-neutral-500
                      "
                    >
                      လက်ကျန်ကုန်ဆုံးသော
                      ပစ္စည်း မရှိပါ။
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* =================================
            RECENT SALES TABLE
        ================================= */}

        <section className={panel}>
          <div
            className="
              mb-2 flex items-center
              justify-between
            "
          >
            <h2
              className="
                flex items-center gap-1.5
                text-xs font-semibold
              "
            >
              <ReceiptText
                size={15}
                className="text-blue-500"
              />

              ယနေ့ နောက်ဆုံးအရောင်းစာရင်း
            </h2>

            <Link
              href="/dashboard/sales"
              className="text-[11px] text-blue-500"
            >
              View all
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[400px] text-xs">

              <thead
                className="
                  bg-neutral-500/5 text-left
                  text-[11px] text-neutral-500
                "
              >
                <tr>
                  <th className="px-2 py-2 font-medium">
                    Receipt
                  </th>

                  <th className="px-2 py-2 font-medium">
                    အချိန်
                  </th>

                  <th className="px-2 py-2 font-medium">
                    Payment
                  </th>

                  <th className="px-2 py-2 text-right font-medium">
                    ရောင်းရငွေ
                  </th>
                </tr>
              </thead>

              <tbody>
                {data.recentSales.map((r) => (
                  <tr
                    key={r.id}
                    className="
                      border-b
                      border-neutral-500/10
                      hover:bg-neutral-500/5
                    "
                  >
                    <td
                      className="
                        whitespace-nowrap
                        px-2 py-2 font-mono
                        text-[11px] text-blue-500
                      "
                    >
                      {r.receiptNo}
                    </td>

                    <td
                      className="
                        whitespace-nowrap
                        px-2 py-2 text-[11px]
                        text-neutral-500
                      "
                    >
                      {formatDate(r.createdAt)}
                    </td>

                    <td className="px-2 py-2">
                      {getPaymentLabel(
                        r.paymentMethod
                      )}
                    </td>

                    <td
                      className="
                        whitespace-nowrap
                        px-2 py-2 text-right
                        font-semibold tabular-nums
                      "
                    >
                      {formatMoney(r.grandTotal)}
                    </td>
                  </tr>
                ))}

                {!data.recentSales.length && (
                  <tr>
                    <td
                      colSpan={4}
                      className="
                        py-6 text-center
                        text-neutral-500
                      "
                    >
                      ယနေ့ အရောင်းစာရင်း
                      မရှိသေးပါ။
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* =================================
          FOOTER
      ================================= */}

      <p
        className="
          text-right text-[10px]
          text-neutral-500
        "
      >
        Auto refresh: 30 seconds ·
        ရောင်းရငွေသည် အသားတင်အမြတ် မဟုတ်ပါ။
      </p>
    </main>
  );
}
