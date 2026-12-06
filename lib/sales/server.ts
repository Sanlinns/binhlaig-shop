import "server-only";

import {
  getPOSSession,
  springRequest,
  POSApiError,
} from "@/lib/pos/server";

import type {
  SalesReceipt,
  SalesResponse,
} from "./types";

function validateReceipts(
  data: unknown
): SalesReceipt[] {
  if (!Array.isArray(data)) {
    throw new POSApiError(
      "အရောင်းစာရင်း Data Format မှားနေပါသည်။",
      502,
      "INVALID_SALES_RESPONSE"
    );
  }

  return data as SalesReceipt[];
}

export async function loadSales(): Promise<SalesResponse> {
  const { token } = await getPOSSession();

  try {
    const data: unknown = await springRequest(
      "/api/pos/receipts/shop",
      token
    );

    return {
      receipts: validateReceipts(data),
      scope: "SHOP",
    };
  } catch (error) {
    // Staff accounts cannot access shop-wide receipts.
    if (
      error instanceof POSApiError &&
      error.status === 403
    ) {
      const data: unknown = await springRequest(
        "/api/pos/receipts/my",
        token
      );

      return {
        receipts: validateReceipts(data),
        scope: "MY",
      };
    }

    throw error;
  }
}

export async function loadReceipt(
  receiptNo: string
): Promise<SalesReceipt> {
  const { token } = await getPOSSession();

  const data: unknown = await springRequest(
    `/api/pos/receipts/${encodeURIComponent(receiptNo)}`,
    token
  );

  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data)
  ) {
    throw new POSApiError(
      "ဘောင်ချာအချက်အလက် မှားနေပါသည်။",
      502,
      "INVALID_RECEIPT_RESPONSE"
    );
  }

  return data as SalesReceipt;
}