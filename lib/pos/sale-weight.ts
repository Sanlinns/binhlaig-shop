// 
/* ========================================
   QUANTITY CONFIGURATION
======================================== */

export const QUANTITY_SCALE = 1000;

export const MONEY_SCALE = 100;

export const LEGACY_QUANTITY_SCALE = 100;

/* ========================================
   MYANMAR WEIGHT UNITS
======================================== */

export const MIN_KYATTHA = 5;

export const KYATTHA_STEP = 5;

export const KYATTHA_PER_VISS = 100;

export const QUICK_QUANTITIES = [
  5,
  10,
  15,
  20,
  25,
  50,
  75,
  100,
];

/* ========================================
   MYANMAR RICE VOLUME UNITS
======================================== */

// Suggested conversion only.
// Enable using verified backend configuration.
export const DEFAULT_CUPS_PER_PYI = 8;

export const PYI_STEP = 0.25;

export const QUICK_PYI_QUANTITIES = [
  0.25,
  0.5,
  0.75,
  1,
  1.5,
  2,
  3,
  5,
];

export const QUICK_CUP_QUANTITIES = [
  1,
  2,
  3,
  4,
  5,
  6,
  7,
  8,
];

/* ========================================
   TYPES
======================================== */

export type SaleUnit =
  | "stock"
  | "kyattha"
  | "cup";

export type QuantityPolicy = {
  fractionalPyiEnabled?: boolean;
  cupsPerPyi?: number;
};

export type SaleSelection = {
  saleUnit: SaleUnit;
  saleQuantity: number;
  stockQuantity: number;
};

/* ========================================
   UNIT DETECTION
======================================== */

export function isVissUnit(
  unit?: string | null
): boolean {
  return /^(ပိဿာ|ပိသာ|viss)$/iu.test(
    unit?.trim() ?? ""
  );
}

export function isPyiUnit(
  unit?: string | null
): boolean {
  return /^(ပြည်|pyi)$/iu.test(
    unit?.trim() ?? ""
  );
}

export function isRiceCupUnit(
  unit?: string | null
): boolean {
  return unit?.trim() === "နို့ဆီဘူး";
}

/* ========================================
   EXACT DECIMAL CONVERSION
======================================== */

function toScaledInteger(
  value: number,
  scale: number
): number {
  if (
    !Number.isFinite(value) ||
    value < 0
  ) {
    return NaN;
  }

  const scaled = value * scale;

  const rounded = Math.round(scaled);

  if (
    !Number.isSafeInteger(rounded) ||
    rounded / scale !== value
  ) {
    return NaN;
  }

  return rounded;
}

/* ========================================
   QUANTITY MINOR UNITS
======================================== */

export function toQuantityMinor(
  quantity: number
): number {
  return toScaledInteger(
    quantity,
    QUANTITY_SCALE
  );
}

export function fromQuantityMinor(
  quantity: number
): number {
  if (
    !Number.isSafeInteger(quantity) ||
    quantity < 0
  ) {
    return NaN;
  }

  const result =
    quantity / QUANTITY_SCALE;

  return toQuantityMinor(result) === quantity
    ? result
    : NaN;
}

/* ========================================
   MONEY MINOR UNITS
======================================== */

export function toMoneyMinor(
  amount: number
): number {
  return toScaledInteger(
    amount,
    MONEY_SCALE
  );
}

export function fromMoneyMinor(
  amount: number
): number {
  if (
    !Number.isSafeInteger(amount) ||
    amount < 0
  ) {
    return NaN;
  }

  const result = amount / MONEY_SCALE;

  return toMoneyMinor(result) === amount
    ? result
    : NaN;
}

/* ========================================
   CUP CONVERSION VALIDATION
======================================== */

export function validCupConversion(
  cupsPerPyi?: number
): boolean {
  return (
    typeof cupsPerPyi === "number" &&
    Number.isSafeInteger(cupsPerPyi) &&
    cupsPerPyi > 0 &&
    QUANTITY_SCALE % cupsPerPyi === 0
  );
}

/* ========================================
   CONVERT SALE TO STOCK QUANTITY

   25 kyattha = 0.25 viss
   1 configured cup = 0.125 pyi (8 cups)
======================================== */

