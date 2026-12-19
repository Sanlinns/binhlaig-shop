"use client";
import { useMoneyFormatter } from "@/components/currency/CurrencyProvider";


import { useId } from "react";
import { Wallet } from "lucide-react";

import type { SalesSummary } from "@/lib/sales/types";


interface Props {
  summary: SalesSummary;
}

export default function LivePaymentChart({
  summary,
}: Props) {
  const { formatMoney } = useMoneyFormatter();

  const gradientId = useId();

  const total =
    summary.cashRevenue +
    summary.mobileRevenue +
    summary.otherRevenue;

  const segments = [
    {
      name: "Cash",
      value: summary.cashRevenue,
      color: "#10b981",
    },
    {
      name: "Mobile Pay",
      value: summary.mobileRevenue,
      color: "#8b5cf6",
    },
    {
      name: "Other",
      value: summary.otherRevenue,
      color: "#f59e0b",
    },
  ];

  const radius = 48;
  const circumference = 2 * Math.PI * radius;

  return (
    <section className="rounded-xl bg-white/75 p-3 backdrop-blur-xl dark:bg-neutral-900/65">
      <header className="flex items-center gap-2">
        <Wallet
          size={15}
          className="text-violet-500"
        />

        <h2 className="text-xs font-semibold">
          ငွေပေးချေမှု
        </h2>
      </header>

      <div className="relative mx-auto my-3 aspect-square w-full max-w-[180px]">
        <svg
          viewBox="0 0 120 120"
          className="h-full w-full"
          role="img"
          aria-label="Payment distribution"
        >
          <defs>
            <linearGradient id={gradientId}>
              <stop offset="0%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#34d399" />
            </linearGradient>
          </defs>

          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.08"
            strokeWidth="11"
          />

          {segments.map((segment, index) => {
            const length =
              total > 0
                ? (segment.value / total) *
                  circumference
                : 0;

            const previous = segments
              .slice(0, index)
              .reduce(
                (sum, item) => sum + item.value,
                0
              );

            const offset =
              total > 0
                ? -(previous / total) * circumference
                : 0;

            return (
              <circle
                key={segment.name}
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke={
                  index === 0
                    ? `url(#${gradientId})`
                    : segment.color
                }
                strokeWidth="11"
                strokeDasharray={`${length} ${circumference}`}
                strokeDashoffset={offset}
                transform="rotate(-90 60 60)"
                style={{
                  transition:
                    "stroke-dasharray 700ms, stroke-dashoffset 700ms",
                }}
              />
            );
          })}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[10px] text-neutral-500">
            Total
          </span>

          <span className="text-sm font-bold tabular-nums">
            {formatMoney(total)}
          </span>

          <span className="text-[9px] text-neutral-500">

          </span>
        </div>
      </div>

      <div className="space-y-2">
        {segments.map((segment) => (
          <div
            key={segment.name}
            className="flex items-center justify-between gap-2 text-xs"
          >
            <div className="flex items-center gap-1.5">
              <span
                style={{
                  backgroundColor: segment.color,
                }}
                className="size-2 rounded-full"
              />

              <span className="text-neutral-500">
                {segment.name}
              </span>
            </div>

            <span className="font-medium tabular-nums">
              {formatMoney(segment.value)}
            </span>

            <span className="w-9 text-right text-[10px] text-neutral-500">
              {total > 0
                ? ((segment.value / total) * 100).toFixed(1)
                : "0"}
              %
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}