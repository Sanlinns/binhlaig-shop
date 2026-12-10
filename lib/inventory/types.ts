export type StockStatus =
  | "IN_STOCK"
  | "LOW_STOCK"
  | "OUT_OF_STOCK";

export type StockFilter = "ALL" | StockStatus;

export type StockTrackingBasis =
  | "OPENING_BALANCE"
  | "FROM_CREATION";

export interface InventoryProduct {
  id: number;
  name: string;
  sku: string;
  barcode: string;
  category: string;
  unit: string;

  price: number;
  totalStock: number;
  soldQuantity: number;
  remainingStock: number;
  stockCorrection: number;
  openingBalance: number;

  historicalSoldQuantity: number;
  stockTrackingStartedAt: string | null;
  stockTrackingBasis: StockTrackingBasis;

  available: boolean;
  image: string | null;
}

export interface InventoryResponse {
  products: InventoryProduct[];
  updatedAt: string;
}

export const DEFAULT_LOW_STOCK = 5;

export function getStockStatus(
  stock: number,
  threshold = DEFAULT_LOW_STOCK
): StockStatus {
  if (stock <= 0) return "OUT_OF_STOCK";
  if (stock <= threshold) return "LOW_STOCK";

  return "IN_STOCK";
}

export function formatQuantity(value: number) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatMoney(value: number) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
  }).format(value);
}

export interface StockInRequest {
  requestId: string;
  productId: number;
  quantity: number;
  reason: string;
}

export interface StockInResponse {
  success: boolean;
  product: InventoryProduct;
  updatedAt: string;
}