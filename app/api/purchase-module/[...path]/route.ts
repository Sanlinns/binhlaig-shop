
import { connection, NextResponse } from "next/server";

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

type WeeklyPurchasePoint = {
  date: string;
  total: number;
  currency: string;
};

type PurchaseOperation =
  | "CREATE"
  | "UPDATE"
  | "CONFIRM"
  | "PAYMENT"
  | "CANCEL"
  | "OPENING_COST"
  | "CONVERSION"
  | "RETURN"
  | "REVERSE"
  | "REFUND";

/* ========================================
   CONFIGURATION
======================================== */

const IS_DEVELOPMENT =
  process.env.NODE_ENV === "development";

const MAX_REQUEST_SIZE = 100_000;

const MAX_PAGE_SIZE = 100;

const MAX_MONEY_MINOR =
  999_999_999_999_999;

const headers = {
  "Cache-Control": "private, no-store",
};

const PURCHASE_STATUSES = [
  "DRAFT",
  "CONFIRMED",
  "CANCELLED",
  "PARTIALLY_RETURNED",
  "RETURNED",
];

const PAYMENT_STATUSES = [
  "UNPAID",
  "PARTIAL",
  "PAID",
];

const PAYMENT_METHODS = [
  "CASH",
  "MOBILE_PAY",
  "BANK_TRANSFER",
];

const PURCHASE_OPERATIONS: PurchaseOperation[] = [
  "CREATE",
  "UPDATE",
  "CONFIRM",
  "PAYMENT",
  "CANCEL",
  "OPENING_COST",
  "CONVERSION",
  "RETURN",
  "REVERSE",
  "REFUND",
];

/* ========================================
   ENDPOINT ALLOWLIST
======================================== */

const allowed: Record<string, RegExp[]> = {
  GET: [
    /^purchases$/,

    /^purchases\/summary$/,

    /^purchases\/[1-9]\d*$/,

    /^purchases\/[1-9]\d*\/payments$/,

    /^purchases\/reports\/(daily|monthly|outstanding)$/,

    /^purchases\/requests\/[A-Z_]+\/[a-fA-F0-9-]{36}$/,

    /^suppliers$/,

    /^products$/,
  ],

  POST: [
    /^purchases$/,

    /^purchases\/[1-9]\d*\/(confirm|payments|cancel|returns|reverse|refunds)$/,

    /^suppliers$/,
  ],

  PUT: [
    /^purchases\/[1-9]\d*$/,

    /^purchases\/products\/[1-9]\d*\/(opening-cost|conversions)$/,
  ],
};

/* ========================================
   JSON RESPONSE
======================================== */

function json(
  data: unknown,
  status = 200
) {
  return NextResponse.json(data, {
    status,
    headers,
  });
}

/* ========================================
   API ERROR
======================================== */

function fail(
  message: string,
  status = 400,
  code = "INVALID_PURCHASE_REQUEST"
): never {
  throw new POSApiError(
    message,
    status,
    code
  );
}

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
   READ STRING
======================================== */

function readString(
  value: unknown
): string | null {
  return (
    typeof value === "string" &&
    value.trim()
  )
    ? value.trim()
    : null;
}

/* ========================================
   READ MONEY

   Missing values remain null.
   Never silently replace with zero.
======================================== */

function readAmount(
  value: unknown
): number | null {
  if (typeof value === "string") {
    const text = value.trim();

    if (!/^-?\d+(?:\.\d+)?$/.test(text)) {
      return null;
    }

    value = Number(text);
  }

  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    Math.abs(value) >
      Number.MAX_SAFE_INTEGER
  ) {
    return null;
  }

  return value;
}

