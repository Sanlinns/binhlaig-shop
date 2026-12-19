export type PaymentMethod = "CASH" | "MOBILE_PAY";

export type SalesPeriod =
  | "TODAY"
  | "WEEK"
  | "MONTH"
  | "ALL"
  | "CUSTOM";

export type PaymentFilter = "ALL" | PaymentMethod;

export interface ReceiptItem {
  id: number;
  productId: string;
  barcode: string | null;
  sku: string | null;
  productName: string;

  qty: number;
  price: number;

  originalUnitPrice: number | null;
  effectiveUnitPrice: number | null;

  priceOverridden: boolean | null;
  customLineTotal: number | null;
  normalLineTotal: number | null;
  priceDifference: number | null;

  saleUnit: string | null;
  saleQuantity: number | null;

  discountPercent: number;
  taxable: boolean;
  lineTotal: number;
}

export interface SalesReceipt extends Partial<Pick<import("@/lib/currency/config").ShopCurrency, "region" | "currencyCode" | "currencySymbol" | "currencyDecimalDigits" | "currencyPosition" | "timezone">> {
  id: number;
  receiptNo: string;

  staffId: string | null;
  staffName: string | null;
  staffRole: string | null;

  paymentMethod: string;

  subtotal: number;
  taxAmount: number;
  discountPercent: number;
  grandTotal: number;

  cashGiven: number;
  changeAmount: number;

  shopId: number;
  shopCode: string;
  shopName: string;
  shopAddress: string;

  createdByUserId: number | null;
  createdByStaffId: number | null;
  createdByUsername: string | null;
  createdByName: string | null;
  createdByRole: string | null;

  status: string;
  createdAt: string;

  items: ReceiptItem[];
}

export interface SalesSummary {
  revenue: number;
  transactions: number;
  cashRevenue: number;
  mobileRevenue: number;
  otherRevenue: number;
}

export interface SalesFilter {
  query: string;
  period: SalesPeriod;
  payment: PaymentFilter;
  from: string;
  to: string;
}

export interface SalesResponse {
  receipts: SalesReceipt[];
  scope: "SHOP" | "MY";
}