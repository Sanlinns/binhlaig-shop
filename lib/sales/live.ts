import { moneyToMinor, moneyFromMinor } from "@/lib/pos/types";
import { getShopDateKey } from "@/lib/currency/timezone";
import type { SalesReceipt } from "./types";

import {
  calculateSalesSummary,
} from "./utils";

export interface HourlyRevenue {
  hour: number;
  label: string;
  revenue: number;
  transactions: number;
}

export interface TopSellingProduct {
  id: string;
  name: string;
  revenue: number;
}

export function getReceiptHour(value: string, timezone: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return -1;
  }

  const hour = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    hourCycle: "h23",
  }).format(date);

  return Number(hour);
}

export function calculateLiveSales(
  receipts: SalesReceipt[],
  now: Date = new Date(),
  timezone: string
) {
  const dateKey = (value: string | Date) => getShopDateKey(value, { timezone });
  const today = dateKey(now);

  const yesterday = dateKey(
    new Date(now.getTime() - 86400000)
  );

  const completed = receipts.filter(
    (receipt) => receipt.status === "COMPLETED"
  );

  const todayReceipts = completed.filter(
    (receipt) => dateKey(receipt.createdAt) === today
  );

  const yesterdayReceipts = completed.filter(
    (receipt) =>
      dateKey(receipt.createdAt) === yesterday
  );

  const summary = calculateSalesSummary(todayReceipts);

  // Compare with yesterday at the same local time.
  const yesterdayCutoff = now.getTime() - 86400000;

  const comparableYesterday = yesterdayReceipts.filter(
    (receipt) =>
      new Date(receipt.createdAt).getTime() <= yesterdayCutoff
  );

  const yesterdaySummary =
    calculateSalesSummary(comparableYesterday);

  const growth =
    yesterdaySummary.revenue > 0
      ? (
          (summary.revenue - yesterdaySummary.revenue) /
          yesterdaySummary.revenue
        ) * 100
      : null;

  const averageReceipt =
    summary.transactions > 0
      ? summary.revenue / summary.transactions
      : 0;

  /* Hourly revenue */

  const hourly: HourlyRevenue[] = Array.from(
    { length: 24 },
    (_, hour) => ({
      hour,
      label: `${String(hour).padStart(2, "0")}:00`,
      revenue: 0,
      transactions: 0,
    })
  );

  /* Top selling products */

  const productMap = new Map<
    string,
    TopSellingProduct
  >();

  for (const receipt of todayReceipts) {
    const hour = getReceiptHour(receipt.createdAt, timezone);

    if (hour >= 0 && hour < 24) {
      hourly[hour].revenue = moneyFromMinor(moneyToMinor(hourly[hour].revenue) + moneyToMinor(Number(receipt.grandTotal) || 0));

      hourly[hour].transactions += 1;
    }

    for (const item of receipt.items ?? []) {
      const id = String(
        item.productId || item.productName
      );

      const revenue = Number(item.lineTotal) || 0;

      const existing = productMap.get(id);

      if (existing) {
        existing.revenue = moneyFromMinor(moneyToMinor(existing.revenue) + moneyToMinor(revenue));
      } else {
        productMap.set(id, {
          id,
          name: item.productName,
          revenue,
        });
      }
    }
  }

  const topProducts = Array.from(productMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  const latestReceipts = [...todayReceipts]
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime()
    )
    .slice(0, 15);

  return {
    today,
    summary,
    yesterdaySummary,
    growth,
    averageReceipt,
    hourly,
    topProducts,
    latestReceipts,
  };
}