function readNonNegativeAmount(
  value: unknown
): number | null {
  const amount = readAmount(value);

  return (
    amount !== null &&
    amount >= 0
  )
    ? amount
    : null;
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
   POSITIVE ID
======================================== */

function validPositiveId(
  value: unknown
): boolean {
  if (
    typeof value === "string" &&
    !/^[1-9]\d*$/.test(value)
  ) {
    return false;
  }

  const id = readInteger(value);

  return id !== null && id > 0;
}

/* ========================================
   READ CURRENCY
======================================== */

function readCurrency(
  value: unknown
): string | null {
  if (
    typeof value !== "string" ||
    !/^[A-Z]{3}$/.test(value)
  ) {
    return null;
  }

  return value;
}

/* ========================================
   READ TIMEZONE
======================================== */

function readTimezone(
  value: unknown
): string | null {
  const timezone = readString(value);

  if (!timezone) return null;

  try {
    new Intl.DateTimeFormat(
      "en-US",
      {
        timeZone: timezone,
      }
    );

    return timezone;
  } catch {
    return null;
  }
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

  const timestamp = Date.parse(
    `${date}T00:00:00Z`
  );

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
   REQUEST ID VALIDATION
======================================== */

function validRequestId(
  value: unknown
): value is string {
  return (
    typeof value === "string" &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
      .test(value)
  );
}

/* ========================================
   UNWRAP API RESPONSE
======================================== */

function unwrap(
  value: unknown
): unknown {
  let current = value;

  for (
    let index = 0;
    index < 3;
    index++
  ) {
    const source = asObject(current);

    if (!source) break;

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
   WEEKLY CURRENCY NORMALIZATION

   Spring Boot returns one row per
   date and currency.

   Never add MMK, JPY, USD or THB
   together.
======================================== */

function normalizeWeekly(
  value: unknown,
  currency: string | null
) {
  const rows: WeeklyPurchasePoint[] = [];

  let invalidRows = 0;

  let duplicateRows = 0;

  const seen = new Set<string>();

  if (!Array.isArray(value)) {
    return {
      rows,
      invalidRows: 1,
      duplicateRows,
    };
  }

  for (const valueItem of value) {
    const item = asObject(valueItem);

    if (!item) {
      invalidRows++;
      continue;
    }

    const rowCurrency =
      readCurrency(item.currency);

    /*
     * Current Backend always provides
     * currency for each weekly row.
     *
     * Do not guess missing currencies.
     */

    if (!rowCurrency) {
      invalidRows++;
      continue;
    }

    if (
      !currency ||
      rowCurrency !== currency
    ) {
      continue;
    }

    const date = readDate(
      pick(item, [
        "date",
        "day",
        "dateKey",
        "purchaseDate",
        "reportDate",
      ])
    );

    const total =
      readNonNegativeAmount(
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

    if (
      date === null ||
      total === null
    ) {
      invalidRows++;
      continue;
    }

    const key =
      `${date}:${rowCurrency}`;

    if (seen.has(key)) {
      duplicateRows++;
      continue;
    }

    seen.add(key);

    rows.push({
      date,
      total,
      currency: rowCurrency,
    });
  }

  rows.sort(
    (a, b) =>
      a.date.localeCompare(b.date)
  );

  return {
    rows,
    invalidRows,
    duplicateRows,
  };
}

/* ========================================
   VERIFY SEVEN CONSECUTIVE DAYS
======================================== */

function validWeeklySeries(
  rows: WeeklyPurchasePoint[]
): boolean {
  if (rows.length !== 7) {
    return false;
  }

  for (
    let index = 1;
    index < rows.length;
    index++
  ) {
    const previous =
      Date.parse(rows[index - 1].date);

    const current =
      Date.parse(rows[index].date);

    if (
      current - previous !== 86_400_000
    ) {
      return false;
    }
  }

  return true;
}

/* ========================================
   SUMMARY NORMALIZATION
======================================== */

function normalizeSummary(
  value: unknown
) {
  const raw = asObject(
    unwrap(value)
  );

  if (!raw) {
    fail(
      "Purchase Summary Response မမှန်ပါ။",
      502,
      "INVALID_PURCHASE_SUMMARY"
    );
  }

  const source =
    asObject(raw.summary) ?? raw;

  const currency =
    readCurrency(source.currency) ??
    readCurrency(raw.currency);

  const timezone =
    readTimezone(source.timezone) ??
    readTimezone(raw.timezone);

  /* ======================================
     BACKEND SCALAR VALUES

     Spring already calculates these
     in the current shop currency.
  ====================================== */

  const todayPurchaseTotal =
    readNonNegativeAmount(
      pick(source, [
        "todayPurchaseTotal",
        "todayTotal",
        "todayPurchaseAmount",
      ])
    );

  const monthPurchaseTotal =
    readNonNegativeAmount(
      pick(source, [
        "monthPurchaseTotal",
        "monthlyPurchaseTotal",
        "monthlyTotal",
        "monthTotal",
      ])
    );

  const paidAmount =
    readNonNegativeAmount(
      pick(source, [
        "paidAmount",
        "totalPaidAmount",
        "totalPaid",
      ])
    );

  const outstandingAmount =
    readNonNegativeAmount(
      pick(source, [
        "outstandingAmount",
        "totalOutstandingAmount",
        "totalOutstanding",
      ])
    );

  /* ======================================
     WEEKLY DATA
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

  const weekly = normalizeWeekly(
    weeklyData,
    currency
  );

  const weeklyValid =
    currency !== null &&
    weekly.invalidRows === 0 &&
    weekly.duplicateRows === 0 &&
    validWeeklySeries(weekly.rows);

  /*
   * Fail closed for an incomplete chart.
   * Do not render incomplete data as
   * a valid seven-day report.
   */

  const lastSevenDays =
    weeklyValid
      ? weekly.rows
      : [];

  /* ======================================
     MISSING FIELD VALIDATION
  ====================================== */

  const missingFields: string[] = [];

  if (!currency) {
    missingFields.push("currency");
  }

  if (!timezone) {
    missingFields.push("timezone");
  }

  if (todayPurchaseTotal === null) {
    missingFields.push(
      "todayPurchaseTotal"
    );
  }

  if (monthPurchaseTotal === null) {
    missingFields.push(
      "monthPurchaseTotal"
    );
  }

  if (paidAmount === null) {
    missingFields.push("paidAmount");
  }

  if (outstandingAmount === null) {
    missingFields.push(
      "outstandingAmount"
    );
  }

  if (!weeklyValid) {
    missingFields.push(
      "lastSevenDays"
    );
  }

  const warning =
    missingFields.length > 0
      ? `Purchase API မှ အချက်အလက် မပြည့်စုံပါ: ${missingFields.join(", ")}`
      : null;

  /* ======================================
     DEVELOPMENT DEBUG
  ====================================== */

  if (IS_DEVELOPMENT) {
    console.debug(
      "[Purchase Summary Mapping]",
      {
        currency,

        timezone,

        todayPurchaseTotal,

        monthPurchaseTotal,

        paidAmount,

        outstandingAmount,

        weeklyCount:
          lastSevenDays.length,

        invalidWeeklyRows:
          weekly.invalidRows,

        duplicateWeeklyRows:
          weekly.duplicateRows,

        missingFields,
      }
    );
  }

  /* ======================================
     NORMALIZED RESPONSE

     Preserve additional Backend fields:
     totals, cashPaid, recentPurchases,
     topProducts, outstandingSuppliers,
     returnedPurchaseValue,
     supplierRefunds and returnsEnabled.
  ====================================== */

  return {
    ...source,

    currency,

    timezone,

    fromDate: readDate(source.fromDate),

    toDate: readDate(source.toDate),

    todayPurchaseTotal:
      currency ? todayPurchaseTotal : null,

    monthPurchaseTotal:
      currency ? monthPurchaseTotal : null,

    paidAmount:
      currency ? paidAmount : null,

    outstandingAmount:
      currency ? outstandingAmount : null,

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
    fail(
      "Purchase Item Response မမှန်ပါ။",
      502,
      "INVALID_PURCHASE_ITEM"
    );
  }

  const id = readInteger(item.id);

  if (id === null || id <= 0) {
    fail(
      "Purchase ID မမှန်ပါ။",
      502,
      "INVALID_PURCHASE_ID"
    );
  }

  const supplier =
    asObject(item.supplier);

  return {
    ...item,

    id,

    purchaseNo: readString(
      pick(item, [
        "purchaseNo",
        "purchaseNumber",
        "referenceNo",
      ])
    ),

    purchaseDate: readDate(
      pick(item, [
        "purchaseDate",
        "date",
      ])
    ),

    supplierId:
      readInteger(item.supplierId),

    supplierNameSnapshot:
      readString(
        pick(item, [
          "supplierNameSnapshot",
          "supplierName",
        ])
      ) ??
      readString(supplier?.name) ??
      readString(item.supplier),

    currency:
      readCurrency(item.currency),

    subtotal: readAmount(
      pick(item, [
        "subtotal",
        "subTotal",
      ])
    ),

    transportCost:
      readAmount(item.transportCost),

    discountAmount:
      readAmount(item.discountAmount),

    otherCost:
      readAmount(item.otherCost),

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

    returnedAmount:
      readAmount(item.returnedAmount),

    refundedAmount:
      readAmount(item.refundedAmount),

    refundDueAmount:
      readAmount(item.refundDueAmount),

    status:
      readString(item.status),

    paymentStatus:
      readString(item.paymentStatus),

    version:
      readInteger(item.version),
  };
}

/* ========================================
   PURCHASE LIST NORMALIZATION
======================================== */

function normalizePurchaseList(
  value: unknown
) {
  const source = asObject(
    unwrap(value)
  );

  if (!source) {
    fail(
      "Purchase List Response မမှန်ပါ။",
      502,
      "INVALID_PURCHASE_LIST"
    );
  }

  const rows = pick(source, [
    "content",
    "items",
    "purchases",
    "records",
  ]);

  if (!Array.isArray(rows)) {
    fail(
      "Purchase List မှ content အချက်အလက် မပါရှိပါ။",
      502,
      "PURCHASE_CONTENT_MISSING"
    );
  }

  const pagination =
    asObject(source.pagination) ??
    asObject(source.page) ??
    source;

  const totalElements =
    readInteger(
      pick(pagination, [
        "totalElements",
        "totalCount",
        "totalRecords",
      ])
    );

  let totalPages =
    readInteger(
      pick(pagination, [
        "totalPages",
        "pageCount",
      ])
    );

  const size =
    readInteger(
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
    fail(
      "Purchase Pagination အချက်အလက် မပြည့်စုံပါ။",
      502,
      "INVALID_PURCHASE_PAGINATION"
    );
  }

  const content = rows.map(
    normalizePurchase
  );

  return {
    ...source,

    content,

    totalElements,

    totalPages,
  };
}

/* ========================================
   PURCHASE DETAIL NORMALIZATION
======================================== */

function normalizePurchaseDetail(
  value: unknown,
  expectedId: number
) {
  const detail =
    normalizePurchase(
      unwrap(value)
    );

  if (detail.id !== expectedId) {
    fail(
      "Purchase Detail ID မကိုက်ညီပါ။",
      502,
      "PURCHASE_DETAIL_MISMATCH"
    );
  }

  return detail;
}

/* ========================================
   PAYMENT HISTORY NORMALIZATION
======================================== */

function normalizePaymentHistory(
  value: unknown
) {
  const raw = unwrap(value);

  if (!Array.isArray(raw)) {
    fail(
      "Payment History Response မမှန်ပါ။",
      502,
      "INVALID_PAYMENT_HISTORY"
    );
  }

  return raw.map((valueItem) => {
    const item = asObject(valueItem);

    if (!item) {
      fail(
        "Payment Row မမှန်ပါ။",
        502,
        "INVALID_PAYMENT_ROW"
      );
    }

    const id = readInteger(item.id);

    const amount =
      readNonNegativeAmount(
        item.amount
      );

    const paymentMethod =
      readString(
        item.paymentMethod
      );

    if (
      id === null ||
      id <= 0 ||
      amount === null ||
      amount <= 0 ||
      !paymentMethod ||
      !PAYMENT_METHODS.includes(
        paymentMethod
      )
    ) {
      fail(
        "Payment Data မမှန်ပါ။",
        502,
        "INVALID_PAYMENT_DATA"
      );
    }

    return {
      ...item,

      id,

      purchaseId:
        readInteger(item.purchaseId),

      amount,

      paymentMethod,

      paymentDate:
        readDate(item.paymentDate),

      paymentReference:
        readString(item.paymentReference),

      note:
        readString(item.note),
    };
  });
}

/* ========================================
   REPORT RESPONSE

   Preserve each currency independently.
======================================== */

function normalizeReport(
  value: unknown
) {
  const raw = unwrap(value);

  if (!Array.isArray(raw)) {
    fail(
      "Purchase Report Response မမှန်ပါ။",
      502,
      "INVALID_PURCHASE_REPORT"
    );
  }

  return raw.map((valueItem) => {
    const row = asObject(valueItem);

    if (!row) {
      fail(
        "Purchase Report Row မမှန်ပါ။",
        502,
        "INVALID_PURCHASE_REPORT_ROW"
      );
    }

    const currency =
      readCurrency(row.currency);

    if (!currency) {
      fail(
        "Purchase Report Currency မပါရှိပါ။",
        502,
        "INVALID_REPORT_CURRENCY"
      );
    }

    return {
      ...row,

      currency,
    };
  });
}

/* ========================================
   PATH VALIDATION
======================================== */

function validatePath(
  segments: string[],
  method: string
): string {
  if (
    !Array.isArray(segments) ||
    segments.length === 0 ||
    segments.some(
      (segment) =>
        typeof segment !== "string" ||
        !segment ||
        !/^[A-Za-z0-9_-]+$/.test(segment)
    )
  ) {
    fail(
      "API Path မမှန်ပါ။",
      400,
      "INVALID_ENDPOINT_PATH"
    );
  }

  const path = segments.join("/");

  if (
    !allowed[method]?.some(
      (pattern) =>
        pattern.test(path)
    )
  ) {
    fail(
      "Endpoint not found.",
      404,
      "ENDPOINT_NOT_FOUND"
    );
  }

  /* ======================================
     PURCHASE ID / PRODUCT ID
  ====================================== */

  if (
    segments[0] === "purchases" &&
    segments[1] &&
    /^\d+$/.test(segments[1]) &&
    !validPositiveId(segments[1])
  ) {
    fail(
      "Purchase ID မှားနေပါသည်။",
      400,
      "INVALID_PURCHASE_ID"
    );
  }

  if (
    segments[0] === "purchases" &&
    segments[1] === "products" &&
    !validPositiveId(segments[2])
  ) {
    fail(
      "Product ID မှားနေပါသည်။",
      400,
      "INVALID_PRODUCT_ID"
    );
  }

  /* ======================================
     REQUEST STATUS RECOVERY

     Exact Spring Boot operation names.
  ====================================== */

  if (
    segments[0] === "purchases" &&
    segments[1] === "requests"
  ) {
    const operation =
      segments[2] as PurchaseOperation;

    if (
      !PURCHASE_OPERATIONS.includes(
        operation
      )
    ) {
      fail(
        "Purchase Operation မှားနေပါသည်။",
        400,
        "INVALID_PURCHASE_OPERATION"
      );
    }

    if (
      !validRequestId(segments[3])
    ) {
      fail(
        "Request ID မှားနေပါသည်။",
        400,
        "INVALID_REQUEST_ID"
      );
    }
  }

  return path;
}

/* ========================================
   QUERY PARAMETER VALIDATION
======================================== */

function buildSafeQuery(
  request: Request,
  path: string,
  method: string
): URLSearchParams {
  const query =
    new URL(request.url).searchParams;

  const safe = new URLSearchParams();

  if (method !== "GET") {
    return safe;
  }

  let keys: string[] = [];

  if (path === "purchases") {
    keys = [
      "page",
      "size",
      "search",
      "status",
      "paymentStatus",
      "fromDate",
      "toDate",
      "supplierId",
    ];
  } else if (
    path === "purchases/summary" ||
    path === "purchases/reports/daily" ||
    path === "purchases/reports/monthly"
  ) {
    keys = [
      "fromDate",
      "toDate",
    ];
  } else if (path === "suppliers") {
    keys = [
      "page",
      "size",
      "search",
      "status",
    ];
  }

  for (const key of keys) {
    const values = query.getAll(key);

    if (values.length > 1) {
      fail(
        `${key} parameter ထပ်နေပါသည်။`,
        400,
        "DUPLICATE_QUERY_PARAMETER"
      );
    }

    const value =
      values[0]?.trim();

    if (!value) continue;

    switch (key) {
      case "page": {
        const page = Number(value);

        if (
          !/^\d+$/.test(value) ||
          !Number.isSafeInteger(page) ||
          page < 0 ||
          page > 2_147_483_647
        ) {
          fail(
            "Page number မှားနေပါသည်။",
            400,
            "INVALID_PAGE"
          );
        }

        break;
      }

      case "size": {
        const size = Number(value);

        if (
          !/^\d+$/.test(value) ||
          !Number.isSafeInteger(size) ||
          size < 1 ||
          size > MAX_PAGE_SIZE
        ) {
          fail(
            "Page size မှားနေပါသည်။",
            400,
            "INVALID_PAGE_SIZE"
          );
        }

        break;
      }

      case "search": {
        if (value.length > 255) {
          fail(
            "Search စာသား ရှည်လွန်းပါသည်။",
            400,
            "INVALID_SEARCH"
          );
        }

        break;
      }

      case "status": {
        const statuses =
          path === "suppliers"
            ? ["ACTIVE", "INACTIVE"]
            : PURCHASE_STATUSES;

        if (!statuses.includes(value)) {
          fail(
            "Status မှားနေပါသည်။",
            400,
            "INVALID_STATUS"
          );
        }

        break;
      }

      case "paymentStatus": {
        if (
          !PAYMENT_STATUSES.includes(
            value
          )
        ) {
          fail(
            "Payment Status မှားနေပါသည်။",
            400,
            "INVALID_PAYMENT_STATUS"
          );
        }

        break;
      }

      case "supplierId": {
        if (!validPositiveId(value)) {
          fail(
            "Supplier ID မှားနေပါသည်။",
            400,
            "INVALID_SUPPLIER_ID"
          );
        }

        break;
      }

      case "fromDate":
      case "toDate": {
        if (
          readDate(value) !== value
        ) {
          fail(
            "ရက်စွဲ မှားနေပါသည်။",
            400,
            "INVALID_PURCHASE_DATE"
          );
        }

        break;
      }
    }

    safe.set(key, value);
  }

  const fromDate =
    safe.get("fromDate");

  const toDate =
    safe.get("toDate");

  if (fromDate && toDate) {
    if (fromDate > toDate) {
      fail(
        "From Date နှင့် To Date မှားနေပါသည်။",
        400,
        "INVALID_DATE_RANGE"
      );
    }

    const days =
      (
        Date.parse(toDate) -
        Date.parse(fromDate)
      ) / 86_400_000;

    if (
      path !== "purchases" &&
      days > 3660
    ) {
      fail(
        "Report Date Range ရှည်လွန်းပါသည်။",
        400,
        "DATE_RANGE_TOO_LARGE"
      );
    }
  }

  return safe;
}

/* ========================================
   PAYMENT AMOUNT VALIDATION
======================================== */

function validPaymentAmount(
  value: unknown
): boolean {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value <= 0
  ) {
    return false;
  }

  const minor =
    Math.round(value * 100);

  return (
    Number.isSafeInteger(minor) &&
    minor > 0 &&
    minor <= MAX_MONEY_MINOR &&
    minor / 100 === value
  );
}

/* ========================================
   PAYMENT / REFUND VALIDATION
======================================== */

function validatePayment(
  body: JsonObject,
  refund = false
) {
  if (
    typeof body.paymentMethod !== "string" ||
    !PAYMENT_METHODS.includes(
      body.paymentMethod
    )
  ) {
    fail(
      "Payment Method မှားနေပါသည်။",
      400,
      "INVALID_PAYMENT_METHOD"
    );
  }

  if (
    !validPaymentAmount(body.amount)
  ) {
    fail(
      "ငွေပမာဏ မှားနေပါသည်။",
      400,
      "INVALID_PAYMENT_AMOUNT"
    );
  }

  const dateField =
    refund
      ? "refundDate"
      : "paymentDate";

  const date = body[dateField];

  if (
    date !== undefined &&
    date !== null &&
    readDate(date) !== date
  ) {
    fail(
      "Payment Date မှားနေပါသည်။",
      400,
      "INVALID_PAYMENT_DATE"
    );
  }

  if (
    body.paymentReference != null &&
    (
      typeof body.paymentReference !== "string" ||
      body.paymentReference.length > 160
    )
  ) {
    fail(
      "Payment Reference မှားနေပါသည်။",
      400,
      "INVALID_PAYMENT_REFERENCE"
    );
  }

  if (
    body.note != null &&
    (
      typeof body.note !== "string" ||
      body.note.length > 2000
    )
  ) {
    fail(
      "Payment Note မှားနေပါသည်။",
      400,
      "INVALID_PAYMENT_NOTE"
    );
  }

  if (
    refund &&
    (
      typeof body.reason !== "string" ||
      !body.reason.trim() ||
      body.reason.length > 500
    )
  ) {
    fail(
      "Refund Reason ထည့်ပေးပါ။",
      400,
      "INVALID_REFUND_REASON"
    );
  }
}

/* ========================================
   REQUEST BODY VALIDATION

   Do not recalculate quantity,
   unit cost, total price or balances.

   Spring Boot owns transactional
   quantity and financial validation.
======================================== */

function validateMutationBody(
  path: string,
  body: JsonObject
) {
  /*
   * Shop identity comes exclusively
   * from the authenticated session.
   */

  if (
    Object.hasOwn(body, "shopId") ||
    Object.hasOwn(body, "userId")
  ) {
    fail(
      "Client မှ Shop Identity သတ်မှတ်၍ မရပါ။",
      400,
      "INVALID_SHOP_IDENTITY"
    );
  }

  /*
   * Supplier creation has a separate
   * Backend DTO and does not require
   * the purchase request UUID.
   */

  if (path !== "suppliers") {
    if (
      !validRequestId(body.requestId)
    ) {
      fail(
        "Request ID မှားနေပါသည်။",
        400,
        "INVALID_REQUEST_ID"
      );
    }
  }

  if (
    /^purchases\/[1-9]\d*\/payments$/
      .test(path)
  ) {
    validatePayment(body);
  }

  if (
    /^purchases\/[1-9]\d*\/refunds$/
      .test(path)
  ) {
    validatePayment(body, true);
  }

  if (
    /^purchases\/[1-9]\d*\/returns$/
      .test(path)
  ) {
    if (
      !Array.isArray(body.items) ||
      body.items.length < 1 ||
      body.items.length > 200
    ) {
      fail(
        "Return Items မှားနေပါသည်။",
        400,
        "INVALID_PURCHASE_RETURN"
      );
    }
  }
}

/* ========================================
   READ REQUEST BODY
======================================== */

async function readRequestBody(
  request: Request,
  path: string
): Promise<JsonObject> {
  const contentType =
    request.headers
      .get("content-type")
      ?.split(";")[0]
      .trim()
      .toLowerCase();

  if (contentType !== "application/json") {
    fail(
      "JSON Request လိုအပ်ပါသည်။",
      415,
      "INVALID_CONTENT_TYPE"
    );
  }

  const contentLength =
    Number(
      request.headers.get("content-length") || 0
    );

  if (
    contentLength > MAX_REQUEST_SIZE
  ) {
    fail(
      "Request too large.",
      413,
      "REQUEST_TOO_LARGE"
    );
  }

  const raw = await request.text();

  if (
    new TextEncoder()
      .encode(raw).byteLength >
    MAX_REQUEST_SIZE
  ) {
    fail(
      "Request too large.",
      413,
      "REQUEST_TOO_LARGE"
    );
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    fail(
      "Invalid JSON.",
      400,
      "INVALID_JSON"
    );
  }

  const body = asObject(parsed);

  if (!body) {
    fail(
      "Invalid request.",
      400,
      "INVALID_REQUEST"
    );
  }

  validateMutationBody(path, body);

  return body;
}

/* ========================================
   REQUEST OPERATION MAPPING
======================================== */

function resolveOperation(
  path: string,
  method: string
): PurchaseOperation | null {
  if (
    method === "POST" &&
    path === "purchases"
  ) {
    return "CREATE";
  }

  if (
    method === "PUT" &&
    /^purchases\/[1-9]\d*$/.test(path)
  ) {
    return "UPDATE";
  }

  if (method === "GET") {
    return null;
  }

  const action =
    path.split("/").at(-1);

  switch (action) {
    case "confirm":
      return "CONFIRM";

    case "payments":
      return "PAYMENT";

    case "cancel":
      return "CANCEL";

    case "returns":
      return "RETURN";

    case "reverse":
      return "REVERSE";

    case "refunds":
      return "REFUND";

    case "opening-cost":
      return "OPENING_COST";

    case "conversions":
      return "CONVERSION";

    default:
      return null;
  }
}

/* ========================================
   SUCCESS STATUS
======================================== */

function successStatus(
  path: string,
  method: string
): number {
  if (
    method === "POST" &&
    (
      path === "purchases" ||
      path === "suppliers" ||
      /^purchases\/[1-9]\d*\/(returns|refunds|payments)$/
        .test(path)
    )
  ) {
    return 201;
  }

  return 200;
}

/* ========================================
   API HANDLER
======================================== */

async function handle(
  request: Request,
  context: Context
) {
  await connection();

  const startedAt = Date.now();

  const method =
    request.method.toUpperCase();

  let submitted = false;

  let endpoint = "";

  let stage =
    "ENDPOINT_VALIDATION";

  let requestId: string | null = null;

  let operation:
    PurchaseOperation | null = null;

  try {
    /* ====================================
       VALIDATE ENDPOINT
    ==================================== */

    const params =
      await context.params;

    const path = validatePath(
      params.path,
      method
    );

    operation = resolveOperation(
      path,
      method
    );

    /* ====================================
       ORIGIN VALIDATION

       Protect all mutations.
    ==================================== */

    stage = "ORIGIN_VALIDATION";

    if (method !== "GET") {
      verifyPOSOrigin(request);
    }

    /* ====================================
       EXISTING PRODUCT CATALOG

       Preserve product quantity policy.
    ==================================== */

    if (
      method === "GET" &&
      path === "products"
    ) {
      stage =
        "PRODUCT_AUTHENTICATION";

      const { token } =
        await requirePurchaseSession();

      stage =
        "LOAD_PRODUCTS";

      const products =
        await loadPOSProducts(token);

      return json(products);
    }

    /* ====================================
       QUERY VALIDATION
    ==================================== */

    stage = "QUERY_VALIDATION";

    const safe = buildSafeQuery(
      request,
      path,
      method
    );

    /* ====================================
       BODY VALIDATION
    ==================================== */

    let body: JsonObject | undefined;

    if (method !== "GET") {
      stage =
        "BODY_VALIDATION";

      body = await readRequestBody(
        request,
        path
      );

      requestId =
        typeof body.requestId === "string"
          ? body.requestId
          : null;
    }

    /* ====================================
       BUILD BACKEND ENDPOINT
    ==================================== */

    const queryString =
      safe.toString();

    endpoint =
      `/api/${path}` +
      (
        queryString
          ? `?${queryString}`
          : ""
      );

    /* ====================================
       SPRING REQUEST

       purchaseRequest performs:
       - Better Auth validation
       - Spring Access Token validation
       - OWNER / ADMIN validation
       - Shop ID validation

       Do not pass browser shopId.
    ==================================== */

    stage = "SPRING_REQUEST";

    submitted =
      method !== "GET";

    const data: unknown =
      await purchaseRequest(
        endpoint,
        method,
        body
      );

    if (
      data === null ||
      data === undefined
    ) {
      fail(
        "Purchase API returned an empty response.",
        502,
        "INVALID_PURCHASE_RESPONSE"
      );
    }

    const responseObject =
      asObject(data);

    if (
      responseObject?.ok === false
    ) {
      fail(
        "Spring Purchase Response ကို အတည်မပြုနိုင်ပါ။",
        502,
        "UNCONFIRMED_PURCHASE_RESPONSE"
      );
    }

    /* ====================================
       RESPONSE NORMALIZATION
    ==================================== */

    stage =
      "RESPONSE_NORMALIZATION";

    let result: unknown = data;

    if (
      method === "GET" &&
      path === "purchases/summary"
    ) {
      result =
        normalizeSummary(data);

    } else if (
      method === "GET" &&
      path === "purchases"
    ) {
      result =
        normalizePurchaseList(data);

    } else if (
      method === "GET" &&
      /^purchases\/[1-9]\d*$/.test(path)
    ) {
      result =
        normalizePurchaseDetail(
          data,
          Number(path.split("/")[1])
        );

    } else if (
      method === "GET" &&
      /^purchases\/[1-9]\d*\/payments$/
        .test(path)
    ) {
      result =
        normalizePaymentHistory(data);

    } else if (
      method === "GET" &&
      /^purchases\/reports\/(daily|monthly|outstanding)$/
        .test(path)
    ) {
      result =
        normalizeReport(data);
    }

    /*
     * Preserve raw mutation responses
     * and Request Status responses.
     *
     * Do not change their version,
     * request status, result or amounts.
     */

    /* ====================================
       DEVELOPMENT SUCCESS LOG
    ==================================== */

    if (IS_DEVELOPMENT) {
      console.debug(
        "[Purchase API Success]",
        {
          method,

          path,

          operation,

          requestId,

          duration:
            Date.now() - startedAt,
        }
      );
    }

    return json(
      result,
      successStatus(path, method)
    );

  } catch (error) {
    /* ====================================
       ERROR HANDLING
    ==================================== */

    const rawStatus =
      error instanceof POSApiError
        ? error.status
        : 500;

    const status =
      Number.isInteger(rawStatus) &&
      rawStatus >= 400 &&
      rawStatus <= 599
        ? rawStatus
        : 500;

    const code =
      error instanceof POSApiError
        ? error.code ??
          "PURCHASE_API_ERROR"
        : "PURCHASE_API_ERROR";

    const message =
      error instanceof Error
        ? error.message
        : "Unknown error";

    /*
     * Conservative mutation handling.
     *
     * A timeout or connection failure
     * does not prove the transaction
     * failed.
     */

    const uncertain =
      submitted &&
      (
        status >= 500 ||
        status === 408 ||
        status === 429
      );

    /* ====================================
       RECOVERY PATH
    ==================================== */

    const recoveryPath =
      uncertain &&
      operation &&
      requestId
        ? `purchases/requests/${operation}/${requestId}`
        : null;

    /* ====================================
       SERVER LOG
    ==================================== */

    console.error(
      "[Purchase API Error]",
      {
        endpoint:
          endpoint.split("?")[0],

        method,

        stage,

        status,

        code,

        operation,

        requestId,

        uncertain,

        duration:
          Date.now() - startedAt,

        ...(IS_DEVELOPMENT
          ? { message }
          : {}),
      }
    );

    /* ====================================
       CLIENT ERROR RESPONSE
    ==================================== */

    const clientMessage =
      error instanceof POSApiError &&
      (
        status < 500 ||
        IS_DEVELOPMENT
      )
        ? error.message
        : "ဝယ်စာရင်း API အသုံးပြု၍ မရပါ။";

    return json(
      {
        ok: false,

        message:
          uncertain
            ? `${clientMessage} Request အသစ် မပြုလုပ်ပါနှင့်။ မူလ Request ID ဖြင့် စစ်ဆေးပါ။`
            : clientMessage,

        status,

        code,

        stage,

        operation,

        requestId,

        uncertain,

        recoveryPath,

        ...(IS_DEVELOPMENT &&
          error instanceof POSApiError
            ? {
                details:
                  error.details,
              }
            : {}),
      },
      status
    );
  }
}

/* ========================================
   EXPORT ROUTE HANDLERS
======================================== */

export const GET = handle;

export const POST = handle;

export const PUT = handle;
