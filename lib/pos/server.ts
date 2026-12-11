import "server-only";

import {
  cookies,
  headers,
} from "next/headers";

import { getShopAuth } from "@/lib/auth";

import {
  readSpringAccess,
  springAccessCookie,
} from "@/lib/spring-access";

import type {
  POSProduct,
} from "./types";

/* =========================================
   TYPES
========================================= */

type SpringProduct = {
  id: number;
  sku?: string | null;
  product_name: string;
  product_price: number;
  product_quantity_amount?: number | null;
  remainingStock?: number | null;
  availableForSale?: boolean;
  barcode?: string | null;
  category?: string | null;
  unit?: string | null;
  image_path?: string | null;
};

type SpringErrorResponse = {
  status?: number;
  code?: string;
  errorCode?: string;
  message?: string;
  detail?: string;
  error?: string;
  title?: string;
  path?: string;
  timestamp?: string;
};

/* =========================================
   CONFIGURATION
========================================= */

const IS_DEVELOPMENT =
  process.env.NODE_ENV === "development";

const SPRING_REQUEST_TIMEOUT = 20_000;

/* =========================================
   POS API ERROR
========================================= */

export class POSApiError extends Error {
  constructor(
    message: string,

    public status: number,

    public code?: string,

    public details?: unknown
  ) {
    super(message);

    this.name = "POSApiError";
  }
}

/* =========================================
   SESSION VALIDATION
========================================= */

export async function getPOSSession() {
  const session =
    await getShopAuth().api.getSession({
      headers: await headers(),
    });

  if (!session) {
    throw new POSApiError(
      "အကောင့် ပြန်ဝင်ပေးပါ။",
      401,
      "SESSION_REQUIRED"
    );
  }

  const value =
    (await cookies())
      .get(springAccessCookie)?.value;

  const token =
    value &&
    readSpringAccess(
      value,
      session.session.id
    );

  if (!token) {
    throw new POSApiError(
      "Session သက်တမ်းကုန်ဆုံးပါပြီ။",
      401,
      "SESSION_EXPIRED"
    );
  }

  return {
    token,

    user: session.user,
  };
}

/* =========================================
   SPRING API BASE URL
========================================= */

export function getSpringBase() {
  const base =
    process.env.SPRING_API_BASE_URL;

  if (!base) {
    throw new POSApiError(
      "Spring API configuration မရှိပါ။",
      503,
      "SPRING_CONFIG_MISSING"
    );
  }

  return base;
}

/* =========================================
   ERROR MESSAGE HELPER
========================================= */

function readErrorMessage(
  data: SpringErrorResponse | null,
  status: number
): string {
  const messages = [
    data?.detail,

    data?.message,

    data?.error,

    data?.title,
  ];

  for (const message of messages) {
    if (
      typeof message === "string" &&
      message.trim()
    ) {
      return message.trim();
    }
  }

  switch (status) {
    case 400:
      return "ပေးပို့ထားသော အချက်အလက် မှားနေပါသည်။";

    case 401:
      return "Session သက်တမ်းကုန်ဆုံးပါပြီ။ ပြန်ဝင်ပေးပါ။";

    case 403:
      return "ဤလုပ်ဆောင်ချက်အတွက် ခွင့်ပြုချက် မရှိပါ။";

    case 404:
      return "လိုအပ်သော API သို့မဟုတ် အချက်အလက် မတွေ့ပါ။";

    case 405:
      return "Spring Boot API တွင် ဤ Method ကို အသုံးပြု၍ မရပါ။";

    case 409:
      return "ပေးပို့ထားသော အချက်အလက်နှင့် လက်ရှိ Database အခြေအနေ မကိုက်ညီပါ။";

    case 413:
      return "ပေးပို့ထားသော File Size ကျော်လွန်နေပါသည်။";

    case 415:
      return "Spring Boot API မှ Request Format ကို လက်မခံပါ။";

    case 422:
      return "အချက်အလက်များကို ပြန်လည်စစ်ဆေးပါ။";

    case 429:
      return "Request များလွန်းနေပါသည်။";

    case 500:
      return "Spring Boot Server Error ဖြစ်နေပါသည်။";

    case 502:
      return "Spring API Response မှားနေပါသည်။";

    case 503:
      return "Spring Boot API အသုံးပြု၍ မရသေးပါ။";

    case 504:
      return "Spring Boot API တုံ့ပြန်မှု ကြာမြင့်နေပါသည်။";

    default:
      return `Spring API Error: ${status}`;
  }
}

