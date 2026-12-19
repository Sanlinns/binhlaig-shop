export type ReceiptPaperSize = "58mm" | "80mm" | "A4";

export type ReceiptAd = {
  id?: number | null;
  title: string;
  message: string;
  active: boolean;
  sortOrder?: number;
};

export type ReceiptSetting = {
  id: number | null;
  shopId: number;
  shopCode: string;

  region?: string;
  currencyCode?: string;
  currencySymbol?: string;
  currencyDecimalDigits?: number;
  currencyPosition?: string;

  shopName: string;
  address: string;
  phone: string;
  secondPhone: string;
  footerMessage: string;

  ads: ReceiptAd[];
};

export type ReceiptSettingInput = Pick<
  ReceiptSetting,
  | "shopName"
  | "address"
  | "phone"
  | "secondPhone"
  | "footerMessage"
  | "ads"
>;

export type ReceiptPrintOptions = {
  currencyTextFallback?: boolean;
  paperSize: ReceiptPaperSize;
  fontSize: number;

  showLogo: boolean;
  showCashier: boolean;
  showBarcode: boolean;
  showDate: boolean;
  showPaymentMethod: boolean;
  showPromotion: boolean;
};

export const DEFAULT_PRINT_OPTIONS: ReceiptPrintOptions = {
  currencyTextFallback: false,
  paperSize: "80mm",
  fontSize: 12,

  showLogo: true,
  showCashier: true,
  showBarcode: true,
  showDate: true,
  showPaymentMethod: true,
  showPromotion: true,
};

export function getReceiptStorageKey(shopId: number) {
  return `binhlaig-shop:receipt-options:${shopId}`;
}

export function readPrintOptions(
  shopId: number
): ReceiptPrintOptions {
  try {
    const raw = localStorage.getItem(
      getReceiptStorageKey(shopId)
    );

    if (!raw) return { ...DEFAULT_PRINT_OPTIONS };

    const data = JSON.parse(raw);

    const result = { ...DEFAULT_PRINT_OPTIONS };

    if (
      ["58mm", "80mm", "A4"].includes(data.paperSize)
    ) {
      result.paperSize = data.paperSize;
    }

    if (
      typeof data.fontSize === "number" &&
      Number.isFinite(data.fontSize)
    ) {
      result.fontSize = Math.max(
        10,
        Math.min(18, data.fontSize)
      );
    }

    const keys = [
      "currencyTextFallback",
      "showLogo",
      "showCashier",
      "showBarcode",
      "showDate",
      "showPaymentMethod",
      "showPromotion",
    ] as const;

    for (const key of keys) {
      if (typeof data[key] === "boolean") {
        result[key] = data[key];
      }
    }

    return result;
  } catch {
    return { ...DEFAULT_PRINT_OPTIONS };
  }
}

export function savePrintOptions(
  shopId: number,
  options: ReceiptPrintOptions
) {
  localStorage.setItem(
    getReceiptStorageKey(shopId),
    JSON.stringify(options)
  );
}
