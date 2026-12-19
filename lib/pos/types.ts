
import {
  calculateStockPrice,
  formatQuantity,
  formatSaleQuantity,
  isVissUnit,
  toKyattha,
  toRiceCups,
  toQuantityMinor,
  fromQuantityMinor,
  getMinimumStockQuantity,
  validateSaleSelection,
  type QuantityPolicy,
  type SaleUnit,
} from "./sale-weight";

/* ========================================
   RE-EXPORT SHARED TYPES
======================================== */

export type {
  SaleUnit,
  QuantityPolicy,
};

export { formatQuantity };

/* ========================================
   POS PRODUCT
======================================== */

export type POSProduct = {
  id: number;

  name: string;

  sku: string;

  barcode: string;

  category: string;

  unit: string;

  price: number;

  stock: number;

  available: boolean;

  image: string | null;

  // Optional Product Master relationship.
  productMasterId?: number | null;

  // Must be populated from verified backend
  // capabilities, not arbitrary browser input.
  quantityPolicy?: QuantityPolicy;
};

/* ========================================
   CART ITEM
======================================== */

export type CartItem = {
  product: POSProduct;

  // Actual base stock quantity.
  // Example:
  // 25 kyattha = 0.25 viss
  // 1 configured cup = 0.125 pyi
  qty: number;

  // Selected selling unit.
  saleUnit?: SaleUnit;

  // Quantity displayed to the customer.
  saleQuantity?: number;

  // Existing custom selling total.
  customLineTotal?: number;
};

/* ========================================
   PAYMENT METHOD
======================================== */

export type PaymentMethod =
  | "CASH"
  | "MOBILE_PAY";

/* ========================================
   CHECKOUT ITEM
======================================== */

export type CheckoutItem = {
  productId: number;

  // Actual inventory deduction.
  qty: number;

  saleUnit?: SaleUnit;

  saleQuantity?: number;

  customLineTotal?: number;
};

/* ========================================
   CHECKOUT REQUEST
======================================== */

export type CheckoutRequest = {
  requestId: string;

  paymentMethod: PaymentMethod;

  cashGiven: number;

  expectedTotal: number;

  items: CheckoutItem[];
};

/* ========================================
   CHECKOUT RECEIPT
======================================== */

export type CheckoutReceipt = Partial<Pick<import("@/lib/currency/config").ShopCurrency, "region" | "currencyCode" | "currencySymbol" | "currencyDecimalDigits" | "currencyPosition" | "timezone">> & {
  id: number;

  receiptNo: string;

  status: string;

  grandTotal: number;

  createdAt: string;
};

/* ========================================
   MONEY CONVERSION

   Existing money scale remains 100.
======================================== */

export function moneyToMinor(
  value: number
): number {
  return Math.round(value * 100);
}

export function moneyFromMinor(
  value: number
): number {
  return value / 100;
}

/* ========================================
   PRODUCT QUANTITY POLICY
======================================== */

export function getQuantityPolicy(
  product: POSProduct
): QuantityPolicy {
  return {
    fractionalPyiEnabled:
      product.quantityPolicy
        ?.fractionalPyiEnabled === true,

    cupsPerPyi:
      product.quantityPolicy
        ?.cupsPerPyi,
  };
}

/* ========================================
   MINIMUM PRODUCT QUANTITY
======================================== */

export function getProductMinimumQuantity(
  product: POSProduct
): number {
  return getMinimumStockQuantity(
    product.unit,
    getQuantityPolicy(product)
  );
}

/* ========================================
   CART SALE UNIT
======================================== */

export function getCartSaleUnit(
  item: CartItem
): SaleUnit {
  if (item.saleUnit !== undefined) {
    return item.saleUnit;
  }

  // Preserve legacy fractional viss items.
  if (
    isVissUnit(item.product.unit) &&
    !Number.isInteger(item.qty)
  ) {
    return "kyattha";
  }

  return "stock";
}

/* ========================================
   CART DISPLAY QUANTITY
======================================== */

export function getCartSaleQuantity(
  item: CartItem
): number {
  if (item.saleQuantity !== undefined) {
    return item.saleQuantity;
  }

  const saleUnit =
    getCartSaleUnit(item);

  if (saleUnit === "kyattha") {
    return toKyattha(item.qty);
  }

  if (saleUnit === "cup") {
    return toRiceCups(
      item.qty,
      getQuantityPolicy(item.product)
        .cupsPerPyi
    );
  }

  return item.qty;
}

/* ========================================
   ORIGINAL SELLING AMOUNT

   Uses quantity scale 1000
   and money scale 100.
======================================== */

export function getOriginalLineTotal(
  item: CartItem
): number {
  return calculateStockPrice(
    item.product.price,
    item.qty
  );
}

/* ========================================
   ACTUAL SELLING AMOUNT

   Preserve existing custom total behavior.
======================================== */

export function getLineTotal(
  item: CartItem
): number {
  if (
    item.customLineTotal !== undefined
  ) {
    return moneyFromMinor(
      moneyToMinor(
        item.customLineTotal
      )
    );
  }

  return getOriginalLineTotal(item);
}

/* ========================================
   PRICE DIFFERENCE
======================================== */

export function getPriceDifference(
  item: CartItem
): number {
  return moneyFromMinor(
    moneyToMinor(
      getLineTotal(item)
    ) -
      moneyToMinor(
        getOriginalLineTotal(item)
      )
  );
}

/* ========================================
   EFFECTIVE UNIT PRICE

   Price per original stock unit.
======================================== */

export function getEffectiveUnitPrice(
  item: CartItem
): number {
  if (
    !Number.isFinite(item.qty) ||
    item.qty <= 0
  ) {
    return 0;
  }

  return (
    getLineTotal(item) /
    item.qty
  );
}

