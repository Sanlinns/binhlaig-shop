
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
};

export type SaleUnit = "stock" | "kyattha";

export type CartItem = {
  product: POSProduct;

  // Original stock quantity
  qty: number;

  // Selected sale unit
  saleUnit?: SaleUnit;

  // Display quantity
  saleQuantity?: number;

  // Custom total selling price
  customLineTotal?: number;
};

export type PaymentMethod =
  | "CASH"
  | "MOBILE_PAY";

export type CheckoutRequest = {
  requestId: string;

  paymentMethod: PaymentMethod;

  cashGiven: number;

  expectedTotal: number;

  items: {
    productId: number;

    qty: number;

    saleUnit?: SaleUnit;

    saleQuantity?: number;

    customLineTotal?: number;
  }[];
};

export type CheckoutReceipt = {
  id: number;
  receiptNo: string;
  status: string;
  grandTotal: number;
  createdAt: string;
};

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

// Original selling amount
export function getOriginalLineTotal(
  item: CartItem
): number {
  return moneyFromMinor(
    Math.round(
      moneyToMinor(item.product.price) *
      item.qty
    )
  );
}

// Actual selling amount
export function getLineTotal(
  item: CartItem
): number {
  if (item.customLineTotal !== undefined) {
    return moneyFromMinor(
      moneyToMinor(item.customLineTotal)
    );
  }

  return getOriginalLineTotal(item);
}

// Price difference
export function getPriceDifference(
  item: CartItem
): number {
  return moneyFromMinor(
    moneyToMinor(getLineTotal(item)) -
    moneyToMinor(getOriginalLineTotal(item))
  );
}

// Effective unit price
export function getEffectiveUnitPrice(
  item: CartItem
): number {
  if (item.qty <= 0) return 0;

  return getLineTotal(item) / item.qty;
}

// Check whether selling price is changed
export function hasPriceOverride(
  item: CartItem
): boolean {
  return (
    moneyToMinor(getLineTotal(item)) !==
    moneyToMinor(getOriginalLineTotal(item))
  );
}

// Shopping cart total
export function getCartTotal(
  items: CartItem[]
): number {
  return moneyFromMinor(
    items.reduce(
      (total, item) =>
        total +
        moneyToMinor(getLineTotal(item)),
      0
    )
  );
}

const moneyFormatter = new Intl.NumberFormat(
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
