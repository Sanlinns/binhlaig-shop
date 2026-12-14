import { NextResponse } from "next/server";

import {
  POSApiError,
  verifyPOSOrigin,
  loadPOSProducts,
} from "@/lib/pos/server";

import {
  purchaseRequest,
  requirePurchaseSession,
} from "@/lib/purchases/server";

/* ========================================
   CONFIGURATION
======================================== */

type Context = {
  params: Promise<{
    path: string[];
  }>;
};

const headers = {
  "Cache-Control": "private, no-store",
};

/* ========================================
   ALLOWED ENDPOINTS
======================================== */

const allowed: Record<string, RegExp[]> = {
  GET: [
    /^purchases$/,
    /^purchases\/summary$/,
    /^purchases\/[1-9]\d*$/,
    /^suppliers$/,
    /^products$/,
  ],

  POST: [
    /^purchases$/,
    /^purchases\/[1-9]\d*\/(confirm|payments|cancel)$/,
    /^suppliers$/,
  ],
};

/* ========================================
   API HANDLER
======================================== */

async function handle(
  request: Request,
  context: Context
) {
  let submitted = false;

  try {
    const method = request.method;

    const path = (
      await context.params
    ).path.join("/");

    /* ====================================
       VALIDATE ENDPOINT
    ==================================== */

    if (
      !allowed[method]?.some(
        (pattern) => pattern.test(path)
      )
    ) {
      return NextResponse.json(
        {
          message: "Endpoint not found.",
        },
        {
          status: 404,
          headers,
        }
      );
    }

    /* ====================================
       VALIDATE REQUEST ORIGIN
    ==================================== */

    if (method !== "GET") {
      verifyPOSOrigin(request);
    }

    /* ====================================
       LOAD EXISTING PRODUCTS
    ==================================== */

    if (path === "products") {
      const { token } =
        await requirePurchaseSession();

      const products =
        await loadPOSProducts(token);

      return NextResponse.json(
        products,
        { headers }
      );
    }

    /* ====================================
       QUERY PARAMETERS
    ==================================== */

    const query =
      new URL(request.url).searchParams;

    const safe = new URLSearchParams();

    const keys = [
      "page",
      "size",
      "search",
      "status",
      "paymentStatus",
      "fromDate",
      "toDate",
      "supplierId",
    ];

    for (const key of keys) {
      const value = query.get(key);

      if (value !== null) {
        safe.set(key, value);
      }
    }

    /* ====================================
       REQUEST BODY
    ==================================== */

    let body: unknown;

    if (method !== "GET") {
      const raw = await request.text();

      if (raw.length > 100_000) {
        throw new POSApiError(
          "Request too large.",
          413,
          "REQUEST_TOO_LARGE"
        );
      }

      try {
        body = JSON.parse(raw);
      } catch {
        throw new POSApiError(
          "Invalid JSON.",
          400,
          "INVALID_JSON"
        );
      }

      if (
        !body ||
        typeof body !== "object" ||
        Array.isArray(body)
      ) {
        throw new POSApiError(
          "Invalid request.",
          400,
          "INVALID_REQUEST"
        );
      }

      submitted = true;
    }

    /* ====================================
       SPRING BOOT REQUEST
    ==================================== */

    const endpoint =
      `/api/${path}` +
      (safe.size ? `?${safe}` : "");

    const data = await purchaseRequest(
      endpoint,
      method,
      body
    );

    if (data == null) {
      throw new POSApiError(
        "Purchase API returned an empty response.",
        502,
        "INVALID_PURCHASE_RESPONSE"
      );
    }

    return NextResponse.json(
      data,
      { headers }
    );

  } catch (error) {
    const status =
      error instanceof POSApiError
        ? error.status
        : 500;

    const code =
      error instanceof POSApiError
        ? error.code
        : "PURCHASE_API_ERROR";

    console.error(
      "[Purchase API Error]",
      {
        status,
        code,
        message:
          error instanceof Error
            ? error.message
            : "Unknown error",
      }
    );

    return NextResponse.json(
      {
        message:
          error instanceof POSApiError &&
          status < 500
            ? error.message
            : "ဝယ်စာရင်း API အသုံးပြု၍ မရပါ။",

        code,

        uncertain:
          submitted && status >= 500,
      },
      {
        status,
        headers,
      }
    );
  }
}

export const GET = handle;

export const POST = handle;