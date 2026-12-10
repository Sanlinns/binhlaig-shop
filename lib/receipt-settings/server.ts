import "server-only";

import {
  getPOSSession,
  springRequest,
  POSApiError,
} from "@/lib/pos/server";

import type {
  ReceiptSetting,
  ReceiptSettingInput,
} from "./types";

const RECEIPT_SETTINGS_PATH =
  "/api/receipt-settings/my-shop";

function validateResponse(
  data: unknown
): ReceiptSetting {
  if (
    !data ||
    typeof data !== "object" ||
    !("shopId" in data) ||
    typeof data.shopId !== "number" ||
    !Number.isSafeInteger(data.shopId) ||
    data.shopId <= 0
  ) {
    throw new POSApiError(
      "Receipt Settings response မှားနေပါသည်။",
      502,
      "INVALID_RECEIPT_SETTINGS"
    );
  }

  const setting = data as ReceiptSetting;

  return {
    ...setting,

    shopName: setting.shopName ?? "",
    address: setting.address ?? "",
    phone: setting.phone ?? "",
    secondPhone: setting.secondPhone ?? "",
    footerMessage: setting.footerMessage ?? "",

    ads: Array.isArray(setting.ads)
      ? setting.ads
      : [],
  };
}

/* =========================================
   GET RECEIPT SETTINGS
========================================= */

export async function loadReceiptSettings():
  Promise<ReceiptSetting> {

  const { token } = await getPOSSession();

  const data = await springRequest(
    RECEIPT_SETTINGS_PATH,
    token,
    {
      method: "GET",
    }
  );

  return validateResponse(data);
}

/* =========================================
   UPDATE RECEIPT SETTINGS
========================================= */

export async function updateReceiptSettings(
  input: ReceiptSettingInput
): Promise<ReceiptSetting> {

  const { token } = await getPOSSession();

  const data = await springRequest(
    RECEIPT_SETTINGS_PATH,
    token,
    {
      method: "PUT",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify(input),
    }
  );

  return validateResponse(data);
}