export function toStockQuantity(
  quantity: number,
  saleUnit: SaleUnit,
  cupsPerPyi?: number
): number {
  if (!Number.isFinite(quantity)) {
    return NaN;
  }

  // Preserve existing kyattha conversion.
  if (saleUnit === "kyattha") {
    return quantity / KYATTHA_PER_VISS;
  }

  if (saleUnit === "cup") {
    if (
      !validCupConversion(cupsPerPyi) ||
      !Number.isSafeInteger(quantity) ||
      quantity <= 0
    ) {
      return NaN;
    }

    const minorPerCup =
      QUANTITY_SCALE / cupsPerPyi!;

    const quantityMinor =
      quantity * minorPerCup;

    return fromQuantityMinor(quantityMinor);
  }

  if (saleUnit === "stock") {
    return quantity;
  }

  return NaN;
}

/* ========================================
   VISS TO KYATTHA

   Existing function preserved.
======================================== */

export function toKyattha(
  quantity: number
): number {
  return Math.round(
    quantity * KYATTHA_PER_VISS
  );
}

/* ========================================
   PYI TO CUP
======================================== */

export function toRiceCups(
  quantity: number,
  cupsPerPyi?: number
): number {
  if (!validCupConversion(cupsPerPyi)) {
    return NaN;
  }

  const minor = toQuantityMinor(quantity);

  const minorPerCup =
    QUANTITY_SCALE / cupsPerPyi!;

  if (
    !Number.isSafeInteger(minor) ||
    minor % minorPerCup !== 0
  ) {
    return NaN;
  }

  return minor / minorPerCup;
}

/* ========================================
   ORIGINAL WEIGHT PRICE CALCULATION

   Existing behavior preserved.
======================================== */

export function calculateWeightPrice(
  pricePerViss: number,
  kyattha: number
): number {
  return (
    Math.round(
      pricePerViss * kyattha
    ) / KYATTHA_PER_VISS
  );
}

/* ========================================
   EXACT SALE PRICE CALCULATION

   Quantity = scale 1000
   Money    = scale 100
======================================== */

export function calculateStockPrice(
  unitPrice: number,
  stockQuantity: number
): number {
  const priceMinor =
    toMoneyMinor(unitPrice);

  const quantityMinor =
    toQuantityMinor(stockQuantity);

  if (
    !Number.isSafeInteger(priceMinor) ||
    !Number.isSafeInteger(quantityMinor) ||
    priceMinor < 0 ||
    quantityMinor <= 0
  ) {
    return NaN;
  }

  const scale = BigInt(QUANTITY_SCALE);

  const raw =
    BigInt(priceMinor) *
    BigInt(quantityMinor);

  // Positive HALF_UP money rounding.
  const totalMinor =
    (raw + scale / BigInt(2)) / scale;

  if (
    totalMinor >
    BigInt(Number.MAX_SAFE_INTEGER)
  ) {
    return NaN;
  }

  return fromMoneyMinor(
    Number(totalMinor)
  );
}

/* ========================================
   PYI PRICE
======================================== */

export function calculatePyiPrice(
  pricePerPyi: number,
  quantity: number
): number {
  return calculateStockPrice(
    pricePerPyi,
    quantity
  );
}

/* ========================================
   CUP PRICE
======================================== */

export function calculateCupPrice(
  pricePerPyi: number,
  cups: number,
  cupsPerPyi?: number
): number {
  const stockQuantity = toStockQuantity(
    cups,
    "cup",
    cupsPerPyi
  );

  return calculateStockPrice(
    pricePerPyi,
    stockQuantity
  );
}

/* ========================================
   LEGACY STOCK QUANTITY VALIDATION

   Existing callers still use 2 decimals.
   New callers may explicitly request 3.
======================================== */

export function validStockQuantity(
  quantity: number,
  precision: 2 | 3 = 2
): boolean {
  const scale =
    precision === 3
      ? QUANTITY_SCALE
      : LEGACY_QUANTITY_SCALE;

  return (
    Number.isFinite(quantity) &&
    quantity > 0 &&
    Number.isSafeInteger(
      toScaledInteger(quantity, scale)
    )
  );
}

/* ========================================
   UNIT-SPECIFIC SALE QUANTITY VALIDATION
======================================== */