/* =========================================
   STAFF DELETE ENDPOINT CHECK
========================================= */

function isStaffDeleteRequest(
  path: string,
  method: string
): boolean {
  return (
    method === "DELETE" &&
    /^\/api\/staff\/[1-9]\d*\/?$/.test(
      path
    )
  );
}

/* =========================================
   STAFF DELETE SUCCESS TEXT

   Only allow known success messages.

   Never accept arbitrary HTML,
   unknown text or error messages.
========================================= */

function isStaffDeleteSuccessText(
  raw: string
): boolean {
  const normalized = raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.!]+$/, "");

  const successMessages = new Set([
    "ok",

    "success",

    "deleted",

    "deleted successfully",

    "staff deleted",

    "staff deleted successfully",

    "staff successfully deleted",

    "staff has been deleted",

    "staff has been deleted successfully",

    "staff removed successfully",

    "staff deleted successfully!",
  ]);

  return successMessages.has(normalized);
}

/* =========================================
   SPRING REQUEST
========================================= */

export async function springRequest(
  path: string,

  token: string,

  options: RequestInit = {}
) {
  /* ======================================
     REQUEST HEADERS
  ====================================== */

  const requestHeaders =
    new Headers(options.headers);

  requestHeaders.set(
    "Authorization",
    `Bearer ${token}`
  );

  requestHeaders.set(
    "Accept",
    "application/json"
  );

  /* ======================================
     MULTIPART SUPPORT

     FormData generates its own boundary.
  ====================================== */

  if (options.body instanceof FormData) {
    requestHeaders.delete(
      "Content-Type"
    );
  }

  /* ======================================
     REQUEST URL
  ====================================== */

  const url = new URL(
    path,
    getSpringBase()
  );

  const method =
    options.method?.toUpperCase() ||
    "GET";

  const startedAt = Date.now();

  const staffDeleteRequest =
    isStaffDeleteRequest(
      path,
      method
    );

  let response: Response;

  let raw: string;

  /* ======================================
     SEND REQUEST
  ====================================== */

  try {
    response = await fetch(url, {
      ...options,

      headers: requestHeaders,

      cache: "no-store",

      redirect: "error",

      signal: AbortSignal.timeout(
        SPRING_REQUEST_TIMEOUT
      ),
    });

    raw = await response.text();

  } catch (error) {

    const isTimeout =
      error instanceof Error &&
      (
        error.name === "TimeoutError" ||
        error.name === "AbortError"
      );

    console.error(
      "[POS Spring Connection Error]",
      {
        path,

        method,

        duration:
          Date.now() - startedAt,

        error:
          error instanceof Error
            ? error.message
            : "Unknown connection error",
      }
    );

    if (isTimeout) {
      throw new POSApiError(
        "Spring Boot API တုံ့ပြန်မှု ကြာမြင့်နေပါသည်။ လုပ်ဆောင်ချက်အခြေအနေကို ပြန်စစ်ဆေးပါ။",

        504,

        "SPRING_TIMEOUT"
      );
    }

    throw new POSApiError(
      "Spring Boot API နှင့် ချိတ်ဆက်၍ မရပါ။",

      503,

      "SPRING_CONNECTION_FAILED"
    );
  }

  /* ======================================
     RESPONSE INFORMATION
  ====================================== */

  const contentType =
    response.headers.get(
      "content-type"
    ) || "";

  const responseBody = raw.trim();

  /* ======================================
     PARSE JSON RESPONSE
  ====================================== */

  let data = null;

  let validJson = true;

  try {
    data = responseBody
      ? JSON.parse(responseBody)
      : null;

  } catch {
    validJson = false;
  }

  /* ======================================
     SPRING API ERROR RESPONSE

     Always validate HTTP errors first.
  ====================================== */

  if (!response.ok) {
    const errorData =
      data &&
      typeof data === "object" &&
      !Array.isArray(data)

        ? (data as SpringErrorResponse)

        : null;

    const message =
      readErrorMessage(
        errorData,
        response.status
      );

    const code =
      typeof errorData?.code === "string"

        ? errorData.code

        : typeof errorData?.errorCode ===
            "string"

          ? errorData.errorCode

          : `SPRING_HTTP_${response.status}`;

    /* ====================================
       ERROR DEBUG
    ==================================== */

    console.error(
      "[POS Spring API Error]",
      {
        path,

        method,

        status:
          response.status,

        statusText:
          response.statusText,

        contentType,

        code,

        message,

        timestamp:
          errorData?.timestamp,

        duration:
          Date.now() - startedAt,

        ...(IS_DEVELOPMENT
          ? {
              detail:
                errorData?.detail,

              backendMessage:
                errorData?.message,

              backendError:
                errorData?.error,
            }
          : {}),
      }
    );

    throw new POSApiError(
      message,

      response.status,

      code,

      IS_DEVELOPMENT
        ? {
            detail:
              errorData?.detail,

            error:
              errorData?.error,

            timestamp:
              errorData?.timestamp,
          }
        : undefined
    );
  }

  /* ======================================
     STAFF DELETE RESPONSE SUPPORT
  ====================================== */

  if (staffDeleteRequest) {

    /* ====================================
       204 NO CONTENT
       OR 200 EMPTY RESPONSE
    ==================================== */

    if (
      response.status === 204 ||
      (
        response.status === 200 &&
        !responseBody
      )
    ) {
      if (IS_DEVELOPMENT) {
        console.log(
          "[Staff Delete Empty Response]",
          {
            path,

            method,

            status:
              response.status,

            duration:
              Date.now() - startedAt,
          }
        );
      }

      return {
        ok: true,

        code: "STAFF_DELETED",
      };
    }

    /* ====================================
       PLAIN TEXT / JSON STRING SUCCESS

       Only for Staff DELETE endpoint.
    ==================================== */

    const textResult =
      !validJson

        ? responseBody

        : typeof data === "string"

          ? data

          : null;

    if (
      response.status === 200 &&
      textResult !== null &&
      isStaffDeleteSuccessText(
        textResult
      )
    ) {
      if (IS_DEVELOPMENT) {
        console.log(
          "[Staff Delete Text Response Accepted]",
          {
            path,

            method,

            status:
              response.status,

            contentType,

            duration:
              Date.now() - startedAt,
          }
        );
      }

      return {
        ok: true,

        code: "STAFF_DELETED",

        message: textResult,
      };
    }

    /* ====================================
       VALID JSON OBJECT RESPONSE
    ==================================== */

    if (
      response.status === 200 &&
      validJson &&
      data &&
      typeof data === "object" &&
      !Array.isArray(data)
    ) {
      if (
        data.ok === true ||
        data.success === true ||
        data.code === "STAFF_DELETED"
      ) {
        if (
          data.ok === false ||
          data.success === false
        ) {
          throw new POSApiError(
            "Staff Delete Response မကိုက်ညီပါ။",

            502,

            "INVALID_STAFF_DELETE_RESPONSE"
          );
        }

        if (IS_DEVELOPMENT) {
          console.log(
            "[Staff Delete JSON Success]",
            {
              path,

              method,

              status:
                response.status,
            }
          );
        }

        return data;
      }
    }

    /* ====================================
       UNKNOWN DELETE RESPONSE

       Do not automatically mark deleted.
    ==================================== */

    console.error(
      "[Unknown Staff Delete Response]",
      {
        path,

        method,

        status:
          response.status,

        contentType,

        validJson,

        bodyLength:
          responseBody.length,

        ...(IS_DEVELOPMENT
          ? {
              responsePreview:
                responseBody.slice(0, 200),
            }
          : {}),
      }
    );

    throw new POSApiError(
      "Staff ဖျက်သိမ်းမှု Response ကို အတည်မပြုနိုင်ပါ။ Staff List ကို Refresh လုပ်ပြီး စစ်ဆေးပါ။",

      502,

      "INVALID_STAFF_DELETE_RESPONSE"
    );
  }

  /* ======================================
     INVALID JSON RESPONSE

     Preserve strict JSON validation for:

     - POS Checkout
     - Inventory
     - Products
     - Staff Create / Update
     - Reports
     - Other APIs
  ====================================== */

  if (!validJson) {
    console.error(
      "[POS Spring Invalid Response]",
      {
        path,

        method,

        status:
          response.status,

        contentType,

        bodyLength:
          responseBody.length,

        duration:
          Date.now() - startedAt,
      }
    );

    throw new POSApiError(
      "Spring Boot API မှ JSON Response မှန်ကန်စွာ ပြန်မပေးပါ။",

      502,

      "INVALID_SPRING_RESPONSE"
    );
  }

  /* ======================================
     SUCCESS LOG
  ====================================== */

  if (IS_DEVELOPMENT) {
    console.log(
      "[POS Spring API Success]",
      {
        path,

        method,

        status:
          response.status,

        duration:
          Date.now() - startedAt,
      }
    );
  }

  return data;
}

