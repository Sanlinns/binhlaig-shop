/* ========================================
   BIGINT CONSTANTS
======================================== */
const ZERO = BigInt(0);
export const QUANTITY_SCALE = 1000;
export const MONEY_SCALE = 100;
export type QuantityPrecision = 2 | 3;

// Legacy callers retain two decimals until backend capability is verified.
export function getPurchaseQuantityPrecision(
  unit: string | null | undefined,
  fractionalPyiEnabled = false
): QuantityPrecision {
  return fractionalPyiEnabled === true && /^(ပြည်|pyi)$/iu.test(unit?.trim() ?? "") ? 3 : 2;
}

function quantityScale(precision: QuantityPrecision): bigint {
  return BigInt(precision === 3 ? QUANTITY_SCALE : MONEY_SCALE);
}
const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);

/* ========================================
   CURRENCY FORMAT
======================================== */
export function money(amount: number, currency = "MMK"): string {
  if (!Number.isFinite(amount)) return "—";
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
  return currency === "MMK" ? `${formatted} ကျပ်` : `${formatted} ${currency}`;
}

/* ========================================
   DECIMAL VALIDATION
======================================== */
function scaledNumber(value: string, scale: number): bigint | null {
  const text = value.trim();
  if (!/^\d+(?:\.\d+)?$/.test(text) || text.length > 24) return null;
  const [whole, fraction = ""] = text.split(".");
  if (fraction.length > scale) return null;
  return BigInt(whole + fraction.padEnd(scale, "0"));
}

// Ensure the returned number represents the same scaled integer.
function fromScaled(value: bigint, precision: QuantityPrecision): number | null {
  if (value < ZERO || value > MAX_SAFE) return null;
  const result = Number(value) / Number(quantityScale(precision));
  return scaledNumber(String(result), precision) === value ? result : null;
}

function fromMinor(value: bigint): number | null {
  return fromScaled(value, 2);
}

export function readQuantity(value: string, precision: QuantityPrecision = 2): number | null {
  if (precision !== 2 && precision !== 3) return null;
  const scaled = scaledNumber(value, precision);
  return scaled === null || scaled <= ZERO ? null : fromScaled(scaled, precision);
}

export function readMoney(value: string): number | null {
  const scaled = scaledNumber(value.trim() || "0", 2);
  return scaled === null ? null : fromMinor(scaled);
}

/* ========================================
   UNIT COST: HALF_UP TO TWO DECIMALS
======================================== */
function calculateLineMinor(quantity: string, unitCost: string, precision: QuantityPrecision = 2): bigint | null {
  if (precision !== 2 && precision !== 3) return null;
  const qty = scaledNumber(quantity, precision);
  const cost = scaledNumber(unitCost, 2);
  if (qty === null || cost === null || qty <= ZERO ||
      fromScaled(qty, precision) === null || fromMinor(cost) === null) return null;
  const scale = quantityScale(precision);
  const minor = (qty * cost + scale / BigInt(2)) / scale;
  return fromMinor(minor) === null ? null : minor;
}

export function calculateLineTotal(quantity: string, unitCost: string, precision: QuantityPrecision = 2): number | null {
  const minor = calculateLineMinor(quantity, unitCost, precision);
  return minor === null ? null : fromMinor(minor);
}

/* ========================================
   PURCHASE ITEM: EXACTLY ONE PRICE FIELD
======================================== */
export type CalculationItem = { quantityPrecision?: QuantityPrecision } & (
  | { quantity: string; unitCost: string; totalPrice?: never }
  | { quantity: string; totalPrice: string; unitCost?: never }
);

export type PurchasePriceResult = {
  quantity: number;
  unitCost: number;
  amount: number;
  calculationMode: "UNIT_COST" | "TOTAL_PRICE";
};

