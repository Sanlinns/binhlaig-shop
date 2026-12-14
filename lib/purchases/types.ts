export type PurchaseStatus =
  | "DRAFT"
  | "CONFIRMED"
  | "CANCELLED"
  | "PARTIALLY_RETURNED"
  | "RETURNED";

export type PaymentStatus =
  | "UNPAID"
  | "PARTIAL"
  | "PAID";

export type PaymentMethod =
  | "CASH"
  | "MOBILE_PAY"
  | "BANK_TRANSFER";

/* ========================================
   PRODUCT
======================================== */

export interface Product {
  id: number;
  name: string;
  sku: string;
  barcode: string;
  unit: string;
  stock: number;
  image?: string | null;
}

/* ========================================
   SUPPLIER
======================================== */

export interface Supplier {
  id: number;
  name: string;
  supplierCode?: string;
  phone?: string | null;
  status?: string;
}

/* ========================================
   PURCHASE ITEM
======================================== */

export interface PurchaseItem {
  id?: number;

  productId: number;

  productNameSnapshot?: string;

  purchaseUnit: string;

  quantity?: number;

  purchaseQuantity?: number;

  stockQuantity?: number;

  unitCost: number;

  lineSubtotal?: number;
}

/* ========================================
   PURCHASE
======================================== */

export interface Purchase {
  id: number;

  purchaseNo: string;

  purchaseDate: string;

  supplierId?: number | null;

  supplierNameSnapshot?: string | null;

  currency: string;

  status: PurchaseStatus;

  paymentStatus: PaymentStatus;

  subtotal: number;

  transportCost: number;

  discountAmount: number;

  otherCost: number;

  grandTotal: number;

  paidAmount: number;

  outstandingAmount: number;

  items?: PurchaseItem[];
}

/* ========================================
   PAGINATION
======================================== */

export interface PageResult<T> {
  content: T[];

  totalPages: number;

  totalElements: number;
}

/* ========================================
   PURCHASE DASHBOARD SUMMARY
======================================== */

export interface PurchaseSummary {
  todayPurchaseTotal: number;

  monthPurchaseTotal: number;

  paidAmount: number;

  outstandingAmount: number;

  lastSevenDays?: {
    date: string;
    total: number;
  }[];
}

/* ========================================
   CREATE PURCHASE REQUEST
======================================== */

export interface DraftRequest {
  requestId: string;

  supplierId: number | null;

  purchaseDate: string;

  invoiceNo: string;

  note: string;

  discountAmount: number;

  transportCost: number;

  otherCost: number;

  items: {
    productId: number;

    quantity: number;

    purchaseUnit: string;

    unitCost: number;
  }[];

  expectedGrandTotal: number;
}