/* =========================================
   PRODUCT IMAGE URL
========================================= */

function resolveImage(
  path?: string | null
) {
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

    const url = new URL(
      path,
      base
    );

    if (
      url.protocol !== "http:" &&
      url.protocol !== "https:"
    ) {
      return null;
    }

    if (
      url.username ||
      url.password
    ) {
      return null;
    }

    return url.toString();

  } catch {
    return null;
  }
}

/* =========================================
   LOAD POS PRODUCTS
========================================= */

export async function loadPOSProducts(
  token: string
): Promise<POSProduct[]> {
  const data: unknown =
    await springRequest(
      "/api/products",

      token
    );

  if (!Array.isArray(data)) {
    throw new POSApiError(
      "Product data format မမှန်ပါ။",

      502,

      "INVALID_PRODUCT_RESPONSE"
    );
  }

  return (data as SpringProduct[])

    .filter((product) => {
      if (
        !product ||
        typeof product !== "object"
      ) {
        return false;
      }

      const price = Number(
        product.product_price
      );

      return (
        Number.isSafeInteger(
          product.id
        ) &&

        product.id > 0 &&

        typeof product.product_name ===
          "string" &&

        product.product_price != null &&

        Number.isFinite(price) &&

        price >= 0
      );
    })

    .map((product) => {

      /* ==================================
         DECIMAL STOCK SUPPORT
      ================================== */

      const rawStock = Number(
        product.remainingStock ??

        product.product_quantity_amount ??

        0
      );

      const stock =
        Number.isFinite(rawStock)

          ? Math.max(0, rawStock)

          : 0;

      return {
        id:
          product.id,

        name:
          product.product_name,

        sku:
          product.sku ?? "",

        barcode:
          product.barcode ?? "",

        category:
          product.category?.trim() ||
          "OTHER",

        unit:
          product.unit?.trim() || "",

        price:
          Number(
            product.product_price
          ),

        stock,

        available:
          product.availableForSale !==
          false,

        image:
          resolveImage(
            product.image_path
          ),
      };
    });
}

/* =========================================
   REQUEST ORIGIN VALIDATION
========================================= */

export function verifyPOSOrigin(
  request: Request
) {
  const origin =
    process.env.SHOP_APP_ORIGIN;

  if (!origin) {
    throw new POSApiError(
      "SHOP_APP_ORIGIN မသတ်မှတ်ရသေးပါ။",

      503,

      "ORIGIN_CONFIG_MISSING"
    );
  }

  let expectedOrigin: string;

  try {
    expectedOrigin =
      new URL(origin).origin;

  } catch {
    throw new POSApiError(
      "SHOP_APP_ORIGIN မှားနေပါသည်။",

      503,

      "INVALID_ORIGIN_CONFIG"
    );
  }

  const requestOrigin =
    request.headers.get("origin");

  if (
    requestOrigin !== expectedOrigin
  ) {
    throw new POSApiError(
      "Invalid request origin.",

      403,

      "INVALID_REQUEST_ORIGIN"
    );
  }
}