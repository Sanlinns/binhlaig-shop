"use client";
import { useMoneyFormatter } from "@/components/currency/CurrencyProvider";


import {
  Wallet,
  ReceiptText,
  Banknote,
  Smartphone,
} from "lucide-react";

import type { SalesSummary } from "@/lib/sales/types";


interface Props {
  summary: SalesSummary;
}

export default function SalesSummaryCards({
  summary,
}: Props) {
  const { formatMoney } = useMoneyFormatter();

  const cards = [
    {
      title: "စုစုပေါင်းရောင်းရငွေ",
      value: formatMoney(summary.revenue),
      icon: Wallet,
      color: "text-emerald-600 dark:text-emerald-400",
      bg: "bg-emerald-500/10",
      currency: true,
    },
    {
      title: "အရောင်းဘောင်ချာ",
      value: summary.transactions.toLocaleString("en-US"),
      icon: ReceiptText,
      color: "text-blue-600 dark:text-blue-400",
      bg: "bg-blue-500/10",
      currency: false,
    },
    {
      title: "ငွေသား",
      value: formatMoney(summary.cashRevenue),
      icon: Banknote,
      color: "text-amber-600 dark:text-amber-400",
      bg: "bg-amber-500/10",
      currency: true,
    },
    {
      title: "Mobile Payment",
      value: formatMoney(summary.mobileRevenue),
      icon: Smartphone,
      color: "text-violet-600 dark:text-violet-400",
      bg: "bg-violet-500/10",
      currency: true,
    },
  ];

  return (
    <div className="space-y-1">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;

          return (
            <div
              key={card.title}
              className="
                flex min-w-0 items-center gap-2.5
                rounded-xl bg-white/70 px-3 py-2
                backdrop-blur-lg
                dark:bg-neutral-900/60
              "
            >
              <div
                className={`
                  flex size-8 shrink-0
                  items-center justify-center
                  rounded-lg
                  ${card.bg}
                  ${card.color}
                `}
              >
                <Icon size={16} strokeWidth={1.8} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-[10px] text-neutral-500 dark:text-neutral-400">
                  {card.title}
                </p>

                <p
                  className={`
                    text-sm font-semibold
                    tabular-nums sm:text-base
                    ${card.color}
                  `}
                >
                  {card.value}

                  {card.currency && (
                    <span className="ml-1 text-[9px] font-normal">

                    </span>
                  )}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {summary.otherRevenue !== 0 && (
        <p className="text-[10px] text-neutral-500">
          အခြားငွေပေးချေမှု:
          {" "}
          {formatMoney(summary.otherRevenue)}
        </p>
      )}
    </div>
  );
}