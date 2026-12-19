"use client";
import { formatShopDate } from "@/lib/currency/timezone";
import { useMoneyFormatter } from "@/components/currency/CurrencyProvider";


import {
  useState,
  useEffect,
  useMemo,
} from "react";

import Link from "next/link";

import {
  Activity,
  RefreshCw,
  Radio,
  Pause,
  Play,
  AlertCircle,
  ReceiptText,
  TrendingUp,
} from "lucide-react";

import LiveSummaryCards from "./LiveSummaryCards";
import LiveRevenueChart from "./LiveRevenueChart";
import LivePaymentChart from "./LivePaymentChart";

import type { SalesResponse } from "@/lib/sales/types";

import {
  calculateLiveSales,
} from "@/lib/sales/live";

import {
  getCashier,
  getPaymentLabel,
} from "@/lib/sales/utils";

interface Props {
  initialData: SalesResponse;
  initialTime: string;
}

const REFRESH_INTERVAL = 5000;

export default function LiveSalesDashboard({
  initialData,
  initialTime,
}: Props) {
  const { config: currency, formatMoney } = useMoneyFormatter();
  const formatDate = (value: string) => formatShopDate(value, currency);

  const [data, setData] = useState(initialData);
  const [live, setLive] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] =
    useState(initialTime);

  const [now, setNow] = useState(initialTime);
  const [refreshKey, setRefreshKey] = useState(0);
  const [authorized, setAuthorized] = useState(true);

  /* ==================================
     SHOP CLOCK
  ================================== */

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date().toISOString());
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  /* ==================================
     LIVE SALES POLLING
  ================================== */

  useEffect(() => {
    if (!authorized) return;

    let disposed = false;
    let busy = false;

    let timer: ReturnType<
      typeof setTimeout
    > | undefined;

    let controller: AbortController | null = null;

    function schedule() {
      if (
        disposed ||
        !live ||
        document.visibilityState !== "visible"
      ) {
        return;
      }

      timer = setTimeout(
        fetchSales,
        REFRESH_INTERVAL
      );
    }

    async function fetchSales() {
      if (
        disposed ||
        busy ||
        document.visibilityState !== "visible"
      ) {
        return;
      }

      if (timer) {
        clearTimeout(timer);
        timer = undefined;
      }

      busy = true;

      const requestController =
        new AbortController();

      controller = requestController;

      setRefreshing(true);

      const timeout = setTimeout(() => {
        requestController.abort();
      }, 15000);

      try {
        const response = await fetch("/api/sales", {
          method: "GET",
          cache: "no-store",
          credentials: "same-origin",
          signal: requestController.signal,
        });

        if (disposed) return;

        if (response.status === 401) {
          setAuthorized(false);
          window.location.assign("/sign-in");
          return;
        }

        if (response.status === 403) {
          setAuthorized(false);

          setError(
            "အရောင်းစာရင်း ကြည့်ရှုခွင့် မရှိပါ။"
          );

          return;
        }

        const result = await response
          .json()
          .catch(() => null);

        if (!response.ok) {
          throw new Error(
            result?.message ||
              `Sales API Error: HTTP ${response.status}`
          );
        }

        if (
          !result ||
          !Array.isArray(result.receipts) ||
          !["SHOP", "MY"].includes(result.scope)
        ) {
          throw new Error(
            "Invalid sales response format"
          );
        }

        if (disposed) return;

        const updatedAt = new Date().toISOString();

        setData(result);
        setLastUpdated(updatedAt);
        setNow(updatedAt);
        setError("");

      } catch (error) {
        if (disposed) return;

        setError(
          error instanceof Error
            ? error.name === "AbortError"
              ? "Sales API တုံ့ပြန်မှု ကြာမြင့်နေပါသည်။"
              : error.message
            : "Live Sales ချိတ်ဆက်မှု ပြတ်တောက်နေပါသည်။"
        );
      } finally {
        clearTimeout(timeout);

        busy = false;
        controller = null;

        if (!disposed) {
          setRefreshing(false);
          schedule();
        }
      }
    }

    function handleVisibility() {
      if (
        document.visibilityState === "visible"
      ) {
        if (live) {
          void fetchSales();
        }
      } else if (timer) {
        clearTimeout(timer);
        timer = undefined;
      }
    }

    document.addEventListener(
      "visibilitychange",
      handleVisibility
    );

    // Initial load and manual refresh.
    void fetchSales();

    return () => {
      disposed = true;

      if (timer) {
        clearTimeout(timer);
      }

      controller?.abort();

      document.removeEventListener(
        "visibilitychange",
        handleVisibility
      );
    };

  }, [live, refreshKey, authorized]);

  /* ==================================
     SALES CALCULATION
  ================================== */

  const minuteKey = now.slice(0, 16);

  const stats = useMemo(() => {
    return calculateLiveSales(
      data.receipts,
      new Date(minuteKey + ":00Z"),
      currency.timezone
    );
  }, [data.receipts, minuteKey, currency.timezone]);

  const clock = new Intl.DateTimeFormat("en-GB", {
    timeZone: currency.timezone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(new Date(now));

  const lastUpdateTime =
    new Intl.DateTimeFormat("en-GB", {
      timeZone: currency.timezone,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).format(new Date(lastUpdated));

  const maxProductRevenue = Math.max(
    1,
    ...stats.topProducts.map(
      (product) => product.revenue
    )
  );

  const connected =
    live &&
    authorized &&
    !error;

  if (!authorized) {
    return (
      <div className="p-4">
        <div className="rounded-xl bg-red-500/10 p-4 text-sm text-red-500">
          {error || "Session ပြန်လည်ဝင်ရောက်ပေးပါ။"}

          <Link
            href="/sign-in"
            className="ml-3 underline"
          >
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <main
      className="
        flex w-full min-w-0 flex-col
        gap-3 p-2 pb-24
        sm:px-3 lg:px-4
      "
    >
      {/* =================================
          COMPACT LIVE HEADER
      ================================= */}

      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg bg-emerald-500/10">
            <Activity
              size={17}
              className="text-emerald-500"
            />
          </div>

          <div>
            <h1 className="text-sm font-semibold">
              Live Sales Dashboard
            </h1>

            <p className="text-[10px] text-neutral-500">
              {stats.today}
              {" · "}
              {data.scope === "SHOP"
                ? "Shop Sales"
                : "My Sales"}
            </p>
          </div>

          <div
            className={`
              ml-1 flex items-center gap-1
              rounded-md px-2 py-1 text-[10px]
              ${
                connected
                  ? "bg-emerald-500/10 text-emerald-500"
                  : "bg-amber-500/10 text-amber-500"
              }
            `}
          >
            <Radio
              size={12}
              className={
                connected ? "animate-pulse" : ""
              }
            />

            {error
              ? "Offline"
              : live
                ? "Live"
                : "Paused"}
          </div>
        </div>

        {/* Clock & Controls */}

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="
              rounded-md bg-neutral-500/10
              px-2 py-1 font-mono
              text-xs tabular-nums
            "
          >
            {clock}
          </span>

          <button
            type="button"
            title={live ? "Pause live updates" : "Resume live updates"}
            aria-label={live ? "Pause live updates" : "Resume live updates"}
            onClick={() => setLive((value) => !value)}
            className="flex size-8 items-center justify-center rounded-lg bg-neutral-500/10 hover:bg-neutral-500/20"
          >
            {live ? (
              <Pause size={14} />
            ) : (
              <Play size={14} />
            )}
          </button>

          <button
            type="button"
            title="Refresh"
            aria-label="Refresh sales"
            disabled={refreshing}
            onClick={() =>
              setRefreshKey((value) => value + 1)
            }
            className="flex size-8 items-center justify-center rounded-lg bg-blue-500/10 text-blue-500 disabled:opacity-40"
          >
            <RefreshCw
              size={14}
              className={
                refreshing ? "animate-spin" : ""
              }
            />
          </button>

          <Link
            href="/dashboard/sales"
            className="
              flex h-8 items-center gap-1.5
              rounded-lg bg-neutral-500/10
              px-3 text-[11px] font-medium
            "
          >
            <ReceiptText size={14} />
            Sales
          </Link>
        </div>
      </header>

      {/* Connection Status */}

      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[10px] text-neutral-500">
        <span>
          Last updated: {lastUpdateTime}
        </span>

        <span>
          {live
            ? "Auto refresh · 5 seconds"
            : "Auto refresh paused"}
          {" · "}
          {currency.timezone}
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg bg-red-500/10 p-2.5 text-xs text-red-500"
        >
          <AlertCircle size={15} />

          <p>
            {error}
            {" — "}
            နောက်ဆုံးရရှိထားသော Data ကို ပြသနေပါသည်။
          </p>
        </div>
      )}

      {/* =================================
          SUMMARY CARDS
      ================================= */}

      <LiveSummaryCards
        summary={stats.summary}
        growth={stats.growth}
        averageReceipt={stats.averageReceipt}
      />

      {/* =================================
          MAIN CHARTS
      ================================= */}

      <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <LiveRevenueChart
            data={stats.hourly}
          />
        </div>

        <LivePaymentChart
          summary={stats.summary}
        />
      </div>

      {/* =================================
          TOP PRODUCTS & LIVE TRANSACTIONS
      ================================= */}

      <div className="grid min-w-0 grid-cols-1 gap-3 xl:grid-cols-3">

        {/* Top Products */}

        <section className="rounded-xl bg-white/75 p-3 backdrop-blur-xl dark:bg-neutral-900/65">
          <header className="mb-3 flex items-center gap-2">
            <TrendingUp
              size={15}
              className="text-blue-500"
            />

            <h2 className="text-xs font-semibold">
              ရောင်းရငွေအများဆုံး ပစ္စည်းများ
            </h2>
          </header>

          <div className="space-y-3">
            {stats.topProducts.map(
              (product, index) => (
                <div
                  key={product.id}
                  className="space-y-1.5"
                >
                  <div className="flex items-center gap-2 text-xs">
                    <span className="w-4 text-[10px] text-neutral-400">
                      {index + 1}.
                    </span>

                    <span className="min-w-0 flex-1 truncate">
                      {product.name}
                    </span>

                    <span className="shrink-0 font-semibold tabular-nums">
                      {formatMoney(product.revenue)}
                    </span>
                  </div>

                  <div className="h-1.5 overflow-hidden rounded-full bg-blue-500/10">
                    <div
                      style={{
                        width: `${
                          (product.revenue /
                            maxProductRevenue) *
                          100
                        }%`,
                      }}
                      className="
                        h-full rounded-full
                        bg-gradient-to-r
                        from-blue-700
                        to-cyan-400
                        transition-all duration-700
                      "
                    />
                  </div>
                </div>
              )
            )}

            {stats.topProducts.length === 0 && (
              <p className="py-10 text-center text-xs text-neutral-500">
                ယနေ့ အရောင်းစာရင်း မရှိသေးပါ။
              </p>
            )}
          </div>
        </section>

        {/* Live Sales Table */}

        <section className="min-w-0 overflow-hidden rounded-xl bg-white/75 backdrop-blur-xl dark:bg-neutral-900/65 xl:col-span-2">
          <header className="flex items-center justify-between gap-2 p-3">
            <div className="flex items-center gap-2">
              <span
                className={`
                  size-2 rounded-full
                  ${
                    connected
                      ? "animate-pulse bg-emerald-500"
                      : "bg-neutral-400"
                  }
                `}
              />

              <h2 className="text-xs font-semibold">
                နောက်ဆုံးရောင်းချမှုများ
              </h2>
            </div>

            <Link
              href="/dashboard/sales"
              className="text-[10px] text-blue-500 hover:underline"
            >
              View All
            </Link>
          </header>

          <div className="max-h-[420px] overflow-auto">
            <table className="w-full min-w-[550px] border-collapse text-xs">
              <thead className="sticky top-0 z-10">
                <tr className="bg-neutral-100 text-left text-[10px] text-neutral-500 dark:bg-neutral-800">
                  <th className="px-3 py-2">
                    Receipt No.
                  </th>

                  <th className="px-3 py-2">
                    အချိန်
                  </th>

                  <th className="px-3 py-2">
                    ဝန်ထမ်း
                  </th>

                  <th className="px-3 py-2">
                    Payment
                  </th>

                  <th className="px-3 py-2 text-right">
                    ရောင်းရငွေ
                  </th>
                </tr>
              </thead>

              <tbody>
                {stats.latestReceipts.map(
                  (receipt) => (
                    <tr
                      key={receipt.id}
                      className="
                        border-b border-neutral-200/40
                        hover:bg-blue-500/5
                        dark:border-neutral-800/70
                      "
                    >
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] font-medium text-blue-500">
                        {receipt.receiptNo}
                      </td>

                      <td className="whitespace-nowrap px-3 py-2 text-neutral-500">
                        {formatDate(receipt.createdAt)}
                      </td>

                      <td className="whitespace-nowrap px-3 py-2">
                        {getCashier(receipt)}
                      </td>

                      <td className="whitespace-nowrap px-3 py-2">
                        <span
                          className={
                            receipt.paymentMethod === "CASH"
                              ? "text-emerald-500"
                              : "text-violet-500"
                          }
                        >
                          {getPaymentLabel(
                            receipt.paymentMethod
                          )}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums">
                        {formatMoney(
                          receipt.grandTotal
                        )}

                        <span className="ml-1 text-[9px] font-normal text-neutral-400">

                        </span>
                      </td>
                    </tr>
                  )
                )}

                {stats.latestReceipts.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-20 text-center text-neutral-500"
                    >
                      ယနေ့ အရောင်းစာရင်း မရှိသေးပါ။
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}