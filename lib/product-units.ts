
/* =========================================
   PRODUCT UNITS
========================================= */

export const PRODUCT_UNITS = [
  { value: "ခု", label: "ခု (Piece)" },

  // Myanmar Weight Units
  { value: "ပိဿာ", label: "ပိဿာ (Viss)" },
  { value: "ကျပ်သား", label: "ကျပ်သား (Kyattha)" },

  // Myanmar Rice Volume Units
  { value: "ပြည်", label: "ပြည် (Pyi)" },
  { value: "နို့ဆီဘူး", label: "နို့ဆီဘူး" },

  // Metric Weight Units
  { value: "kg", label: "ကီလိုဂရမ် (kg)" },
  { value: "g", label: "ဂရမ် (g)" },

  // Packaging Units
  { value: "ထုပ်", label: "အထုပ် (Pack)" },
  { value: "ဘူး", label: "ဘူး (Bottle)" },
  { value: "ဖာ", label: "ဖာ (Carton)" },

  // Liquid Units
  { value: "လီတာ", label: "လီတာ (Liter)" },
  { value: "ml", label: "မီလီလီတာ (ml)" },

  // General Units
  { value: "ဒါဇင်", label: "ဒါဇင် (Dozen)" },
  { value: "အိတ်", label: "အိတ် (Bag)" },
  { value: "တွဲ", label: "တွဲ" },
  { value: "စုံ", label: "စုံ (Set)" },
  { value: "လုံး", label: "လုံး" },
  { value: "ချောင်း", label: "ချောင်း" },
  { value: "ပြား", label: "ပြား" },

  // Length Units
  { value: "မီတာ", label: "မီတာ (Meter)" },
] as const;

/* =========================================
   TYPES
========================================= */

export type ProductUnit =
  (typeof PRODUCT_UNITS)[number]["value"];

export type ProductUnitOption =
  (typeof PRODUCT_UNITS)[number];

/* =========================================
   CONFIGURATION
========================================= */

export const MAX_PRODUCT_UNIT_LENGTH = 30;

/* =========================================
   VALIDATE PRODUCT UNIT

   Preserve custom unit support.
========================================= */

export function validateProductUnit(
  value: unknown
): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const unit = value.trim();

  if (
    !unit ||
    Array.from(unit).length >
      MAX_PRODUCT_UNIT_LENGTH
  ) {
    return null;
  }

  return unit;
}

/* =========================================
   MYANMAR VISS UNIT
========================================= */

export function isVissUnit(
  unit?: string | null
): boolean {
  return /^(ပိဿာ|ပိသာ|viss)$/iu.test(
    unit?.trim() ?? ""
  );
}

/* =========================================
   KYATTHA UNIT
========================================= */

export function isKyatthaUnit(
  unit?: string | null
): boolean {
  return /^(ကျပ်သား|kyattha)$/iu.test(
    unit?.trim() ?? ""
  );
}

/* =========================================
   MYANMAR PYI UNIT
========================================= */

export function isPyiUnit(
  unit?: string | null
): boolean {
  return /^(ပြည်|pyi)$/iu.test(
    unit?.trim() ?? ""
  );
}

/* =========================================
   RICE CUP UNIT

   Do not confuse ordinary bottles
   with traditional rice measuring cups.
========================================= */

export function isRiceCupUnit(
  unit?: string | null
): boolean {
  return unit?.trim() === "နို့ဆီဘူး";
}

/* =========================================
   WEIGHT UNIT
========================================= */

export function isWeightUnit(
  unit?: string | null
): boolean {
  const value =
    unit?.trim().toLowerCase() ?? "";

  return (
    isVissUnit(value) ||
    isKyatthaUnit(value) ||
    value === "kg" ||
    value === "g"
  );
}

/* =========================================
   VOLUME UNIT
========================================= */

export function isVolumeUnit(
  unit?: string | null
): boolean {
  const value =
    unit?.trim().toLowerCase() ?? "";

  return (
    isPyiUnit(value) ||
    isRiceCupUnit(value) ||
    value === "လီတာ" ||
    value === "liter" ||
    value === "ml"
  );
}

/* =========================================
   NORMALIZE PRODUCT UNIT

   Use explicitly when normalization
   is required. Do not silently change
   existing Product Master snapshots.
========================================= */

export function normalizeProductUnit(
  value: unknown
): string | null {
  const unit =
    validateProductUnit(value);

  if (!unit) {
    return null;
  }

  if (isVissUnit(unit)) {
    return "ပိဿာ";
  }

  if (isKyatthaUnit(unit)) {
    return "ကျပ်သား";
  }

  if (isPyiUnit(unit)) {
    return "ပြည်";
  }

  if (isRiceCupUnit(unit)) {
    return "နို့ဆီဘူး";
  }

  switch (unit.toLowerCase()) {
    case "kg":
      return "kg";

    case "g":
      return "g";

    case "ml":
      return "ml";

    default:
      return unit;
  }
}

/* =========================================
   PRODUCT UNIT LABEL
========================================= */

export function getProductUnitLabel(
  value?: string | null
): string {
  if (!value?.trim()) {
    return "ယူနစ် မသတ်မှတ်ရသေးပါ";
  }

  const normalized =
    normalizeProductUnit(value);

  return (
    PRODUCT_UNITS.find(
      (item) =>
        item.value === normalized
    )?.label ??
    value.trim()
  );
}

/* =========================================
   CHECK PREDEFINED UNIT
========================================= */

export function isPredefinedProductUnit(
  value: unknown
): boolean {
  const normalized =
    normalizeProductUnit(value);

  if (!normalized) {
    return false;
  }

  return PRODUCT_UNITS.some(
    (item) =>
      item.value === normalized
  );
}

/* =========================================
   QUANTITY PRECISION

   3 decimals for Pyi only when
   backend support is confirmed.

   Existing units retain 2 decimals
   for inventory input compatibility.
========================================= */

export function getProductQuantityPrecision(
  unit?: string | null,
  fractionalPyiEnabled = false
): 2 | 3 {
  if (
    fractionalPyiEnabled === true &&
    isPyiUnit(unit)
  ) {
    return 3;
  }

  return 2;
}

/* =========================================
   QUANTITY INPUT STEP
========================================= */

export function getProductQuantityStep(
  unit?: string | null,
  fractionalPyiEnabled = false
): "0.01" | "0.001" {
  return getProductQuantityPrecision(
    unit,
    fractionalPyiEnabled
  ) === 3
    ? "0.001"
    : "0.01";
}

/* =========================================
   PRODUCT QUANTITY FORMATTER
========================================= */

const quantityFormatter =
  new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  });

export function formatProductQuantity(
  quantity: number,
  unit?: string | null
): string {
  if (!Number.isFinite(quantity)) {
    return "—";
  }

  const amount =
    quantityFormatter.format(quantity);

  const label =
    normalizeProductUnit(unit);

  return label
    ? `${amount} ${label}`
    : amount;
}
