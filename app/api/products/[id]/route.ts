
import { NextResponse } from "next/server";

import {
  getPOSSession,
  springRequest,
  verifyPOSOrigin,
  POSApiError,
} from "@/lib/pos/server";

type Context = {
  params: Promise<{
    id: string;
  }>;
};

const headers = {
  "Cache-Control": "no-store",
};

/* ========================================
   DELETE PRODUCT
======================================== */

export async function DELETE(
  request: Request,
  context: Context
) {
  let productId: number | null = null;

  let submitted = false;

  let stage = "NEXT_ROUTE";

  console.log("[Product Delete Route] Request received");

  try {
    /* ====================================
       VALIDATE PRODUCT ID
    ==================================== */

    const { id } = await context.params;

    productId = Number(id);

    console.log("[Product Delete Request]", {
      id,
      productId,
    });

    if (
      !/^[1-9]\d*$/.test(id) ||
      !Number.isSafeInteger(productId) ||
      productId <= 0
    ) {
      return NextResponse.json(
        {
          ok: false,
          code: "INVALID_PRODUCT_ID",
          message: "Product ID မမှန်ပါ။",
        },
        {
          status: 400,
          headers,
        }
      );
    }

    /* ====================================
       VERIFY ORIGIN
    ==================================== */

    stage = "VERIFY_ORIGIN";

    verifyPOSOrigin(request);

    /* ====================================
       AUTHENTICATION
    ==================================== */

    stage = "AUTHENTICATION";

    const { token } =
      await getPOSSession();

    /* ====================================
       SPRING BOOT DELETE
    ==================================== */

    stage = "SPRING_DELETE";

    const endpoint =
      `/api/products/${productId}`;

    console.log("[Product Delete Spring Request]", {
      endpoint,
      method: "DELETE",
      productId,
    });

    submitted = true;

    const result = await springRequest(
      endpoint,
      token,
      {
        method: "DELETE",
      }
    );

    /*
      Existing Spring Boot ProductController
      returns void.

      Expected response:
      HTTP 200 with empty body
      or HTTP 204 No Content.

      springRequest parses empty body as null.
    */

    if (result !== null) {
      throw new POSApiError(
        "Product Delete Response ကို အတည်မပြုနိုင်ပါ။",
        502,
        "INVALID_PRODUCT_DELETE_RESPONSE"
      );
    }

    /* ====================================
       SUCCESS
    ==================================== */

    console.log("[Product Delete Success]", {
      productId,
    });

    return NextResponse.json(
      {
        ok: true,

        code: "PRODUCT_DELETED",

        productId,

        message:
          "ကုန်ပစ္စည်း ဖျက်သိမ်းပြီးပါပြီ။",
      },
      {
        status: 200,
        headers,
      }
    );

  } catch (error) {

    const status =
      error instanceof POSApiError
        ? error.status
        : 500;

    const code =
      error instanceof POSApiError
        ? error.code
        : "PRODUCT_DELETE_FAILED";

    const message =
      error instanceof Error
        ? error.message
        : "ကုန်ပစ္စည်း ဖျက်သိမ်း၍ မရပါ။";

    const uncertain =
      submitted && status >= 500;

    console.error("[Product Delete Error]", {
      productId,

      stage,

      status,

      code,

      message,

      uncertain,
    });

    return NextResponse.json(
      {
        ok: false,

        code,

        message,

        stage,

        productId,

        uncertain,
      },
      {
        status,
        headers,
      }
    );
  }
}
