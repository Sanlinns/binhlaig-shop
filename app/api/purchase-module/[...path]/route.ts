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
   TYPES
======================================== */

type Context = {
  params: Promise<{
    path: string[];
  }>;
};

type JsonObject = Record<string, unknown>;

/* ========================================
   CONFIGURATION
======================================== */

const headers = {
  "Cache-Control": "private, no-store",
};

const allowed: Record<string, RegExp[]> = {
  GET: [
    /^purchases$/,
    /^purchases\/summary$/,
    /^purchases\/[1-9]\d*$/,
    /^purchases\/[1-9]\d*\/payments$/,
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
   JSON OBJECT HELPER
======================================== */

function asObject(
  value: unknown
): JsonObject | null {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return null;
  }

  return value as JsonObject;
}

/* ========================================
   READ FIELD
======================================== */

function pick(
  source: JsonObject,
  keys: string[]
): unknown {
  for (const key of keys) {
    const value = source[key];

    if (
      value !== undefined &&
      value !== null
    ) {
      return value;
    }
  }

  return undefined;
}

/* ========================================
   READ MONEY VALUE

   Supports number and decimal string.
   Missing values remain null.
======================================== */

function readAmount(
  value: unknown
): number | null {
  if (typeof value === "string") {
    const text = value.trim();

    if (
      !/^-?\d+(?:\.\d+)?$/.test(text)
    ) {
      return null;
    }

    value = Number(text);
  }

  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    Math.abs(value) > Number.MAX_SAFE_INTEGER
  ) {
    return null;
  }

  return value;
}

/* ========================================
   READ INTEGER
======================================== */

function readInteger(
  value: unknown
): number | null {
  const amount = readAmount(value);

  if (
    amount === null ||
    !Number.isSafeInteger(amount) ||
    amount < 0
  ) {
    return null;
  }

  return amount;
}

/* ========================================
   READ DATE
======================================== */

function readDate(
  value: unknown
): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const text = value.trim();

  const date =
    /^\d{4}-\d{2}-\d{2}$/.test(text)
      ? text
      : /^\d{4}-\d{2}-\d{2}T/.test(text)
        ? text.slice(0, 10)
        : null;

  if (!date) {
    return null;
  }

  const timestamp = Date.parse(date);

  if (
    !Number.isFinite(timestamp) ||
    new Date(timestamp)
      .toISOString()
      .slice(0, 10) !== date
  ) {
    return null;
  }

  return date;
}

/* ========================================
   UNWRAP API RESPONSE

   Supports:
   { data: {...} }
   { result: {...} }
   { ... }
======================================== */

function unwrap(
  value: unknown
): unknown {
  let current = value;

  for (let index = 0; index < 3; index++) {
    const source = asObject(current);

    if (!source) {
      break;
    }

    const wrapped = pick(
      source,
      ["data", "result"]
    );

    if (
      wrapped === undefined ||
      typeof wrapped !== "object"
    ) {
      break;
    }

    current = wrapped;
  }

  return current;
}

/* ========================================
   PURCHASE SUMMARY NORMALIZATION
======================================== */

