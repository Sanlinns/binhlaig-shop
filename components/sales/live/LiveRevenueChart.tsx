"use client";
import { useMoneyFormatter } from "@/components/currency/CurrencyProvider";


import { useState } from "react";
import { ChartNoAxesColumnIncreasing } from "lucide-react";

import type { HourlyRevenue } from "@/lib/sales/live";


interface Props {
  data: HourlyRevenue[];
}

export default function LiveRevenueChart({
  data,
}: Props) {
  const { formatMoney } = useMoneyFormatter();

  const [selectedHour, setSelectedHour] =
    useState<number | null>(null);

  const max = Math.max(
    1,
    ...data.map((item) => item.revenue)
  );

  const selected = data.find(
    (item) => item.hour === selectedHour
  );

  return (
    <section
      className="
        min-w-0 rounded-xl bg-white/75
        p-3 backdrop-blur-xl
        dark:bg-neutral-900/65
      "
    >
      <header className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ChartNoAxesColumnIncreasing
            size={16}
            className="text-emerald-500"
          />

          <h2 className="text-xs font-semibold">
            နာရီအလိုက် ရောင်းအား
          </h2>
        </div>

        <span className="text-[10px] text-neutral-500">
          Hourly Revenue
        </span>
      </header>

      <div className="mb-2 flex h-8 items-center justify-between rounded-lg bg-neutral-500/5 px-2 text-xs">
        {selected ? (
          <>
            <span className="text-neutral-500">
              {selected.label}
            </span>

            <span className="font-semibold text-emerald-500">
              {formatMoney(selected.revenue)}
            </span>

            <span className="text-neutral-500">
              {selected.transactions} receipts
            </span>
          </>
        ) : (
          <span className="text-neutral-500">
            နာရီတစ်ခုကို ရွေးချယ်ပြီး ရောင်းအားကြည့်ပါ။
          </span>
        )}
      </div>

      <div className="flex gap-2">
        {/* Y Axis */}

        <div className="relative h-48 w-12 shrink-0 sm:h-56">
          {[1, 0.75, 0.5, 0.25, 0].map(
            (ratio) => (
              <span
                key={ratio}
                style={{
                  top: `${(1 - ratio) * 100}%`,
                }}
                className="
                  absolute right-0
                  -translate-y-1/2
                  text-[9px] tabular-nums
                  text-neutral-500
                "
              >
                {new Intl.NumberFormat("en", {
                  notation: "compact",
                  maximumFractionDigits: 1,
                }).format(max * ratio)}
              </span>
            )
          )}
        </div>

        {/* Chart */}

        <div className="min-w-0 flex-1">
          <div className="relative h-48 sm:h-56">
            <div className="pointer-events-none absolute inset-0">
              {[0, 25, 50, 75, 100].map(
                (position) => (
                  <div
                    key={position}
                    style={{
                      top: `${position}%`,
                    }}
                    className="
                      absolute w-full
                      border-t border-dashed
                      border-neutral-200/70
                      dark:border-neutral-700/60
                    "
                  />
                )
              )}
            </div>

            <div className="relative flex h-full items-end gap-[3px] sm:gap-1">
              {data.map((item) => {
                const height =
                  (item.revenue / max) * 100;

                return (
                  <button
                    key={item.hour}
                    type="button"
                    aria-label={`${item.label}: ${formatMoney(item.revenue)}`}
                    title={`${item.label}: ${formatMoney(item.revenue)} `}
                    onMouseEnter={() =>
                      setSelectedHour(item.hour)
                    }
                    onFocus={() =>
                      setSelectedHour(item.hour)
                    }
                    onClick={() =>
                      setSelectedHour(item.hour)
                    }
                    className="
                      group relative flex h-full
                      min-w-0 flex-1 items-end
                      rounded-sm outline-none
                      focus:ring-1 focus:ring-emerald-500
                    "
                  >
                    <div
                      style={{
                        height: `${height}%`,
                        minHeight:
                          item.revenue > 0 ? "3px" : "0px",
                      }}
                      className={`
                        w-full rounded-t-sm
                        bg-gradient-to-t
                        from-emerald-700
                        to-emerald-400
                        transition-all duration-700
                        dark:from-emerald-900
                        dark:to-emerald-400
                        ${
                          selectedHour === item.hour
                            ? "brightness-125"
                            : ""
                        }
                      `}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* X Axis */}

          <div className="mt-2 grid grid-cols-6 text-center text-[9px] text-neutral-500">
            {["00", "04", "08", "12", "16", "20"].map(
              (hour) => (
                <span key={hour}>
                  {hour}:00
                </span>
              )
            )}
          </div>
        </div>
      </div>
    </section>
  );
}