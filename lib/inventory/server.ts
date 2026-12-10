import "server-only";

import {
  getPOSSession,
  getSpringBase,
  springRequest,
  POSApiError,
} from "@/lib/pos/server";

import type {
  InventoryProduct,
  InventoryResponse,
  StockInRequest,
  StockInResponse,
} from "./types";

/* ========================================
   SPRING PRODUCT TYPE
======================================== */

type SpringProduct = {
  id: number;

  product_name: string;
  product_price: number;

  sku?: string | null;
  barcode?: string | null;
  category?: string | null;
  unit?: string | null;

  totalStock: number;
  soldQuantity: number;
  remainingStock: number;
  stockCorrection: number;
  openingBalance: number;

  historicalSoldQuantity?: number;

  stockTrackingStartedAt?: string | null;

  stockTrackingBasis:
    | "OPENING_BALANCE"
    | "FROM_CREATION";

  availableForSale?: boolean;

  image_path?: string | null;
};

/* ========================================
   NUMBER VALIDATION
======================================== */

function readQuantity(
  value: unknown,
  signed = false
): number {
  if (
    value === null ||
    value === undefined ||
    (
      typeof value !== "number" &&
      typeof value !== "string"
    ) ||
    (
      typeof value === "string" &&
      !value.trim()
    )
  ) {
    throw new POSApiError(
      "Inventory stock data မပြည့်စုံပါ။",
      502,
      "INVALID_INVENTORY_QUANTITY"
    );
  }

  const result = Number(value);

  if (
    !Number.isFinite(result) ||
    (!signed && result < 0)
  ) {
    throw new POSApiError(
      "Inventory quantity မှားနေပါသည်။",
      502,
      "INVALID_INVENTORY_QUANTITY"
    );
  }

  return result;
}

/* ========================================
   IMAGE URL
======================================== */

function resolveImage(
  path?: string | null
): string | null {
  if (
    typeof path !== "string" ||
    !path.trim()
  ) {
    return null;
  }

  try {
    const base =
      process.env.SPRING_PUBLIC_BASE_URL ||
      getSpringBase();

    const url = new URL(path, base);

    if (
      url.protocol !== "https:" &&
      url.protocol !== "http:"
    ) {
      return null;
    }

    return url.toString();

  } catch {
    return null;
  }
}

/* ========================================
   MAP SPRING PRODUCT
======================================== */

function mapProduct(
  product: SpringProduct
): InventoryProduct {
  if (
    !product ||
    !Number.isSafeInteger(product.id) ||
    product.id <= 0 ||
    typeof product.product_name !== "string"
  ) {
    throw new POSApiError(
      "Invalid inventory product response.",
      502,
      "INVALID_PRODUCT_RESPONSE"
    );
  }

  if (
    product.stockTrackingBasis !==
      "OPENING_BALANCE" &&
    product.stockTrackingBasis !==
      "FROM_CREATION"
  ) {
    throw new POSApiError(
      "Spring Boot Stock Tracking API ကို စစ်ဆေးပါ။",
      502,
      "STOCK_TRACKING_NOT_AVAILABLE"
    );
  }

  return {
    id: product.id,

    name: product.product_name,

    sku: product.sku ?? "",

    barcode: product.barcode ?? "",

    category:
      product.category?.trim() || "OTHER",

    unit:
      product.unit?.trim() || "",

    price:
      readQuantity(product.product_price),

    totalStock:
      readQuantity(product.totalStock),

    soldQuantity:
      readQuantity(product.soldQuantity),

    remainingStock:
      readQuantity(product.remainingStock),

    stockCorrection:
      readQuantity(
        product.stockCorrection,
        true
      ),

    openingBalance:
      readQuantity(product.openingBalance),

    historicalSoldQuantity:
      readQuantity(
        product.historicalSoldQuantity ?? 0
      ),

    stockTrackingStartedAt:
      product.stockTrackingStartedAt ?? null,

    stockTrackingBasis:
      product.stockTrackingBasis,

    available:
      product.availableForSale !== false,

    image:
      resolveImage(product.image_path),
  };
}

