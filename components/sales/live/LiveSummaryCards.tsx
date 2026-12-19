"use client";
import { useMoneyFormatter } from "@/components/currency/CurrencyProvider";


import {
  Wallet,
  ReceiptText,
  Banknote,
  Smartphone,
  TrendingUp,
  TrendingDown,
  ChartNoAxesCombined,
} from "lucide-react";

import type { SalesSummary } from "@/lib/sales/types";


interface Props {
  summary: SalesSummary;
  growth: number | null;
  averageReceipt: number;
}

export default function LiveSummaryCards({
  summary,
  growth,
  averageReceipt,
}: Props) {
  const { formatMoney } = useMoneyFormatter();

  const cards = [
    {
      title: "ယနေ့ရောင်းရငွေ",
      value: formatMoney(summary.revenue),
      unit: "",
      icon: Wallet,
      color: "text-emerald-600 dark:text-emerald-400",
      bg: "bg-emerald-500/10",
    },
    {
      title: "အရောင်းဘောင်ချာ",
      value: summary.transactions.toLocaleString("en-US"),
      unit: "",
      icon: ReceiptText,
      color: "text-blue-600 dark:text-blue-400",
      bg: "bg-blue-500/10",
    },
    {
      title: "ငွေသားဝင်ငွေ",
      value: formatMoney(summary.cashRevenue),
      unit: "",
      icon: Banknote,
      color: "text-amber-600 dark:text-amber-400",
      bg: "bg-amber-500/10",
    },
    {
      title: "Mobile Payment",
      value: formatMoney(summary.mobileRevenue),
      unit: "",
      icon: Smartphone,
      color: "text-violet-600 dark:text-violet-400",
      bg: "bg-violet-500/10",
    },
    {
      title: "ပျမ်းမျှ ဘောင်ချာတန်ဖိုး",
      value: formatMoney(averageReceipt),
      unit: "",
      icon: ChartNoAxesCombined,
      color: "text-cyan-600 dark:text-cyan-400",
      bg: "bg-cyan-500/10",
    },
    {
      title: "မနေ့ကနှင့် ယခုအချိန် ရောင်းအား",
      value:
        growth === null
          ? "—"
          : `${growth > 0 ? "+" : ""}${growth.toFixed(1)}%`,
      unit: "",
      icon: (growth ?? 0) >= 0
        ? TrendingUp
        : TrendingDown,
      color:
        (growth ?? 0) >= 0
          ? "text-emerald-600 dark:text-emerald-400"
          : "text-red-600 dark:text-red-400",
      bg:
        (growth ?? 0) >= 0
          ? "bg-emerald-500/10"
          : "bg-red-500/10",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
      {cards.map((card) => {
        const Icon = card.icon;

        return (
          <article
            key={card.title}
            className="
              relative isolate overflow-hidden
              rounded-xl bg-white/75
              p-3 backdrop-blur-xl
              dark:bg-neutral-900/65
            "
          >
            <div
              className={`
                pointer-events-none absolute
                -right-5 -top-5 -z-10
                size-20 rounded-full blur-2xl
                ${card.bg}
              `}
            />

            <div className="mb-2 flex items-center gap-2">
              <Icon
                size={15}
                className={card.color}
              />

              <p className="text-[10px] text-neutral-500 dark:text-neutral-400">
                {card.title}
              </p>
            </div>

            <p
              className={`
                break-words text-base font-semibold
                tabular-nums sm:text-lg
                ${card.color}
              `}
            >
              {card.value}

              {card.unit && (
                <span className="ml-1 text-[9px] font-normal">
                  {card.unit}
                </span>
              )}
            </p>
          </article>
        );
      })}

      {summary.otherRevenue !== 0 && (
        <p className="col-span-full text-xs text-neutral-500">
          အခြားငွေပေးချေမှု:{" "}
          {formatMoney(summary.otherRevenue)}
        </p>
      )}
    </div>
  );
}