export function validateQuantityForUnit(
  quantity: number,
  unit: string,
  policy: QuantityPolicy = {}
): boolean {
  if (
    !Number.isFinite(quantity) ||
    quantity <= 0
  ) {
    return false;
  }

  // Existing viss / kyattha behavior.
  if (isVissUnit(unit)) {
    return (
      validStockQuantity(quantity, 2) &&
      quantity >=
        MIN_KYATTHA / KYATTHA_PER_VISS
    );
  }

  // Fractional pyi requires backend support.
  if (isPyiUnit(unit)) {
    if (!policy.fractionalPyiEnabled) {
      return (
        Number.isSafeInteger(quantity) &&
        validStockQuantity(quantity, 2)
      );
    }

    return validStockQuantity(quantity, 3);
  }

  // Ordinary products remain whole units.
  return (
    Number.isSafeInteger(quantity) &&
    validStockQuantity(quantity, 2)
  );
}

/* ========================================
   SALE SELECTION VALIDATION
======================================== */

export function validateSaleSelection(
  selection: SaleSelection,
  unit: string,
  policy: QuantityPolicy = {}
): boolean {
  const {
    saleUnit,
    saleQuantity,
    stockQuantity,
  } = selection;

  if (
    !validateQuantityForUnit(
      stockQuantity,
      unit,
      policy
    ) ||
    !Number.isFinite(saleQuantity) ||
    saleQuantity <= 0
  ) {
    return false;
  }

  const expectedMinor =
    toQuantityMinor(stockQuantity);

  // Kyattha sale.
  if (saleUnit === "kyattha") {
    if (
      !isVissUnit(unit) ||
      !Number.isSafeInteger(saleQuantity) ||
      saleQuantity < MIN_KYATTHA
    ) {
      return false;
    }

    const converted = toStockQuantity(
      saleQuantity,
      "kyattha"
    );

    return (
      toQuantityMinor(converted) ===
      expectedMinor
    );
  }

  // Configured rice cup sale.
  if (saleUnit === "cup") {
    if (
      !isPyiUnit(unit) ||
      !policy.fractionalPyiEnabled ||
      !validCupConversion(policy.cupsPerPyi) ||
      !Number.isSafeInteger(saleQuantity)
    ) {
      return false;
    }

    const converted = toStockQuantity(
      saleQuantity,
      "cup",
      policy.cupsPerPyi
    );

    return (
      toQuantityMinor(converted) ===
      expectedMinor
    );
  }

  // Base stock unit sale.
  if (saleUnit === "stock") {
    if (
      !isPyiUnit(unit) ||
      !policy.fractionalPyiEnabled
    ) {
      if (!Number.isSafeInteger(saleQuantity)) {
        return false;
      }
    }

    return (
      toQuantityMinor(saleQuantity) ===
      expectedMinor
    );
  }

  return false;
}

/* ========================================
   MINIMUM SALE QUANTITY
======================================== */

export function getMinimumStockQuantity(
  unit: string,
  policy: QuantityPolicy = {}
): number {
  if (isVissUnit(unit)) {
    return MIN_KYATTHA /
      KYATTHA_PER_VISS;
  }

  if (
    isPyiUnit(unit) &&
    policy.fractionalPyiEnabled
  ) {
    return 1 / QUANTITY_SCALE;
  }

  return 1;
}

export function getMinimumQuantityMinor(
  unit: string,
  policy: QuantityPolicy = {}
): number {
  return toQuantityMinor(
    getMinimumStockQuantity(unit, policy)
  );
}

/* ========================================
   QUANTITY FORMATTER

   Do not use money formatting for stock.
======================================== */

const quantityFormatter =
  new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  });

export function formatQuantity(
  quantity: number
): string {
  return Number.isFinite(quantity)
    ? quantityFormatter.format(quantity)
    : "—";
}

/* ========================================
   SALE UNIT LABEL
======================================== */

export function getSaleUnitLabel(
  saleUnit: SaleUnit,
  stockUnit: string
): string {
  if (saleUnit === "kyattha") {
    return "ကျပ်သား";
  }

  if (saleUnit === "cup") {
    return "နို့ဆီဘူး";
  }

  if (isPyiUnit(stockUnit)) {
    return "ပြည်";
  }

  if (isVissUnit(stockUnit)) {
    return "ပိဿာ";
  }

  return stockUnit || "Unit";
}

/* ========================================
   SALE QUANTITY DISPLAY
======================================== */

export function formatSaleQuantity(
  quantity: number,
  saleUnit: SaleUnit,
  stockUnit: string
): string {
  return `${formatQuantity(quantity)} ${getSaleUnitLabel(
    saleUnit,
    stockUnit
  )}`;
}