/* ========================================
   LOAD INVENTORY
   GET /api/products?availability=all
======================================== */

export async function loadInventory():
  Promise<InventoryResponse> {

  const { token } = await getPOSSession();

  const data: unknown =
    await springRequest(
      "/api/products?availability=all",
      token
    );

  if (!Array.isArray(data)) {
    throw new POSApiError(
      "Inventory API Response မမှန်ပါ။",
      502,
      "INVALID_INVENTORY_RESPONSE"
    );
  }

  const products = (
    data as SpringProduct[]
  ).map(mapProduct);

  return {
    products,

    updatedAt: new Date().toISOString(),
  };
}

/* ========================================
   VALIDATE STOCK IN REQUEST
======================================== */

function validateStockIn(
  input: StockInRequest
) {
  const {
    productId,
    requestId,
    quantity,
    reason,
  } = input;

  /* PRODUCT ID */

  if (
    !Number.isSafeInteger(productId) ||
    productId <= 0
  ) {
    throw new POSApiError(
      "ကုန်ပစ္စည်း ID မှားနေပါသည်။",
      400,
      "INVALID_PRODUCT_ID"
    );
  }

  /* REQUEST ID */

  if (
    typeof requestId !== "string" ||
    !/^[A-Za-z0-9_-]{1,100}$/.test(
      requestId
    )
  ) {
    throw new POSApiError(
      "Request ID မှားနေပါသည်။",
      400,
      "INVALID_REQUEST_ID"
    );
  }

  /* QUANTITY */

  if (
    typeof quantity !== "number" ||
    !Number.isFinite(quantity) ||
    quantity <= 0 ||
    quantity > 9999999999.99 ||
    !/^\d+(?:\.\d{1,2})?$/.test(
      String(quantity)
    )
  ) {
    throw new POSApiError(
      "ဖြည့်သွင်းမည့် ပမာဏ မှားနေပါသည်။",
      400,
      "INVALID_STOCK_QUANTITY"
    );
  }

  /* REASON */

  if (
    typeof reason !== "string" ||
    !reason.trim() ||
    reason.trim().length > 500
  ) {
    throw new POSApiError(
      "အကြောင်းအရင်း မှန်ကန်စွာ ထည့်ပေးပါ။",
      400,
      "INVALID_STOCK_REASON"
    );
  }
}

/* ========================================
   ADD INVENTORY STOCK

   POST /api/products/{id}/stock
======================================== */

export async function addInventoryStock(
  input: StockInRequest
): Promise<StockInResponse> {

  validateStockIn(input);

  const { token } =
    await getPOSSession();

  const {
    productId,
    requestId,
    quantity,
    reason,
  } = input;

  const payload = {
    requestId,

    operation: "ADD_STOCK",

    quantity,

    reason: reason.trim(),
  };

  if (process.env.NODE_ENV === "development") {
    console.log("[Inventory Stock In Request]", {
      productId,
      ...payload,
    });
  }

  /* SEND TO SPRING BOOT */

  const result: unknown =
    await springRequest(
      `/api/products/${productId}/stock`,
      token,
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify(payload),
      }
    );

  /* VALIDATE RESPONSE */

  const product = mapProduct(
    result as SpringProduct
  );

  if (product.id !== productId) {
    throw new POSApiError(
      "Stock In Product Response မကိုက်ညီပါ။",
      502,
      "PRODUCT_RESPONSE_MISMATCH"
    );
  }

  /* SUCCESS LOG */

  if (process.env.NODE_ENV === "development") {
    console.log("[Inventory Stock In Success]", {
      requestId,

      productId: product.id,

      productName: product.name,

      addedQuantity: quantity,

      totalStock: product.totalStock,

      soldQuantity: product.soldQuantity,

      remainingStock: product.remainingStock,

      stockCorrection: product.stockCorrection,
    });
  }

  return {
    success: true,

    product,

    updatedAt: new Date().toISOString(),
  };
}