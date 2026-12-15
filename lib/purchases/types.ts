
/* ========================================
   PURCHASE STATUS
======================================== */

export type PurchaseStatus =
  | "DRAFT"
  | "CONFIRMED"
  | "CANCELLED"
  | "PARTIALLY_RETURNED"
  | "RETURNED";

/* ========================================
   PAYMENT STATUS
======================================== */

export type PaymentStatus =
  | "UNPAID"
  | "PARTIAL"
  | "PAID";

/* ========================================
   PAYMENT METHOD
======================================== */

export type PaymentMethod =
  | "CASH"
  | "MOBILE_PAY"
  | "BANK_TRANSFER";

/* ========================================
   FRONTEND PURCHASE PRICE MODE
======================================== */

export type PurchasePriceMode =
  | "unit"
  | "total";

/* ========================================
   SPRING BOOT CALCULATION MODE

   Matches PurchaseDtos.CalculationMode
======================================== */

export type PurchaseCalculationMode =
  | "UNIT_COST"
  | "TOTAL_PRICE";

/* ========================================
   PRODUCT CATEGORY
======================================== */

export type ProductCategory =
  | "FOOD"
  | "VEGETABLE"
  | "FRESH_FRUIT"
  | "MEAT"
  | "FISH"
  | "DRINK"
  | "SNACK"
  | "HOUSEHOLD"
  | "BARCODE_PRODUCT"
  | "OTHER";

/* ========================================
   PRODUCT MASTER
======================================== */

export type ProductMasterType =
  | "FOOD"
  | "DRINK"
  | "SNACK"
  | "OTHER";

export interface ProductMaster {
  id: number;
  productName: string;
  unit: string;
  categoryId: number;
  categoryCode: string;
  categoryName: string;
  productType: ProductMasterType;
  imagePath?: string | null;
  active: boolean;
}

export type ProductMasterPage = PageResult<ProductMaster>;

export interface ProductMasterQuery {
  page?: number;
  size?: number;
  search?: string;
  categoryId?: number;
  active?: boolean;
}

/* ========================================
   PRODUCT QUANTITY POLICY
======================================== */

export interface ProductQuantityPolicy {
  fractionalPyiEnabled?: boolean;
  cupsPerPyi?: number;
}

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

  category?: string | null;

  unitCost?: number | null;

  price?: number | null;

  available?: boolean;

  productMasterId?: number | null;

  quantityPolicy?: ProductQuantityPolicy;
}

/* ========================================
   SUPPLIER STATUS
======================================== */

export type SupplierStatus =
  | "ACTIVE"
  | "INACTIVE";

/* ========================================
   SUPPLIER
======================================== */

export interface Supplier {
  id: number;

  name: string;

  supplierCode?: string;

  phone?: string | null;

  address?: string | null;

  contactName?: string | null;

  email?: string | null;

  note?: string | null;

  status?: string;

  shopId?: number;

  createdAt?: string;

  updatedAt?: string;
}

/* ========================================
   CREATE SUPPLIER REQUEST

   Backend defaults status to ACTIVE.
======================================== */

export interface CreateSupplierRequest {
  supplierCode: string;

  name: string;

  phone?: string | null;

  address?: string | null;

  contactName?: string | null;

  email?: string | null;

  note?: string | null;

  status?: SupplierStatus;
}

/* ========================================
   PURCHASE ITEM
======================================== */

export interface PurchaseItem {
  id?: number;

  productId: number;

  productNameSnapshot?: string;

  purchaseUnit: string;

  stockUnit?: string;

  quantity?: number;

  purchaseQuantity?: number;

  stockQuantity?: number;

  conversionFactor?: number;

  /* BACKEND CALCULATION MODE */

  calculationMode?: PurchaseCalculationMode;

  /* ORIGINAL UNIT COST */

  unitCost: number;

  /* TOTAL PRICE */

  totalPrice?: number;

  lineSubtotal?: number;

  lineTotal?: number;

  /* LEGACY FRONTEND COMPATIBILITY */

  priceMode?: "UNIT" | "TOTAL";

  /* LANDED COST */

  landedCost?: number;

  landedUnitCost?: number;
}

/* ========================================
   PURCHASE PAYMENT
======================================== */

export interface PurchasePayment {
  id: number;

  purchaseId?: number;

  paymentMethod: PaymentMethod;

  amount: number;

  paymentDate?: string;

  paymentReference?: string | null;

  note?: string | null;

  createdAt?: string;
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

  invoiceNo?: string | null;

  note?: string | null;

  createdAt?: string;

  updatedAt?: string;

  /* BACKEND OPTIMISTIC LOCKING */

  version?: number;

  /* PURCHASE ITEMS */

  items?: PurchaseItem[];

  /* PAYMENT HISTORY */

  payments?: PurchasePayment[];
}

/* ========================================
   PURCHASE LIST ROW

   Normalized API response.

   Missing values remain null instead
   of replacing them with zero.
======================================== */

export interface PurchaseListRow {
  id: number;

  purchaseNo: string | null;

  purchaseDate: string | null;

  supplierId?: number | null;

  supplierNameSnapshot?: string | null;

  currency: string | null;

  status: PurchaseStatus | null;

  paymentStatus: PaymentStatus | null;

  subtotal: number | null;

  transportCost: number | null;

  discountAmount: number | null;

  otherCost: number | null;

  grandTotal: number | null;

  paidAmount: number | null;

  outstandingAmount: number | null;

  version?: number | null;

  items?: PurchaseItem[];
}

/* ========================================
   PAGINATION
======================================== */

export interface PageResult<T> {
  content: T[];

  totalPages: number;

  totalElements: number;

  number?: number;

