import { NextResponse } from "next/server";

import {
  addInventoryStock,
} from "@/lib/inventory/server";

import {
  verifyPOSOrigin,
  POSApiError,
} from "@/lib/pos/server";

import type {
  StockInRequest,
} from "@/lib/inventory/types";

export async function POST(
  request: Request
) {
  let requestId: string | null = null;

  let stage = "ORIGIN_VALIDATION";

  try {

    /* ==================================
       VALIDATE ORIGIN
    ================================== */

    verifyPOSOrigin(request);

    /* ==================================
       READ REQUEST BODY
    ================================== */

    stage = "REQUEST_BODY_VALIDATION";

    const body: unknown = await request
      .json()
      .catch(() => null);

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      throw new POSApiError(
        "Request data မှားနေပါသည်။",
        400,
        "INVALID_REQUEST_BODY"
      );
    }

    const input = body as StockInRequest;

    requestId =
      typeof input.requestId === "string"
        ? input.requestId
        : null;

    /* ==================================
       CHECK INVENTORY FUNCTION
    ================================== */

    stage = "INVENTORY_SERVICE_CHECK";

    if (
      typeof addInventoryStock !== "function"
    ) {
      throw new POSApiError(
        "lib/inventory/server.ts မှာ addInventoryStock function မတွေ့ပါ။",
        500,
        "STOCK_IN_FUNCTION_NOT_FOUND"
      );
    }

    /* ==================================
       ADD STOCK
    ================================== */

    stage = "SPRING_STOCK_IN";

    const result =
      await addInventoryStock(input);

    /* ==================================
       SUCCESS RESPONSE
    ================================== */

    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "no-store",
      },
    });

  } catch (error) {

    if (error instanceof POSApiError) {

      console.error(
        "[Inventory Stock In Error]",
        {
          requestId,

          stage,

          status: error.status,

          code: error.code,

          message: error.message,
        }
      );

      return NextResponse.json(
        {
          success: false,

          requestId,

          stage,

          code:
            error.code || "STOCK_IN_ERROR",

          message: error.message,

          uncertain:
            stage === "SPRING_STOCK_IN",
        },
        {
          status: error.status,

          headers: {
            "Cache-Control": "no-store",
          },
        }
      );
    }

    console.error(
      "[Inventory Stock In Unexpected Error]",
      {
        requestId,

        stage,

        message:
          error instanceof Error
            ? error.message
            : "Unknown error",

        error,
      }
    );

    return NextResponse.json(
      {
        success: false,

        requestId,

        stage,

        code: "INTERNAL_SERVER_ERROR",

        message:
          "Stock In လုပ်ဆောင်ရာတွင် Server Error ဖြစ်နေပါသည်။",

        uncertain:
          stage === "SPRING_STOCK_IN",
      },
      {
        status: 500,

        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }
}