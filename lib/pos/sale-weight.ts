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

export type SaleUnit = "stock" | "kyattha";

export function isVissUnit(unit: string): boolean {
  return /^(ပိဿာ|ပိသာ|viss)$/iu.test(
    unit.trim()
  );
}

export function toStockQuantity(
  quantity: number,
  saleUnit: SaleUnit
): number {
  if (!Number.isFinite(quantity)) {
    return NaN;
  }

  if (saleUnit === "kyattha") {
    return quantity / KYATTHA_PER_VISS;
  }

  return quantity;
}

export function toKyattha(
  quantity: number
): number {
  return Math.round(
    quantity * KYATTHA_PER_VISS
  );
}

export function calculateWeightPrice(
  pricePerViss: number,
  kyattha: number
): number {
  return (
    Math.round(
      pricePerViss *
      kyattha
    ) / 100
  );
}

export function validStockQuantity(
  quantity: number
): boolean {
  return (
    Number.isFinite(quantity) &&
    quantity > 0 &&
    Number.isSafeInteger(
      Math.round(quantity * 100)
    ) &&
    Math.abs(
      quantity * 100 -
      Math.round(quantity * 100)
    ) < 0.000001
  );
}