  size?: number;

  numberOfElements?: number;

  first?: boolean;

  last?: boolean;

  empty?: boolean;
}

/* ========================================
   WEEKLY PURCHASE POINT
======================================== */

export interface WeeklyPurchasePoint {
  date: string;

  total: number;
}

/* ========================================
   PURCHASE DASHBOARD SUMMARY
======================================== */

export interface PurchaseSummary {
  todayPurchaseTotal: number | null;

  monthPurchaseTotal: number | null;

  paidAmount: number | null;

  outstandingAmount: number | null;

  lastSevenDays: WeeklyPurchasePoint[];

  warning?: string | null;

  missingFields?: string[];
}

/* ========================================
   PURCHASE ITEM BASE REQUEST
======================================== */

export interface DraftItemBase {
  productId: number;

  quantity: number;

  purchaseUnit: string;
}

/* ========================================
   UNIT COST MODE

   Example:

   10 viss × 16500 MMK
   = 165000 MMK
======================================== */

export interface DraftUnitCostItemRequest
  extends DraftItemBase {

  calculationMode: "UNIT_COST";

  unitCost: number;

  totalPrice?: never;
}

/* ========================================
   TOTAL PRICE MODE

   Example:

   3 viss = 10000 MMK

   Backend calculates unitCost with
   higher decimal precision.
======================================== */

export interface DraftTotalPriceItemRequest
  extends DraftItemBase {

  calculationMode: "TOTAL_PRICE";

  totalPrice: number;

  unitCost?: never;
}

/* ========================================
   CREATE PURCHASE ITEM REQUEST

   Only one pricing mode is allowed.
======================================== */

export type DraftItemRequest =
  | DraftUnitCostItemRequest
  | DraftTotalPriceItemRequest;

/* ========================================
   CREATE PURCHASE REQUEST

   Matches Spring Boot PurchaseDtos.Save
======================================== */

export interface DraftRequest {
  requestId: string;

  supplierId: number | null;

  supplierNameSnapshot?: string | null;

  purchaseDate: string;

  invoiceNo: string;

  note: string;

  discountAmount: number;

  transportCost: number;

  otherCost: number;

  items: DraftItemRequest[];

  expectedGrandTotal: number;

  /* Required when updating an existing draft */

  version?: number;
}

/* ========================================
   UPDATE PURCHASE DRAFT REQUEST
======================================== */

export interface UpdateDraftRequest
  extends DraftRequest {

  version: number;
}

/* ========================================
   INITIAL PAYMENT

   Optional payment during confirmation.
======================================== */

export interface InitialPaymentRequest {
  paymentMethod: PaymentMethod;

  amount: number;

  paymentReference?: string | null;

  note?: string | null;
}

/* ========================================
   CONFIRM PURCHASE REQUEST

   Matches PurchaseDtos.Confirm
======================================== */

export interface ConfirmPurchaseRequest {
  requestId: string;

  expectedGrandTotal: number;

  version: number;

  initialPayment?: InitialPaymentRequest | null;
}

/* ========================================
   PURCHASE PAYMENT REQUEST

   Matches PurchaseDtos.Payment
======================================== */

export interface PurchasePaymentRequest {
  requestId: string;

  paymentMethod: PaymentMethod;

  amount: number;

  paymentDate?: string;

  paymentReference?: string | null;

  note?: string | null;
}

/* ========================================
   CANCEL PURCHASE REQUEST

   Matches PurchaseDtos.Cancel
======================================== */

export interface CancelPurchaseRequest {
  requestId: string;

  version: number;

  reason: string;
}

/* ========================================
   PURCHASE RETURN ITEM
======================================== */

export interface PurchaseReturnItemRequest {
  purchaseItemId: number;

  stockQuantity: number;
}

/* ========================================
   PURCHASE RETURN REQUEST

   Matches PurchaseDtos.ReturnGoods
======================================== */

export interface PurchaseReturnRequest {
  requestId: string;

  version: number;

  reason: string;

  returnDate?: string;

  supplierCreditAmount: number;

  items: PurchaseReturnItemRequest[];
}

/* ========================================
   PURCHASE REVERSAL REQUEST

   Matches PurchaseDtos.Reverse
======================================== */

export interface PurchaseReverseRequest {
  requestId: string;

  version: number;

  reason: string;

  returnDate?: string;

  expectedCreditAmount: number;
}

/* ========================================
   SUPPLIER REFUND REQUEST

   Matches PurchaseDtos.Refund
======================================== */

export interface PurchaseRefundRequest {
  requestId: string;

  paymentMethod: PaymentMethod;

  amount: number;

  refundDate?: string;

  paymentReference?: string | null;

  reason: string;
}

/* ========================================
   OPENING INVENTORY COST

   Matches PurchaseDtos.OpeningCost
======================================== */

export interface OpeningCostRequest {
  requestId: string;

  expectedStock: number;

  averageCost: number;

  reason: string;
}

/* ========================================
   PURCHASE UNIT CONVERSION

   Matches PurchaseDtos.Conversion
======================================== */

export interface PurchaseConversionRequest {
  requestId: string;

  purchaseUnit: string;

  factor: number;
}

/* ========================================
   VALIDATION FIELD ERROR
======================================== */

export interface PurchaseFieldError {
  field: string;

  message: string;
}

/* ========================================
   PURCHASE API ERROR RESPONSE
======================================== */

export interface PurchaseApiErrorResponse {
  ok?: false;

  message: string;

  code?: string;

  uncertain?: boolean;

  status?: number;

  error?: string;

  detail?: string;

  timestamp?: string;

  path?: string;

  requestId?: string;

  fieldErrors?: PurchaseFieldError[];
}