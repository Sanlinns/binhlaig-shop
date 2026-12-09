/* ========================================
   WEEKLY SALES
   Last 7 Days
======================================== */

export interface WeeklySalesPoint {
  date: string;
  revenue: number;
  hourly: HourlySalesPoint[];
}

/* ========================================
   HOURLY SALES
   Today: 00:00 - 23:59
======================================== */

export interface HourlySalesPoint {
  hour: number;
  label: string;
  revenue: number;
  transactions: number;
}

/* ========================================
   SALES SUMMARY
======================================== */

export interface DashboardSalesSummary {
  revenue: number;
  transactions: number;
  cashRevenue: number;
  mobileRevenue: number;
  otherRevenue: number;
}

/* ========================================
   INVENTORY SUMMARY
======================================== */

export interface DashboardInventory {
  total: number;
  available: number;
  unavailable: number;
  outOfStock: number;
}

/* ========================================
   STOCK ALERTS
======================================== */

export interface DashboardStockAlert {
  id: number | string;
  name: string;
  stock: number;
  unit: string;
}

/* ========================================
   RECENT SALES
======================================== */

export interface DashboardRecentSale {
  id: number;
  receiptNo: string;
  createdAt: string;
  paymentMethod: string;
  grandTotal: number;
}

/* ========================================
   DASHBOARD OVERVIEW
======================================== */

export interface DashboardOverview {
  // Session & Shop Information

  scope: "SHOP" | "MY";

  date: string;

  updatedAt: string;

  // Today's Sales

  today: DashboardSalesSummary;

  // Monthly Revenue

  monthlyRevenue: number;

  // Last 7 Days Sales

  weekly: WeeklySalesPoint[];

  // Today's 24 Hours Sales

  hourly: HourlySalesPoint[];

  // Inventory Status

  inventory: DashboardInventory;

  // Out of Stock Products

  stockAlerts: DashboardStockAlert[];

  // Recent Sales

  recentSales: DashboardRecentSale[];
}