function normalizeSummary(
  value: unknown
) {
  const raw = asObject(
    unwrap(value)
  );

  if (!raw) {
    throw new POSApiError(
      "Purchase Summary Response မမှန်ပါ။",
      502,
      "INVALID_PURCHASE_SUMMARY"
    );
  }

  const source =
    asObject(raw.summary) ?? raw;

  /* ======================================
     TODAY PURCHASE TOTAL
  ====================================== */

  const todayPurchaseTotal = readAmount(
    pick(source, [
      "todayPurchaseTotal",
      "todayTotal",
      "todayPurchaseAmount",
    ])
  );

  /* ======================================
     MONTH PURCHASE TOTAL
  ====================================== */

  const monthPurchaseTotal = readAmount(
    pick(source, [
      "monthPurchaseTotal",
      "monthlyPurchaseTotal",
      "monthlyTotal",
      "monthTotal",
    ])
  );

  /* ======================================
     PAID AMOUNT
  ====================================== */

  const paidAmount = readAmount(
    pick(source, [
      "paidAmount",
      "totalPaidAmount",
      "totalPaid",
    ])
  );

  /* ======================================
     OUTSTANDING AMOUNT
  ====================================== */

  const outstandingAmount = readAmount(
    pick(source, [
      "outstandingAmount",
      "totalOutstandingAmount",
      "totalOutstanding",
    ])
  );

  /* ======================================
     WEEKLY PURCHASE DATA
  ====================================== */

  const weeklyKeys = [
    "lastSevenDays",
    "last7Days",
    "sevenDayPurchases",
    "weeklyPurchases",
    "weeklyPurchaseTotals",
    "weekly",
  ];

  const weeklyData =
    pick(source, weeklyKeys) ??
    pick(raw, weeklyKeys);

  let invalidWeeklyRows = 0;

  const lastSevenDays = Array.isArray(
    weeklyData
  )
    ? weeklyData.flatMap((value) => {
        const item = asObject(value);

        if (!item) {
          invalidWeeklyRows++;
          return [];
        }

        /* ================================
           NORMALIZE DATE
        ================================ */

        const date = readDate(
          pick(item, [
            "date",
            "day",
            "dateKey",
            "purchaseDate",
            "reportDate",
          ])
        );

        /* ================================
           NORMALIZE TOTAL
        ================================ */

        const total = readAmount(
          pick(item, [
            "total",
            "amount",
            "totalAmount",
            "purchaseTotal",
            "purchaseAmount",
            "totalPurchaseAmount",
            "grandTotal",
            "dailyTotal",
          ])
        );

        if (date === null || total === null) {
          invalidWeeklyRows++;

          return [];
        }

        return [
          {
            date,
            total,
          },
        ];
      })
    : [];

  lastSevenDays.sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  /* ======================================
     API CONTRACT VALIDATION
  ====================================== */

  const missingFields: string[] = [];

  if (todayPurchaseTotal === null) {
    missingFields.push("todayPurchaseTotal");
  }

  if (monthPurchaseTotal === null) {
    missingFields.push("monthPurchaseTotal");
  }

  if (paidAmount === null) {
    missingFields.push("paidAmount");
  }

  if (outstandingAmount === null) {
    missingFields.push("outstandingAmount");
  }

  if (
    !Array.isArray(weeklyData) ||
    invalidWeeklyRows > 0
  ) {
    missingFields.push("lastSevenDays");
  }

  const warning = missingFields.length
    ? `Purchase API မှ အချက်အလက် မပြည့်စုံပါ: ${missingFields.join(", ")}`
    : null;

  /* ======================================
     DEVELOPMENT DEBUG
  ====================================== */

  if (
    process.env.NODE_ENV === "development"
  ) {
    console.log(
      "[Purchase Summary Mapping]",
      {
        responseKeys: Object.keys(raw),

        summaryKeys: Object.keys(source),

        weeklyItemKeys: Array.isArray(weeklyData)
          ? Object.keys(
              asObject(weeklyData[0]) ?? {}
            )
          : [],

        todayPurchaseTotal,
        monthPurchaseTotal,
        paidAmount,
        outstandingAmount,

        weeklyCount: lastSevenDays.length,

        invalidWeeklyRows,

        missingFields,
      }
    );
  }

  return {
    ...source,

    todayPurchaseTotal,
    monthPurchaseTotal,
    paidAmount,
    outstandingAmount,

    lastSevenDays,

    warning,

    missingFields,
  };
}

/* ========================================
   PURCHASE ROW NORMALIZATION
======================================== */

function normalizePurchase(
  value: unknown
) {
  const item = asObject(value);

  if (!item) {
    throw new POSApiError(
      "Purchase Item Response မမှန်ပါ။",
      502,
      "INVALID_PURCHASE_ITEM"
    );
  }

  const supplier = asObject(
    item.supplier
  );

  const id = readInteger(item.id);

  if (id === null || id <= 0) {
    throw new POSApiError(
      "Purchase ID မမှန်ပါ။",
      502,
      "INVALID_PURCHASE_ID"
    );
  }

  return {
    ...item,

    id,

    purchaseNo:
      pick(item, [
        "purchaseNo",
        "purchaseNumber",
        "referenceNo",
      ]) ?? null,

    purchaseDate: readDate(
      pick(item, [
        "purchaseDate",
        "date",
      ])
    ),

    supplierNameSnapshot:
      pick(item, [
        "supplierNameSnapshot",
        "supplierName",
      ]) ??
      supplier?.name ??
      (
        typeof item.supplier === "string"
          ? item.supplier
          : null
      ),

    subtotal: readAmount(
      pick(item, [
        "subtotal",
        "subTotal",
      ])
    ),

    transportCost: readAmount(
      item.transportCost
    ),

    discountAmount: readAmount(
      item.discountAmount
    ),

    otherCost: readAmount(
      item.otherCost
    ),

    grandTotal: readAmount(
      pick(item, [
        "grandTotal",
        "totalAmount",
        "total",
      ])
    ),

    paidAmount: readAmount(
      pick(item, [
        "paidAmount",
        "totalPaid",
      ])
    ),

    outstandingAmount: readAmount(
      pick(item, [
        "outstandingAmount",
        "remainingAmount",
        "balance",
      ])
    ),

    status:
      item.status ?? null,

    paymentStatus:
      item.paymentStatus ?? null,

    currency:
      item.currency ?? null,
  };
}

