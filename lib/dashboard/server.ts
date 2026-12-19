import { moneyToMinor, moneyFromMinor } from "@/lib/pos/types";
import { getShopDateKey } from "@/lib/currency/timezone";
import "server-only";

import {
  getPOSSession,
  loadPOSProducts,
} from "@/lib/pos/server";

import { loadSales } from "@/lib/sales/server";

import {
  calculateSalesSummary,
} from "@/lib/sales/utils";

import type {
  DashboardOverview,
  WeeklySalesPoint,
  HourlySalesPoint,
} from "./types";

/* ========================================
   HOUR FORMATTER
======================================== */



/* ========================================
   LOAD DASHBOARD OVERVIEW
======================================== */

export async function loadDashboardOverview(): Promise<DashboardOverview> {
  /* ========================================
     AUTHENTICATION
  ======================================== */

  const { token, currency } = await getPOSSession();
  const dateKey = (value: string | Date) => getShopDateKey(value, currency);
  const hourFormatter = new Intl.DateTimeFormat("en-GB", { timeZone: currency.timezone, hour: "2-digit", hourCycle: "h23" });

  /* ========================================
     LOAD SALES & PRODUCTS
  ======================================== */

  const [sales, products] = await Promise.all([
    loadSales(),
    loadPOSProducts(token),
  ]);

  /* ========================================
     SHOP DATE
  ======================================== */

  const now = new Date();

  const date = dateKey(now);

  const monthStart = `${date.slice(0, 7)}-01`;

  /* ========================================
     COMPLETED SALES ONLY
  ======================================== */

  const completed = sales.receipts.filter(
    (receipt) =>
      receipt.status === "COMPLETED"
  );

  /* ========================================
     TODAY SALES
  ======================================== */

  const todayReceipts = completed.filter(
    (receipt) =>
      dateKey(receipt.createdAt) === date
  );

  const todaySummary =
    calculateSalesSummary(todayReceipts);

  /* ========================================
     MONTHLY SALES
  ======================================== */

  const monthlyReceipts = completed.filter(
    (receipt) => {
      const receiptDate = dateKey(
        receipt.createdAt
      );

      return (
        receiptDate >= monthStart &&
        receiptDate <= date
      );
    }
  );

  const monthlyRevenue =
    calculateSalesSummary(
      monthlyReceipts
    ).revenue;

    /* ========================================
   LAST 7 DAYS + HOURLY SALES
======================================== */

function createHourlyPoints(): HourlySalesPoint[] {
  return Array.from(
    { length: 24 },
    (_, hour) => ({
      hour,
      label: `${String(hour).padStart(2, "0")}:00`,
      revenue: 0,
      transactions: 0,
    })
  );
}

const calendarDate = Date.parse(
  `${date}T00:00:00Z`
);

const weekly: WeeklySalesPoint[] = Array.from(
  { length: 7 },
  (_, index) => {
    const day = new Date(
      calendarDate - (6 - index) * 86400000
    );

    return {
      date: day.toISOString().slice(0, 10),
      revenue: 0,

      // Each day has 24 hourly points.
      hourly: createHourlyPoints(),
    };
  }
);

/* ========================================
   WEEKLY MAP
======================================== */

const weeklyMap = new Map(
  weekly.map((point) => [
    point.date,
    point,
  ])
);

/* ========================================
   CALCULATE DAILY & HOURLY REVENUE
======================================== */

for (const receipt of completed) {
  const receiptTime = new Date(
    receipt.createdAt
  );

  if (Number.isNaN(receiptTime.getTime())) {
    continue;
  }

  const receiptDate = dateKey(
    receipt.createdAt
  );

  const dayPoint = weeklyMap.get(
    receiptDate
  );

  const amount = Number(
    receipt.grandTotal
  );

  if (
    !dayPoint ||
    !Number.isFinite(amount)
  ) {
    continue;
  }

  // Get hour in shop timezone.

  const hour = Number(
    hourFormatter.format(receiptTime)
  );

  if (
    !Number.isInteger(hour) ||
    hour < 0 ||
    hour > 23
  ) {
    continue;
  }

  const hourPoint =
    dayPoint.hourly[hour];

  if (!hourPoint) {
    continue;
  }

  // Daily revenue.

  dayPoint.revenue = moneyFromMinor(moneyToMinor(dayPoint.revenue) + moneyToMinor(amount));

  // Hourly revenue.

  hourPoint.revenue = moneyFromMinor(moneyToMinor(hourPoint.revenue) + moneyToMinor(amount));

  hourPoint.transactions += 1;
}

/* ========================================
   TODAY HOURLY SALES
   Backward Compatibility
======================================== */

const hourly =
  weeklyMap.get(date)?.hourly ??
  createHourlyPoints();


  /* ========================================
     TODAY HOURLY SALES
     00:00 - 23:59
  ======================================== */

//   const hourly: HourlySalesPoint[] =
//     Array.from(
//       { length: 24 },
//       (_, hour) => ({
//         hour,

//         label: `${String(hour).padStart(
//           2,
//           "0"
//         )}:00`,

//         revenue: 0,

//         transactions: 0,
//       })
//     );

  /* ========================================
     CALCULATE HOURLY REVENUE
  ======================================== */

  for (const receipt of todayReceipts) {
    const receiptTime = new Date(
      receipt.createdAt
    );

    if (
      Number.isNaN(
        receiptTime.getTime()
      )
    ) {
      continue;
    }

    const hour = Number(
      hourFormatter.format(receiptTime)
    );

    const revenue = Number(
      receipt.grandTotal
    );

    if (
      !Number.isInteger(hour) ||
      hour < 0 ||
      hour > 23 ||
      !Number.isFinite(revenue)
    ) {
      continue;
    }

    const point = hourly[hour];

    if (!point) {
      continue;
    }

    point.revenue += revenue;

    point.transactions += 1;
  }

  /* ========================================
     INVENTORY SUMMARY
  ======================================== */

  const availableProducts = products.filter(
    (product) =>
      product.stock > 0 &&
      product.available
  );

  const unavailableProducts = products.filter(
    (product) =>
      product.stock > 0 &&
      !product.available
  );

  const outOfStockProducts = products.filter(
    (product) =>
      product.stock <= 0
  );

  /* ========================================
     STOCK ALERTS
  ======================================== */

  const stockAlerts = outOfStockProducts
    .slice(0, 10)
    .map((product) => ({
      id: product.id,

      name: product.name,

      stock: product.stock,

      unit: product.unit,
    }));

  /* ========================================
     RECENT SALES
  ======================================== */

  const recentSales = [...todayReceipts]
    .sort(
      (a, b) =>
        Date.parse(b.createdAt) -
        Date.parse(a.createdAt)
    )
    .slice(0, 8)
    .map((receipt) => ({
      id: receipt.id,

      receiptNo: receipt.receiptNo,

      createdAt: receipt.createdAt,

      paymentMethod: receipt.paymentMethod,

      grandTotal: receipt.grandTotal,
    }));

  /* ========================================
     DASHBOARD RESPONSE
  ======================================== */

  return {
    /* Shop Information */

    scope: sales.scope,

    date,

    updatedAt: new Date().toISOString(),

    /* Today's Sales */

    today: {
      revenue: todaySummary.revenue,

      transactions:
        todaySummary.transactions,

      cashRevenue:
        todaySummary.cashRevenue,

      mobileRevenue:
        todaySummary.mobileRevenue,

      otherRevenue:
        todaySummary.otherRevenue,
    },

    /* Monthly Revenue */

    monthlyRevenue,

    /* Last 7 Days Sales */

    weekly,

    /* Today's 24 Hours Sales */

    hourly,

    /* Inventory Summary */

    inventory: {
      total: products.length,

      available:
        availableProducts.length,

      unavailable:
        unavailableProducts.length,

      outOfStock:
        outOfStockProducts.length,
    },

    /* Stock Alerts */

    stockAlerts,

    /* Recent Sales */

    recentSales,
  };
}