export const PRODUCT_UNITS = [
  { value: "ခု", label: "ခု (Piece)" },
  { value: "ပိဿာ", label: "ပိဿာ (Viss)" },
  { value: "ကျပ်သား", label: "ကျပ်သား (Kyattha)" },
  { value: "kg", label: "ကီလိုဂရမ် (kg)" },
  { value: "g", label: "ဂရမ် (g)" },
  { value: "ထုပ်", label: "အထုပ် (Pack)" },
  { value: "ဘူး", label: "ဘူး (Bottle)" },
  { value: "ဖာ", label: "ဖာ (Carton)" },
  { value: "လီတာ", label: "လီတာ (Liter)" },
  { value: "ml", label: "မီလီလီတာ (ml)" },
  { value: "ဒါဇင်", label: "ဒါဇင် (Dozen)" },
  { value: "အိတ်", label: "အိတ် (Bag)" },
  { value: "တွဲ", label: "တွဲ" },
  { value: "စုံ", label: "စုံ (Set)" },
  { value: "လုံး", label: "လုံး" },
  { value: "ချောင်း", label: "ချောင်း" },
  { value: "ပြား", label: "ပြား" },
  { value: "မီတာ", label: "မီတာ (Meter)" },
] as const;

export function validateProductUnit(value: unknown) {
  if (typeof value !== "string") return null;

  const unit = value.trim();

  if (!unit || Array.from(unit).length > 30) {
    return null;
  }

  return unit;
}

export function getProductUnitLabel(value?: string | null) {
  if (!value?.trim()) return "ယူနစ် မသတ်မှတ်ရသေးပါ";

  return (
    PRODUCT_UNITS.find((item) => item.value === value)?.label ??
    value
  );
}