/* ========================================
   EFFECTIVE SELECTED SALE UNIT PRICE

   Example:
   Price per pyi: 6000
   Price per cup: 750
======================================== */

export function getEffectiveSaleUnitPrice(
  item: CartItem
): number {
  const quantity =
    getCartSaleQuantity(item);

  if (
    !Number.isFinite(quantity) ||
    quantity <= 0
  ) {
    return 0;
  }

  return (
    getLineTotal(item) /
    quantity
  );
}

/* ========================================
   CHECK PRICE OVERRIDE
======================================== */

export function hasPriceOverride(
  item: CartItem
): boolean {
  const actual =
    moneyToMinor(
      getLineTotal(item)
    );

  const original =
    moneyToMinor(
      getOriginalLineTotal(item)
    );

  return actual !== original;
}

/* ========================================
   SHOPPING CART TOTAL
======================================== */

export function getCartTotal(
  items: CartItem[]
): number {
  let totalMinor = 0;

  for (const item of items) {
    const lineTotal =
      getLineTotal(item);

    const lineMinor =
      moneyToMinor(lineTotal);

    if (
      !Number.isSafeInteger(lineMinor) ||
      lineMinor < 0
    ) {
      return NaN;
    }

    totalMinor += lineMinor;

    if (
      !Number.isSafeInteger(totalMinor)
    ) {
      return NaN;
    }
  }

  return moneyFromMinor(totalMinor);
}

/* ========================================
   RESERVED STOCK QUANTITY

   Sum quantities using scale 1000.
======================================== */

export function getReservedQuantityMinor(
  items: CartItem[],
  productId: number
): number {
  let total = 0;

  for (const item of items) {
    if (
      item.product.id !== productId
    ) {
      continue;
    }

    const minor =
      toQuantityMinor(item.qty);

    if (
      !Number.isSafeInteger(minor) ||
      minor <= 0
    ) {
      return NaN;
    }

    total += minor;

    if (
      !Number.isSafeInteger(total)
    ) {
      return NaN;
    }
  }

  return total;
}

export function getReservedQuantity(
  items: CartItem[],
  productId: number
): number {
  return fromQuantityMinor(
    getReservedQuantityMinor(
      items,
      productId
    )
  );
}

/* ========================================
   AVAILABLE PRODUCT STOCK
======================================== */

export function getAvailableStock(
  product: POSProduct,
  items: CartItem[]
): number {
  const stockMinor =
    toQuantityMinor(product.stock);

  const reservedMinor =
    getReservedQuantityMinor(
      items,
      product.id
    );

  if (
    !Number.isSafeInteger(stockMinor) ||
    !Number.isSafeInteger(reservedMinor)
  ) {
    return NaN;
  }

  return fromQuantityMinor(
    Math.max(
      0,
      stockMinor - reservedMinor
    )
  );
}

/* ========================================
   VALIDATE CART ITEM QUANTITY
======================================== */

export function isValidCartItemQuantity(
  item: CartItem
): boolean {
  return validateSaleSelection(
    {
      saleUnit:
        getCartSaleUnit(item),

      saleQuantity:
        getCartSaleQuantity(item),

      stockQuantity:
        item.qty,
    },
    item.product.unit,
    getQuantityPolicy(item.product)
  );
}

/* ========================================
   VALIDATE CART STOCK
======================================== */

export function hasSufficientStock(
  product: POSProduct,
  items: CartItem[]
): boolean {
  if (!product.available) {
    return false;
  }

  const stockMinor =
    toQuantityMinor(product.stock);

  const reservedMinor =
    getReservedQuantityMinor(
      items,
      product.id
    );

  return (
    Number.isSafeInteger(stockMinor) &&
    Number.isSafeInteger(reservedMinor) &&
    reservedMinor <= stockMinor
  );
}

/* ========================================
   CART QUANTITY LABEL
======================================== */

export function getCartQuantityLabel(
  item: CartItem
): string {
  return formatSaleQuantity(
    getCartSaleQuantity(item),
    getCartSaleUnit(item),
    item.product.unit
  );
}

/* ========================================
   CART STOCK QUANTITY LABEL
======================================== */

export function getCartStockQuantityLabel(
  item: CartItem
): string {
  return formatQuantity(item.qty) +
    " " +
    (item.product.unit || "Unit");
}

/* ========================================
   CHECKOUT ITEM PAYLOAD

   Final authorization and price validation
   must still be performed by the server.
======================================== */

export function toCheckoutItem(
  item: CartItem
): CheckoutItem {
  if (
    !isValidCartItemQuantity(item)
  ) {
    throw new Error(
      `${item.product.name} ရောင်းချမည့် အရေအတွက် မှားနေပါသည်။`
    );
  }

  const total = getLineTotal(item);

  if (
    !Number.isFinite(total) ||
    total < 0
  ) {
    throw new Error(
      "ရောင်းဈေး မှားနေပါသည်။"
    );
  }

  return {
    productId: item.product.id,

    qty: item.qty,

    saleUnit:
      getCartSaleUnit(item),

    saleQuantity:
      getCartSaleQuantity(item),

    ...(item.customLineTotal !== undefined
      ? {
          customLineTotal:
            item.customLineTotal,
        }
      : {}),
  };
}

export function toCheckoutItems(
  items: CartItem[]
): CheckoutItem[] {
  return items.map(toCheckoutItem);
}

/* ========================================
   MONEY FORMATTER

   Existing display behavior preserved.
======================================== */

const moneyFormatter =
  new Intl.NumberFormat(
    "en-US",
    {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }
  );

export function formatMoney(
  value: number
): string {
  return moneyFormatter.format(value);
}