/* ========================================
   PURCHASE LIST NORMALIZATION
======================================== */

function normalizePurchaseList(
  value: unknown
) {
  const data = unwrap(value);

  const source = asObject(data);

  if (!source) {
    throw new POSApiError(
      "Purchase List Response မမှန်ပါ။",
      502,
      "INVALID_PURCHASE_LIST"
    );
  }

  /* ======================================
     READ PURCHASE ITEMS
  ====================================== */

  const rows = pick(source, [
    "content",
    "items",
    "purchases",
    "records",
  ]);

  if (!Array.isArray(rows)) {
    throw new POSApiError(
      "Purchase List မှ content အချက်အလက် မပါရှိပါ။",
      502,
      "PURCHASE_CONTENT_MISSING"
    );
  }

  const pagination =
    asObject(source.pagination) ??
    asObject(source.page) ??
    source;

  const totalElements = readInteger(
    pick(pagination, [
      "totalElements",
      "totalCount",
      "totalRecords",
    ])
  );

  let totalPages = readInteger(
    pick(pagination, [
      "totalPages",
      "pageCount",
    ])
  );

  const size = readInteger(
    pick(pagination, [
      "size",
      "pageSize",
      "limit",
    ])
  );

  if (
    totalPages === null &&
    totalElements !== null &&
    size !== null &&
    size > 0
  ) {
    totalPages = Math.ceil(
      totalElements / size
    );
  }

  if (
    totalElements === null ||
    totalPages === null
  ) {
    throw new POSApiError(
      "Purchase Pagination အချက်အလက် မပြည့်စုံပါ။",
      502,
      "INVALID_PURCHASE_PAGINATION"
    );
  }

  const content = rows.map(
    normalizePurchase
  );

  if (
    process.env.NODE_ENV === "development"
  ) {
    console.log(
      "[Purchase List Mapping]",
      {
        responseKeys: Object.keys(source),

        rowKeys: Object.keys(
          asObject(rows[0]) ?? {}
        ),

        count: content.length,

        totalElements,

        totalPages,
      }
    );
  }

  return {
    ...source,

    content,

    totalElements,

    totalPages,
  };
}

/* ========================================
   API HANDLER
======================================== */

async function handle(
  request: Request,
  context: Context
) {
  let submitted = false;

  let endpoint = "";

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
          ok: false,

          code: "ENDPOINT_NOT_FOUND",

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
       LOAD EXISTING POS PRODUCTS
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

      if (!asObject(body)) {
        throw new POSApiError(
          "Invalid request.",
          400,
          "INVALID_REQUEST"
        );
      }
    }

    /* ====================================
       BUILD SPRING BOOT ENDPOINT
    ==================================== */

    const queryString = safe.toString();

    endpoint =
      `/api/${path}` +
      (
        queryString
          ? `?${queryString}`
          : ""
      );

    /* ====================================
       SEND REQUEST TO SPRING BOOT
    ==================================== */

    submitted = method !== "GET";

    const data = await purchaseRequest(
      endpoint,
      method,
      body
    );

    if (data === null || data === undefined) {
      throw new POSApiError(
        "Purchase API returned an empty response.",
        502,
        "INVALID_PURCHASE_RESPONSE"
      );
    }

    /* ====================================
       PURCHASE SUMMARY RESPONSE
    ==================================== */

    if (
      method === "GET" &&
      path === "purchases/summary"
    ) {
      const normalized =
        normalizeSummary(data);

      return NextResponse.json(
        normalized,
        { headers }
      );
    }

    /* ====================================
       PURCHASE LIST RESPONSE
    ==================================== */

    if (
      method === "GET" &&
      path === "purchases"
    ) {
      const normalized =
        normalizePurchaseList(data);

      return NextResponse.json(
        normalized,
        { headers }
      );
    }

    /* ====================================
       OTHER API RESPONSES

       Preserve existing response contracts.
    ==================================== */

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

    const message =
      error instanceof Error
        ? error.message
        : "Unknown error";

    /* ====================================
       ERROR LOG
    ==================================== */

    console.error(
      "[Purchase API Error]",
      {
        endpoint,

        method: request.method,

        status,

        code,

        message,
      }
    );

    /* ====================================
       ERROR RESPONSE
    ==================================== */

    return NextResponse.json(
      {
        ok: false,

        message:
          error instanceof POSApiError &&
          (
            status < 500 ||
            process.env.NODE_ENV === "development"
          )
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

/* ========================================
   EXPORT ROUTE HANDLERS
======================================== */

export const GET = handle;

export const POST = handle;