function calculatePurchaseItemMinor(item: CalculationItem): bigint | null {
  const precision = item.quantityPrecision ?? 2;
  if (readQuantity(item.quantity, precision) === null) return null;
  const hasUnitCost = item.unitCost !== undefined;
  const hasTotalPrice = item.totalPrice !== undefined;
  if (hasUnitCost === hasTotalPrice) return null;
  if (item.totalPrice !== undefined) {
    // Preserve entered total; never recompute using rounded unit cost.
    const total = scaledNumber(item.totalPrice, 2);
    return total !== null && fromMinor(total) !== null ? total : null;
  }
  return item.unitCost === undefined
    ? null
    : calculateLineMinor(item.quantity, item.unitCost, precision);
}

export function calculatePurchaseItemTotal(item: CalculationItem): number | null {
  const minor = calculatePurchaseItemMinor(item);
  return minor === null ? null : fromMinor(minor);
}

export function calculatePurchasePrice(
  quantityInput: string,
  priceInput: string,
  priceMode: "unit" | "total",
  precision: QuantityPrecision = 2
): PurchasePriceResult | null {
  const quantity = readQuantity(quantityInput, precision);
  if (quantity === null || !priceInput.trim()) return null;
  const price = readMoney(priceInput);
  if (price === null) return null;
  if (priceMode === "unit") {
    const amount = calculateLineTotal(quantityInput, priceInput, precision);
    return amount === null ? null : {
      quantity, unitCost: price, amount, calculationMode: "UNIT_COST",
    };
  }
  if (priceMode !== "total") return null;
  const amount = calculatePurchaseItemTotal({ quantity: quantityInput, totalPrice: priceInput, quantityPrecision: precision });
  if (amount === null) return null;
  const unitCost = amount / quantity; // Display only; do not send in TOTAL_PRICE payload.
  return Number.isFinite(unitCost) ? {
    quantity, unitCost, amount, calculationMode: "TOTAL_PRICE",
  } : null;
}

/* ========================================
   PURCHASE SUMMARY: MIXED PRICE MODES
======================================== */
export function calculatePurchaseTotal(
  items: CalculationItem[],
  transportCost: string,
  discountAmount: string,
  otherCost: string
) {
  let subtotalMinor = ZERO;
  for (const item of items) {
    const lineMinor = calculatePurchaseItemMinor(item);
    if (lineMinor === null) return null;
    subtotalMinor += lineMinor;
    if (subtotalMinor > MAX_SAFE) return null;
  }
  const transport = scaledNumber(transportCost.trim() || "0", 2);
  const discount = scaledNumber(discountAmount.trim() || "0", 2);
  const other = scaledNumber(otherCost.trim() || "0", 2);
  if (transport === null || discount === null || other === null || discount > subtotalMinor) return null;
  const subtotal = fromMinor(subtotalMinor);
  const transportValue = fromMinor(transport);
  const discountValue = fromMinor(discount);
  const otherValue = fromMinor(other);
  const grandTotal = fromMinor(subtotalMinor + transport + other - discount);
  if (subtotal === null || transportValue === null || discountValue === null || otherValue === null || grandTotal === null) return null;
  return {
    subtotal,
    transportCost: transportValue,
    discountAmount: discountValue,
    otherCost: otherValue,
    grandTotal,
  };
}

/* ========================================
   SHOP LOCAL DATE
======================================== */
export function shopDate(timezone = "Asia/Yangon"): string {
  const date = new Date();
  let formatter: Intl.DateTimeFormat;
  const options: Intl.DateTimeFormatOptions = { year: "numeric", month: "2-digit", day: "2-digit" };
  try {
    formatter = new Intl.DateTimeFormat("en-CA", { ...options, timeZone: timezone });
  } catch {
    formatter = new Intl.DateTimeFormat("en-CA", { ...options, timeZone: "Asia/Yangon" });
  }
  const parts = formatter.formatToParts(date);
  const year = parts.find(part => part.type === "year")?.value;
  const month = parts.find(part => part.type === "month")?.value;
  const day = parts.find(part => part.type === "day")?.value;
  return `${year}-${month}-${day}`;
}
