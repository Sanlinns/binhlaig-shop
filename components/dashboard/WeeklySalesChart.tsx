"use client";

import { useId, useState } from "react";

import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesCombined,
  Clock3,
  TrendingUp,
} from "lucide-react";

import type {
  WeeklySalesPoint,
  HourlySalesPoint,
} from "@/lib/dashboard/types";

/* ========================================
   PROPS
======================================== */

interface Props {
  data: WeeklySalesPoint[];
  hourly: HourlySalesPoint[];
  today: string;
}

/* ========================================
   CHART COLORS
======================================== */

const DAY_COLORS = [
  "#6366F1",
  "#0EA5E9",
  "#8B5CF6",
  "#F59E0B",
  "#EC4899",
  "#3B82F6",
  "#10B981",
];

const TODAY_COLOR = "#10B981";

const moneyFormatter = new Intl.NumberFormat(
  "en-US",
  {
    maximumFractionDigits: 2,
  }
);

const compactFormatter = new Intl.NumberFormat(
  "en-US",
  {
    notation: "compact",
    maximumFractionDigits: 1,
  }
);

function formatMoney(value: number) {
  return moneyFormatter.format(
    Number.isFinite(value) ? value : 0
  );
}

function formatCompact(value: number) {
  return compactFormatter.format(
    Number.isFinite(value) ? value : 0
  );
}

function hourLabel(hour: number) {
  return `${String(hour).padStart(2, "0")}:00`;
}

function getDateLabel(date: string) {
  const parsed = new Date(
    `${date}T00:00:00Z`
  );

  if (Number.isNaN(parsed.getTime())) {
    return date;
  }

  return new Intl.DateTimeFormat(
    "en-GB",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }
  ).format(parsed);
}

/* ========================================
   COMPONENT
======================================== */

export default function WeeklySalesChart({
  data,
  hourly,
  today,
}: Props) {
  const chartId = useId();

  const gradientId = chartId.replace(
    /[^a-zA-Z0-9_-]/g,
    ""
  );

  /* ========================================
     STATES
  ======================================== */

  const [selectedDate, setSelectedDate] =
    useState<string | null>(null);

  const [selectedHour, setSelectedHour] =
    useState<number | null>(null);

  const [hoveredDate, setHoveredDate] =
    useState<string | null>(null);

  const [hoveredHour, setHoveredHour] =
    useState<number | null>(null);

  /* ========================================
     SELECTED DATE
  ======================================== */

  const selectedDay = data.find(
    (item) => item.date === selectedDate
  );

  const isHourlyMode =
    selectedDay !== undefined;

  const dayIndex = data.findIndex(
    (item) => item.date === selectedDate
  );

  function getDayColor(
    date: string,
    index: number
  ) {
    if (date === today) {
      return TODAY_COLOR;
    }

    return DAY_COLORS[
      ((index % DAY_COLORS.length) +
        DAY_COLORS.length) %
        DAY_COLORS.length
    ];
  }

  const activeColor = selectedDay
    ? getDayColor(
        selectedDay.date,
        dayIndex
      )
    : "#3B82F6";

  /* ========================================
     HOURLY DATA
  ======================================== */

  const activeHourly: HourlySalesPoint[] =
    selectedDay &&
    Array.isArray(selectedDay.hourly) &&
    selectedDay.hourly.length === 24
      ? selectedDay.hourly
      : selectedDay?.date === today &&
          Array.isArray(hourly) &&
          hourly.length === 24
        ? hourly
        : [];

  const missingHourly =
    isHourlyMode &&
    activeHourly.length !== 24;

  /* ========================================
     TOTAL REVENUE
  ======================================== */

  const weeklyRevenue = data.reduce(
    (sum, item) => sum + item.revenue,
    0
  );

  const todayRevenue =
    data.find(
      (item) => item.date === today
    )?.revenue ?? 0;

  const activeRevenue = isHourlyMode
    ? selectedDay?.revenue ?? 0
    : weeklyRevenue;

  /* ========================================
     PEAK HOUR
  ======================================== */

  const peakHour = activeHourly.reduce<
    HourlySalesPoint | null
  >(
    (best, item) =>
      !best || item.revenue > best.revenue
        ? item
        : best,
    null
  );

  const bestHour =
    peakHour && peakHour.revenue > 0
      ? peakHour
      : null;

  const activeHour =
    activeHourly.find(
      (item) =>
        item.hour ===
        (hoveredHour ?? selectedHour)
    ) ??
    bestHour ??
    activeHourly[0];

  const activeDailyPoint =
    data.find(
      (item) =>
        item.date === hoveredDate
    ) ??
    data.find(
      (item) => item.date === today
    ) ??
    data[data.length - 1];

  /* ========================================
     CHART SCALE
  ======================================== */

  const chartValues = isHourlyMode
    ? activeHourly.map(
        (item) => item.revenue
      )
    : data.map(
        (item) => item.revenue
      );

  const maxRevenue = Math.max(
    1,
    ...chartValues
  );

  const ticks = [
    1,
    0.75,
    0.5,
    0.25,
    0,
  ];

  /* ========================================
     CHART ACTIONS
  ======================================== */

  function openDate(date: string) {
    setSelectedDate(date);
    setSelectedHour(null);
    setHoveredDate(null);
    setHoveredHour(null);
  }

  function backToWeekly() {
    setSelectedDate(null);
    setSelectedHour(null);
    setHoveredDate(null);
    setHoveredHour(null);
  }

  /* ========================================
     RENDER
  ======================================== */

  return (
    <section
      className="
        min-w-0 rounded-xl
        bg-white/75 p-3
        shadow-sm backdrop-blur-xl
        dark:bg-neutral-900/70
      "
    >
      {/* =================================
          HEADER
      ================================= */}

      <header
        className="
          flex flex-wrap items-center
          justify-between gap-2
        "
      >
        <div
          className="
            flex min-w-0 items-center
            gap-2
          "
        >
          {isHourlyMode ? (
            <button
              type="button"
              onClick={backToWeekly}
              aria-label="Back to weekly sales"
              className="
                flex size-8 shrink-0
                items-center justify-center
                rounded-lg bg-neutral-500/10
                transition-colors
                hover:bg-neutral-500/20
              "
            >
              <ArrowLeft size={16} />
            </button>
          ) : (
            <ChartNoAxesCombined
              size={17}
              className="text-blue-500"
            />
          )}

          <div className="min-w-0">
            <h2 className="text-xs font-semibold">
              {isHourlyMode
                ? "နာရီအလိုက် ရောင်းအား"
                : "နောက်ဆုံး ၇ ရက် ရောင်းအား"}
            </h2>

            <p
              className="
                mt-0.5 text-[10px]
                text-neutral-500
              "
            >
              {selectedDay
                ? getDateLabel(
                    selectedDay.date
                  )
                : "Weekly Sales Performance"}
            </p>
          </div>
        </div>

        {/* Navigation Buttons */}

        <div
          className="
            flex items-center gap-1
            rounded-lg
            bg-neutral-500/10 p-1
          "
        >
          <button
            type="button"
            onClick={backToWeekly}
            aria-pressed={!isHourlyMode}
            className={`
              flex h-7 items-center
              gap-1.5 rounded-md px-2
              text-[10px] font-medium
              transition-all
              ${
                !isHourlyMode
                  ? `
                    bg-white text-blue-600
                    shadow-sm
                    dark:bg-neutral-700
                    dark:text-blue-400
                  `
                  : "text-neutral-500"
              }
            `}
          >
            <CalendarDays size={12} />

            7 Days
          </button>

          <button
            type="button"
            onClick={() =>
              openDate(today)
            }
            disabled={
              !data.some(
                (item) =>
                  item.date === today
              )
            }
            aria-pressed={
              selectedDay?.date === today
            }
            className={`
              flex h-7 items-center
              gap-1.5 rounded-md px-2
              text-[10px] font-medium
              transition-all
              disabled:opacity-40
              ${
                selectedDay?.date === today
                  ? `
                    bg-white
                    text-emerald-600
                    shadow-sm
                    dark:bg-neutral-700
                    dark:text-emerald-400
                  `
                  : "text-neutral-500"
              }
            `}
          >
            <Clock3 size={12} />

            Today
          </button>
        </div>
      </header>

      {/* =================================
          REVENUE SUMMARY
      ================================= */}

      <div
        className="
          my-4 flex flex-wrap items-end
          justify-between gap-3
        "
      >
        <div className="min-w-0">
          <p
            className="
              text-[10px]
              text-neutral-500
            "
          >
            {selectedDay
              ? `${getDateLabel(
                  selectedDay.date
                )} ရောင်းရငွေ`
              : "၇ ရက် စုစုပေါင်းရောင်းရငွေ"}
          </p>

          <p
            style={{
              color: activeColor,
            }}
            className="
              mt-1 break-words
              text-2xl font-bold
              tabular-nums
              transition-colors
              duration-500
            "
          >
            {formatMoney(activeRevenue)}

            <span
              className="
                ml-1 text-xs font-normal
              "
            >
              ကျပ်
            </span>
          </p>
        </div>

        {!isHourlyMode && (
          <button
            type="button"
            onClick={() => openDate(today)}
            disabled={
              !data.some(
                (item) =>
                  item.date === today
              )
            }
            className="
              rounded-lg
              bg-emerald-500/10
              px-3 py-2 text-left
              transition-colors
              hover:bg-emerald-500/20
              disabled:opacity-40
            "
          >
            <p
              className="
                flex items-center gap-1
                text-[10px]
                text-neutral-500
              "
            >
              ယနေ့ ရောင်းရငွေ

              <ArrowUpRight size={12} />
            </p>

            <p
              className="
                mt-1 text-sm
                font-semibold tabular-nums
                text-emerald-600
                dark:text-emerald-400
              "
            >
              {formatMoney(todayRevenue)}

              <span className="ml-1">
                ကျပ်
              </span>
            </p>
          </button>
        )}
      </div>

      {/* =================================
          SELECTED INFORMATION
      ================================= */}

      <div
        className="
          mb-4 flex min-h-9
          flex-wrap items-center
          justify-between gap-2
          rounded-lg
          bg-neutral-500/5
          px-3 py-2
        "
      >
        <div
          className="
            flex items-center gap-2
          "
        >
          <span
            className="size-2 rounded-full"
            style={{
              backgroundColor:
                isHourlyMode
                  ? activeColor
                  : activeDailyPoint
                    ? getDayColor(
                        activeDailyPoint.date,
                        data.indexOf(
                          activeDailyPoint
                        )
                      )
                    : activeColor,
            }}
          />

          <span
            className="
              text-[11px]
              text-neutral-500
            "
          >
            {isHourlyMode
              ? activeHour
                ? `${hourLabel(
                    activeHour.hour
                  )} – ${hourLabel(
                    activeHour.hour + 1
                  )}`
                : "Hourly data unavailable"
              : activeDailyPoint
                ? getDateLabel(
                    activeDailyPoint.date
                  )
                : "—"}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {isHourlyMode &&
            activeHour && (
              <span
                className="
                  text-[10px]
                  text-neutral-500
                "
              >
                {activeHour.transactions}
                {" receipts"}
              </span>
            )}

          <span
            style={{
              color: activeColor,
            }}
            className="
              text-xs font-semibold
              tabular-nums
            "
          >
            {missingHourly
              ? "—"
              : `${formatMoney(
                  isHourlyMode
                    ? activeHour?.revenue ?? 0
                    : activeDailyPoint?.revenue ??
                      0
                )} ကျပ်`}
          </span>
        </div>
      </div>

      {/* =================================
          CHART AREA
      ================================= */}

      {missingHourly ? (
        <div
          role="alert"
          className="
            flex h-48 items-center
            justify-center
            rounded-lg bg-amber-500/5
            px-4 text-center text-xs
            text-amber-600
            dark:text-amber-400
          "
        >
          ရွေးချယ်ထားသောနေ့၏ Hourly Data
          မရရှိသေးပါ။ Dashboard API ကို
          စစ်ဆေးပါ။
        </div>
      ) : data.length === 0 ? (
        <div
          className="
            flex h-48 items-center
            justify-center text-xs
            text-neutral-500
          "
        >
          အရောင်းစာရင်း မရှိသေးပါ။
        </div>
      ) : (
        <div className="flex gap-2">
          {/* Y Axis */}

          <div
            className="
              relative h-48 w-11
              shrink-0 sm:h-56
            "
          >
            {ticks.map((ratio) => (
              <span
                key={ratio}
                style={{
                  top: `${
                    (1 - ratio) * 100
                  }%`,
                }}
                className="
                  absolute right-0
                  -translate-y-1/2
                  text-[9px]
                  tabular-nums
                  text-neutral-500
                "
              >
                {formatCompact(
                  maxRevenue * ratio
                )}
              </span>
            ))}
          </div>

          {/* Bars & Grid */}

          <div className="min-w-0 flex-1">
            <div
              className="
                relative h-48 sm:h-56
              "
            >
              {/* Grid Lines */}

              <div
                className="
                  pointer-events-none
                  absolute inset-0
                "
              >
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
                        border-neutral-500/15
                      "
                    />
                  )
                )}
              </div>

              {/* =================================
                  WEEKLY CHART
              ================================= */}

              {!isHourlyMode ? (
                <div
                  className="
                    relative flex h-full
                    items-end gap-2
                    sm:gap-3
                  "
                >
                  {data.map(
                    (item, index) => {
                      const color =
                        getDayColor(
                          item.date,
                          index
                        );

                      const height =
                        Math.max(
                          0,
                          item.revenue
                        ) /
                        maxRevenue *
                        200;

                      const id =
                        `${gradientId}-day-${index}`;

                      return (
                        <button
                          key={item.date}
                          type="button"
                          title={`${item.date}: ${formatMoney(item.revenue)} ကျပ်`}
                          aria-label={`View hourly sales for ${item.date}: ${formatMoney(item.revenue)} MMK`}
                          onClick={() =>
                            openDate(item.date)
                          }
                          onMouseEnter={() =>
                            setHoveredDate(
                              item.date
                            )
                          }
                          onMouseLeave={() =>
                            setHoveredDate(null)
                          }
                          onFocus={() =>
                            setHoveredDate(
                              item.date
                            )
                          }
                          onBlur={() =>
                            setHoveredDate(null)
                          }
                          className="
                            group relative
                            h-full min-w-0 flex-1
                            rounded-md
                            transition-colors
                            hover:bg-neutral-500/5
                            focus-visible:ring-2
                            focus-visible:ring-blue-500
                          "
                        >
                          <svg
                            viewBox="0 0 40 200"
                            preserveAspectRatio="none"
                            className="
                              h-full w-full
                              overflow-visible
                            "
                            aria-hidden="true"
                          >
                            <defs>
                              <linearGradient
                                id={id}
                                x1="0%"
                                y1="100%"
                                x2="0%"
                                y2="0%"
                              >
                                <stop
                                  offset="0%"
                                  stopColor={color}
                                  stopOpacity="0.65"
                                />

                                <stop
                                  offset="100%"
                                  stopColor={color}
                                  stopOpacity="1"
                                />
                              </linearGradient>
                            </defs>

                            <rect
                              x="5"
                              y={200 - height}
                              width="30"
                              height={height}
                              rx="4"
                              fill={`url(#${id})`}
                              className="
                                transition-all
                                duration-500
                                group-hover:brightness-110
                                motion-reduce:transition-none
                              "
                            />
                          </svg>
                        </button>
                      );
                    }
                  )}
                </div>
              ) : (
                /* =================================
                   HOURLY CHART
                   Inherit Selected Date Color
                ================================= */

                <div
                  key={selectedDay?.date}
                  className="
                    relative flex h-full
                    items-end gap-[2px]
                    sm:gap-1
                  "
                >
                  {activeHourly.map(
                    (item) => {
                      const height =
                        Math.max(
                          0,
                          item.revenue
                        ) /
                        maxRevenue *
                        200;

                      const isSelected =
                        activeHour?.hour ===
                        item.hour;

                      const id =
                        `${gradientId}-hour-${item.hour}`;

                      return (
                        <button
                          key={item.hour}
                          type="button"
                          aria-pressed={isSelected}
                          title={`${item.label}: ${formatMoney(item.revenue)} ကျပ်`}
                          aria-label={`${item.label}: ${formatMoney(item.revenue)} MMK`}
                          onClick={() =>
                            setSelectedHour(
                              item.hour
                            )
                          }
                          onMouseEnter={() =>
                            setHoveredHour(
                              item.hour
                            )
                          }
                          onMouseLeave={() =>
                            setHoveredHour(null)
                          }
                          onFocus={() =>
                            setHoveredHour(
                              item.hour
                            )
                          }
                          onBlur={() =>
                            setHoveredHour(null)
                          }
                          className="
                            group relative
                            h-full min-w-0 flex-1
                            rounded-sm
                            hover:bg-neutral-500/5
                            focus-visible:ring-1
                            focus-visible:ring-blue-500
                          "
                        >
                          <svg
                            viewBox="0 0 20 200"
                            preserveAspectRatio="none"
                            className="
                              h-full w-full
                              overflow-visible
                            "
                            aria-hidden="true"
                          >
                            <defs>
                              <linearGradient
                                id={id}
                                x1="0%"
                                y1="100%"
                                x2="0%"
                                y2="0%"
                              >
                                <stop
                                  offset="0%"
                                  stopColor={
                                    activeColor
                                  }
                                  stopOpacity="0.5"
                                />

                                <stop
                                  offset="100%"
                                  stopColor={
                                    activeColor
                                  }
                                />
                              </linearGradient>
                            </defs>

                            <rect
                              x="2"
                              y={200 - height}
                              width="16"
                              height={height}
                              rx="3"
                              fill={`url(#${id})`}
                              opacity={
                                isSelected
                                  ? 1
                                  : 0.7
                              }
                              className="
                                transition-all
                                duration-500
                                group-hover:opacity-100
                                motion-reduce:transition-none
                              "
                            />
                          </svg>
                        </button>
                      );
                    }
                  )}
                </div>
              )}
            </div>

            {/* =================================
                X AXIS
            ================================= */}

            {!isHourlyMode ? (
              <div
                className="
                  mt-2 flex gap-2
                  sm:gap-3
                "
              >
                {data.map(
                  (item, index) => (
                    <button
                      key={item.date}
                      type="button"
                      onClick={() =>
                        openDate(item.date)
                      }
                      className="
                        min-w-0 flex-1
                        rounded-md py-1
                        text-center
                        hover:bg-neutral-500/5
                      "
                    >
                      <p
                        style={{
                          color: getDayColor(
                            item.date,
                            index
                          ),
                        }}
                        className="
                          whitespace-nowrap
                          text-[10px]
                          font-medium
                        "
                      >
                        {item.date === today
                          ? "Today"
                          : item.date.slice(5)}
                      </p>

                      <p
                        className="
                          mt-1 truncate
                          text-[9px]
                          tabular-nums
                          text-neutral-500
                        "
                      >
                        {formatCompact(
                          item.revenue
                        )}
                      </p>
                    </button>
                  )
                )}
              </div>
            ) : (
              <div
                className="
                  mt-2 flex
                  gap-[2px] sm:gap-1
                "
              >
                {activeHourly.map(
                  (item) => (
                    <div
                      key={item.hour}
                      className="
                        min-w-0 flex-1
                        overflow-visible
                        text-center
                      "
                    >
                      {(item.hour % 4 === 0 ||
                        item.hour === 23) && (
                        <span
                          className="
                            flex justify-center
                            whitespace-nowrap
                            text-[8px]
                            text-neutral-500
                            sm:text-[10px]
                          "
                        >
                          {String(
                            item.hour
                          ).padStart(2, "0")}
                        </span>
                      )}
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================
          HOURLY SUMMARY
      ================================= */}

      {isHourlyMode && !missingHourly && (
        <div
          style={{
            backgroundColor:
              `${activeColor}12`,
          }}
          className="
            mt-4 flex flex-wrap
            items-center
            justify-between gap-3
            rounded-lg px-3 py-2
            transition-colors
            duration-500
          "
        >
          <div className="flex items-center gap-2">
            <TrendingUp
              size={18}
              style={{
                color: activeColor,
              }}
            />

            <div>
              <p
                className="
                  text-[10px]
                  text-neutral-500
                "
              >
                ရောင်းအားအကောင်းဆုံးအချိန်
              </p>

              <p
                style={{
                  color: activeColor,
                }}
                className="
                  mt-1 text-xs
                  font-semibold
                "
              >
                {bestHour
                  ? `${hourLabel(
                      bestHour.hour
                    )} – ${hourLabel(
                      bestHour.hour + 1
                    )}`
                  : "အရောင်းစာရင်း မရှိသေးပါ"}
              </p>
            </div>
          </div>

          <div className="text-right">
            <p
              className="
                text-[10px]
                text-neutral-500
              "
            >
              Peak Revenue
            </p>

            <p
              style={{
                color: activeColor,
              }}
              className="
                mt-1 text-xs
                font-semibold tabular-nums
              "
            >
              {formatMoney(
                bestHour?.revenue ?? 0
              )} ကျပ်
            </p>
          </div>
        </div>
      )}

      {/* =================================
          FOOTER
      ================================= */}

      <footer
        className="
          mt-3 flex flex-wrap
          items-center justify-between
          gap-2 border-t
          border-neutral-500/10
          pt-2 text-[10px]
          text-neutral-500
        "
      >
        <span>
          {isHourlyMode
            ? "00:00 – 24:00 · Hourly Sales"
            : "နေ့ရက်တစ်ခုကို နှိပ်ပြီး နာရီအလိုက် ကြည့်ပါ။"}
        </span>

        <span>MMK</span>
      </footer>
    </section>
  );
}