
import type {
  PageResult,
  Purchase,
  PurchasePaymentRequest,
} from "./types";

/* ========================================
   CONFIGURATION
======================================== */

const API_BASE = "/api/purchase-module";

const PURCHASE_OPERATIONS = [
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
] as const;

/* ========================================
   TYPES
======================================== */

export type PurchaseOperation =
  (typeof PURCHASE_OPERATIONS)[number];

export type PurchaseHttpMethod =
  | "GET"
  | "POST"
  | "PUT";

export type PurchaseApiOptions = {
  method?: PurchaseHttpMethod;

  signal?: AbortSignal;
};

type JsonObject =
  Record<string, unknown>;

export type PurchaseErrorDetails = {
  code?: string;

  stage?: string;

  operation?: PurchaseOperation;

  requestId?: string;

  recoveryPath?: string;

  aborted?: boolean;

  details?: unknown;
};

export type PurchaseRecoveryResult<T> =
  | {
      status: "COMMITTED";

      result: T;
    }
  | {
      status: "NOT_FOUND";

      requestId: string;

      operation: PurchaseOperation;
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

function readString(
  value: unknown
): string | undefined {
  return typeof value === "string" &&
    value.trim()
    ? value
    : undefined;
}

/* ========================================
   REQUEST ID VALIDATION
======================================== */

export function validPurchaseRequestId(
  value: unknown
): value is string {
  return (
    typeof value === "string" &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
      .test(value)
  );
}

/* ========================================
   PURCHASE OPERATION VALIDATION
======================================== */

export function isPurchaseOperation(
  value: unknown
): value is PurchaseOperation {
  return (
    typeof value === "string" &&
    PURCHASE_OPERATIONS.some(
      (operation) =>
        operation === value
    )
  );
}

/* ========================================
   PURCHASE ERROR

   Preserve original constructor:

   new PurchaseError(
     message,
     uncertain,
     status
   )
======================================== */

export class PurchaseError extends Error {
  public readonly code?: string;

  public readonly stage?: string;

  public readonly operation?: PurchaseOperation;

  public readonly requestId?: string;

  public readonly recoveryPath?: string;

  public readonly aborted: boolean;

  public readonly details?: unknown;

  constructor(
    message: string,

    public uncertain: boolean,

    public status: number,

    metadata: PurchaseErrorDetails = {}
  ) {
    super(message);

    this.name = "PurchaseError";

    this.code = metadata.code;

    this.stage = metadata.stage;

    this.operation = metadata.operation;

    this.requestId = metadata.requestId;

    this.recoveryPath = metadata.recoveryPath;

    this.aborted =
      metadata.aborted === true;

    this.details = metadata.details;
  }
}

/* ========================================
   ERROR TYPE GUARD
======================================== */

export function isPurchaseError(
  error: unknown
): error is PurchaseError {
  return error instanceof PurchaseError;
}

/* ========================================
   ERROR MESSAGE
======================================== */

export function getPurchaseErrorMessage(
  error: unknown
): string {
  return error instanceof Error
    ? error.message
    : "Purchase API အသုံးပြု၍ မရပါ။";
}

/* ========================================
   PATH VALIDATION

   Only relative Purchase API paths.
   Never send credentials to another host.
======================================== */

function validatePath(
  path: string
): string {
  if (
    typeof path !== "string" ||
    !path ||
    path.startsWith("/") ||
    path.includes("\\") ||
    path.includes("#") ||
    /[\u0000-\u0020\u007f]/.test(path)
  ) {
    throw new PurchaseError(
      "Purchase API Path မှားနေပါသည်။",
      false,
      400,
      {
        code: "INVALID_API_PATH",
      }
    );
  }

  const pathname =
    path.split("?")[0];

  const segments =
    pathname.split("/");

  if (
    segments.some(
      (segment) =>
        !segment ||
        !/^[A-Za-z0-9_-]+$/.test(segment)
    )
  ) {
    throw new PurchaseError(
      "Purchase API Path မှားနေပါသည်။",
      false,
      400,
      {
        code: "INVALID_API_PATH",
      }
    );
  }

  if (
    ![
      "purchases",
      "suppliers",
      "products",
    ].includes(segments[0])
  ) {
    throw new PurchaseError(
      "Purchase API Endpoint မမှန်ပါ။",
      false,
      400,
      {
        code: "INVALID_API_ENDPOINT",
      }
    );
  }

  return path;
}

/* ========================================
   POSITIVE PURCHASE ID
======================================== */

function requirePositiveId(
  value: number,
  field = "Purchase ID"
): number {
  if (
    !Number.isSafeInteger(value) ||
    value <= 0
  ) {
    throw new PurchaseError(
      `${field} မှားနေပါသည်။`,
      false,
      400,
      {
        code: "INVALID_PURCHASE_ID",
      }
    );
  }

  return value;
}

/* ========================================
   RESOLVE PURCHASE OPERATION
======================================== */

function resolveOperation(
  path: string,
  method: PurchaseHttpMethod
): PurchaseOperation | undefined {
  const pathname =
    path.split("?")[0];

  if (method === "GET") {
    return undefined;
  }

  if (
    method === "POST" &&
    pathname === "purchases"
  ) {
    return "CREATE";
  }

  if (
    method === "PUT" &&
    /^purchases\/[1-9]\d*$/
      .test(pathname)
  ) {
    return "UPDATE";
  }

  if (
    !pathname.startsWith("purchases/")
  ) {
    return undefined;
  }

  const action =
    pathname.split("/").at(-1);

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
      return undefined;
  }
}

/* ========================================
   REQUEST RECOVERY PATH
======================================== */

export function getPurchaseRecoveryPath(
  operation: PurchaseOperation,
  requestId: string
): string {
  if (
    !isPurchaseOperation(operation) ||
    !validPurchaseRequestId(requestId)
  ) {
    throw new PurchaseError(
      "Request Recovery အချက်အလက် မှားနေပါသည်။",
      false,
      400,
      {
        code: "INVALID_RECOVERY_REQUEST",
      }
    );
  }

  return (
    `purchases/requests/` +
    `${operation}/${requestId}`
  );
}

/* ========================================
   ABORT ERROR
======================================== */

function isAbortError(
  error: unknown
): boolean {
  return (
    error instanceof Error &&
    error.name === "AbortError"
  );
}

/* ========================================
   MAIN CLIENT API

   Backward compatible:

   api(path)
   api(path, body)

   New:

   api(path, undefined, { signal })
   api(path, body, { method: "PUT" })
======================================== */

export async function api<T>(
  path: string,

  body?: unknown,

  options: PurchaseApiOptions = {}
): Promise<T> {
  const safePath =
    validatePath(path);

  const method =
    options.method ??
    (
      body !== undefined
        ? "POST"
        : "GET"
    );

  if (
    method !== "GET" &&
    method !== "POST" &&
    method !== "PUT"
  ) {
    throw new PurchaseError(
      "HTTP Method မမှန်ပါ။",
      false,
      400,
      {
        code: "INVALID_HTTP_METHOD",
      }
    );
  }

  const mutation =
    method !== "GET";

  /* ======================================
     BODY VALIDATION
  ====================================== */

  if (
    !mutation &&
    body !== undefined
  ) {
    throw new PurchaseError(
      "GET Request တွင် Body ထည့်၍ မရပါ။",
      false,
      400,
      {
        code: "INVALID_GET_BODY",
      }
    );
  }

  const bodyObject =
    asObject(body);

  if (
    mutation &&
    !bodyObject
  ) {
    throw new PurchaseError(
      "Request Body မမှန်ပါ။",
      false,
      400,
      {
        code: "INVALID_REQUEST_BODY",
      }
    );
  }

  /* ======================================
     REQUEST ID
  ====================================== */

  const operation =
    resolveOperation(
      safePath,
      method
    );

  const requestId =
    validPurchaseRequestId(
      bodyObject?.requestId
    )
      ? bodyObject.requestId
      : undefined;

  if (
    operation &&
    !requestId
  ) {
    throw new PurchaseError(
      "Request ID မှားနေပါသည်။",
      false,
      400,
      {
        code: "INVALID_REQUEST_ID",

        operation,
      }
    );
  }

  const recoveryPath =
    operation && requestId
      ? getPurchaseRecoveryPath(
          operation,
          requestId
        )
      : undefined;

  const metadata = {
    requestId,

    operation,

    recoveryPath,
  };

  /* ======================================
     ALREADY ABORTED

     No request has been sent.
  ====================================== */

  if (options.signal?.aborted) {
    throw new PurchaseError(
      "Request ပယ်ဖျက်ထားပါသည်။",
      false,
      0,
      {
        ...metadata,

        code: "REQUEST_ABORTED",

        aborted: true,
      }
    );
  }

  /* ======================================
     SERIALIZE BEFORE SENDING

     Serialization failure is not
     an uncertain transaction.
  ====================================== */

  let serializedBody:
    string | undefined;

  if (mutation) {
    try {
      serializedBody =
        JSON.stringify(body);

      if (
        typeof serializedBody !==
        "string"
      ) {
        throw new Error(
          "Invalid request body."
        );
      }

    } catch {
      throw new PurchaseError(
        "Request Body ပြောင်းလဲ၍ မရပါ။",
        false,
        400,
        {
          ...metadata,

          code: "INVALID_JSON_BODY",
        }
      );
    }
  }

  /* ======================================
     FETCH REQUEST
  ====================================== */

  let response: Response;

  try {
    response = await fetch(
      `${API_BASE}/${safePath}`,
      {
        method,

        cache: "no-store",

        credentials: "same-origin",

        redirect: "error",

        signal: options.signal,

        headers: {
          Accept: "application/json",

          ...(mutation
            ? {
                "Content-Type":
                  "application/json",
              }
            : {}),
        },

        ...(mutation
          ? {
              body: serializedBody,
            }
          : {}),
      }
    );

  } catch (error) {
    const aborted =
      options.signal?.aborted === true ||
      isAbortError(error);

    throw new PurchaseError(
      aborted
        ? mutation
          ? "Request ပယ်ဖျက်ခဲ့သော်လည်း Transaction အခြေအနေ မသေချာပါ။ မူလ Request ID ဖြင့် စစ်ဆေးပါ။"
          : "Request ပယ်ဖျက်ထားပါသည်။"
        : mutation
          ? "Network Error ဖြစ်နေပါသည်။ မူလ Request ID နှင့် Payload ဖြင့်သာ ပြန်စမ်းပါ။"
          : "Server နှင့် ချိတ်ဆက်၍ မရပါ။",

      mutation,

      0,

      {
        ...metadata,

        code:
          aborted
            ? "REQUEST_ABORTED"
            : "NETWORK_ERROR",

        aborted,
      }
    );
  }

  /* ======================================
     READ RESPONSE
  ====================================== */

  let data: unknown;

  try {
    data = await response.json();

  } catch (error) {
    const aborted =
      options.signal?.aborted === true ||
      isAbortError(error);

    throw new PurchaseError(
      mutation
        ? "Server Response ကို အတည်မပြုနိုင်ပါ။ မူလ Request ID ဖြင့် စစ်ဆေးပါ။"
        : aborted
          ? "Request ပယ်ဖျက်ထားပါသည်။"
          : "Server Response ဖတ်၍ မရပါ။",

      mutation,

      response.status,

      {
        ...metadata,

        code:
          aborted
            ? "REQUEST_ABORTED"
            : "INVALID_API_RESPONSE",

        aborted,
      }
    );
  }

  const result =
    asObject(data);

  /* ======================================
     HANDLE API ERRORS
  ====================================== */

  if (
    !response.ok ||
    data === null ||
    result?.ok === false
  ) {
    const uncertain =
      mutation &&
      (
        result?.uncertain === true ||
        response.status >= 500 ||
        response.status === 408 ||
        response.status === 429 ||
        response.ok ||
        data === null
      );

    const message =
      readString(result?.message) ??
      `HTTP ${response.status}`;

    /*
     * Recovery metadata is derived
     * from the original request.
     *
     * Do not follow arbitrary URLs
     * supplied in error responses.
     */

    throw new PurchaseError(
      message,

      uncertain,

      response.status,

      {
        ...metadata,

        code:
          readString(result?.code) ??
          "PURCHASE_API_ERROR",

        stage:
          readString(result?.stage),

        details:
          result?.details,
      }
    );
  }

  return data as T;
}

/* ========================================
   GET HELPER
======================================== */

export function apiGet<T>(
  path: string,

  signal?: AbortSignal
): Promise<T> {
  return api<T>(
    path,
    undefined,
    {
      method: "GET",
      signal,
    }
  );
}

/* ========================================
   POST HELPER
======================================== */

export function apiPost<T>(
  path: string,

  body: unknown,

  signal?: AbortSignal
): Promise<T> {
  return api<T>(
    path,
    body,
    {
      method: "POST",
      signal,
    }
  );
}

/* ========================================
   PUT HELPER
======================================== */

export function apiPut<T>(
  path: string,

  body: unknown,

  signal?: AbortSignal
): Promise<T> {
  return api<T>(
    path,
    body,
    {
      method: "PUT",
      signal,
    }
  );
}

/* ========================================
   PAGINATION VALIDATION

   Preserve original pageResult().
======================================== */

export function pageResult<T>(
  value: unknown
): PageResult<T> {
  const source =
    asObject(value);

  if (!source) {
    throw new Error(
      "Invalid pagination response."
    );
  }

  const result =
    source as unknown as PageResult<T>;

  if (
    !Array.isArray(result.content) ||

    !Number.isSafeInteger(
      result.totalPages
    ) ||

    !Number.isSafeInteger(
      result.totalElements
    ) ||

    result.totalPages < 0 ||

    result.totalElements < 0
  ) {
    throw new Error(
      "Backend pagination contract မကိုက်ညီပါ။"
    );
  }

  return result;
}

/* ========================================
   PURCHASE REQUEST STATUS

   Spring returns the original
   committed transaction response.

   It does not return a separate
   COMPLETED/PENDING status wrapper.
======================================== */

export async function recoverPurchaseRequest<T>(
  operation: PurchaseOperation,

  requestId: string,

  signal?: AbortSignal
): Promise<PurchaseRecoveryResult<T>> {
  const path =
    getPurchaseRecoveryPath(
      operation,
      requestId
    );

  try {
    const result =
      await apiGet<T>(
        path,
        signal
      );

    if (!asObject(result)) {
      throw new PurchaseError(
        "Request Recovery Response မမှန်ပါ။",
        true,
        502,
        {
          code: "INVALID_RECOVERY_RESPONSE",

          operation,

          requestId,

          recoveryPath: path,
        }
      );
    }

    return {
      status: "COMMITTED",

      result,
    };

  } catch (error) {
    /*
     * Only this specific Spring error
     * means no committed result was found.
     *
     * A generic 404 can mean the proxy
     * endpoint itself does not exist.
     */

    if (
      error instanceof PurchaseError &&
      error.status === 404 &&
      error.code ===
        "PURCHASE_REQUEST_NOT_FOUND"
    ) {
      return {
        status: "NOT_FOUND",

        operation,

        requestId,
      };
    }

    throw error;
  }
}

/* ========================================
   SUPPLIER PAYMENT VALIDATION
======================================== */

function validatePaymentPayload(
  payload: PurchasePaymentRequest
): void {
  if (
    !asObject(payload) ||
    !validPurchaseRequestId(
      payload.requestId
    )
  ) {
    throw new PurchaseError(
      "Payment Request ID မှားနေပါသည်။",
      false,
      400,
      {
        code: "INVALID_PAYMENT_REQUEST_ID",
      }
    );
  }

  if (
    ![
      "CASH",
      "MOBILE_PAY",
      "BANK_TRANSFER",
    ].includes(payload.paymentMethod)
  ) {
    throw new PurchaseError(
      "Payment Method မှားနေပါသည်။",
      false,
      400,
      {
        code: "INVALID_PAYMENT_METHOD",
      }
    );
  }

  const amount =
    payload.amount;

  const minor =
    Math.round(amount * 100);

  if (
    typeof amount !== "number" ||

    !Number.isFinite(amount) ||

    amount <= 0 ||

    !Number.isSafeInteger(minor) ||

    minor <= 0 ||

    minor > 999_999_999_999_999 ||

    minor / 100 !== amount
  ) {
    throw new PurchaseError(
      "ပေးချေမည့်ငွေ ပမာဏ မှားနေပါသည်။",
      false,
      400,
      {
        code: "INVALID_PAYMENT_AMOUNT",
      }
    );
  }
}

/* ========================================
   IMMUTABLE PAYMENT REQUEST

   Save the exact original payload
   before making a payment request.
======================================== */

export function createPaymentRetryPayload(
  payload: PurchasePaymentRequest
): Readonly<PurchasePaymentRequest> {
  validatePaymentPayload(payload);

  const snapshot:
    PurchasePaymentRequest = {
      requestId: payload.requestId,

      paymentMethod:
        payload.paymentMethod,

      amount:
        payload.amount,

      ...(payload.paymentDate !== undefined
        ? {
            paymentDate:
              payload.paymentDate,
          }
        : {}),

      ...(payload.paymentReference !== undefined
        ? {
            paymentReference:
              payload.paymentReference,
          }
        : {}),

      ...(payload.note !== undefined
        ? {
            note:
              payload.note,
          }
        : {}),
    };

  return Object.freeze(snapshot);
}

/* ========================================
   PAYMENT RESPONSE VALIDATION

   Backend payment API returns
   the updated Purchase Detail.
======================================== */

function validatePaymentResponse(
  value: unknown,

  purchaseId: number,

  requestId: string
): Purchase {
  const result =
    asObject(value);

  if (
    !result ||
    result.id !== purchaseId
  ) {
    throw new PurchaseError(
      "Payment Result ကို အတည်မပြုနိုင်ပါ။ မူလ Request ID ဖြင့် စစ်ဆေးပါ။",
      true,
      502,
      {
        code:
          "UNCONFIRMED_PAYMENT_RESPONSE",

        requestId,

        operation: "PAYMENT",

        recoveryPath:
          getPurchaseRecoveryPath(
            "PAYMENT",
            requestId
          ),
      }
    );
  }

  return result as unknown as Purchase;
}

/* ========================================
   SAVE SUPPLIER PAYMENT
======================================== */

export async function submitSupplierPayment(
  purchaseId: number,

  payload: Readonly<PurchasePaymentRequest>,

  signal?: AbortSignal
): Promise<Purchase> {
  const id =
    requirePositiveId(purchaseId);

  validatePaymentPayload(payload);

  const result =
    await apiPost<unknown>(
      `purchases/${id}/payments`,

      payload,

      signal
    );

  return validatePaymentResponse(
    result,

    id,

    payload.requestId
  );
}

/* ========================================
   RECOVER SUPPLIER PAYMENT

   Check before retrying.

   NOT_FOUND does not prove that an
   in-flight transaction has failed.
======================================== */

export async function recoverSupplierPayment(
  purchaseId: number,

  requestId: string,

  signal?: AbortSignal
): Promise<PurchaseRecoveryResult<Purchase>> {
  const id =
    requirePositiveId(purchaseId);

  const result =
    await recoverPurchaseRequest<unknown>(
      "PAYMENT",

      requestId,

      signal
    );

  if (
    result.status === "NOT_FOUND"
  ) {
    return result;
  }

  return {
    status: "COMMITTED",

    result:
      validatePaymentResponse(
        result.result,

        id,

        requestId
      ),
  };
}

/* ========================================
   RETRY SUPPLIER PAYMENT

   Never generate a new Request ID.

   Never change amount, date, method,
   reference or note.

   No automatic retry loop.
======================================== */

export async function retrySupplierPayment(
  purchaseId: number,

  originalPayload:
    Readonly<PurchasePaymentRequest>,

  signal?: AbortSignal
): Promise<Purchase> {
  const id =
    requirePositiveId(purchaseId);

  validatePaymentPayload(
    originalPayload
  );

  /*
   * Snapshot before the recovery
   * await so caller changes cannot
   * alter the retry payload.
   */

  const payload =
    createPaymentRetryPayload(
      originalPayload
    );

  const recovery =
    await recoverSupplierPayment(
      id,

      payload.requestId,

      signal
    );

  if (
    recovery.status === "COMMITTED"
  ) {
    return recovery.result;
  }

  /*
   * Retry with the exact original
   * request ID and payload.
   *
   * Spring Boot performs atomic
   * idempotency validation.
   */

  return submitSupplierPayment(
    id,

    payload,

    signal
  );
}

/* ========================================
   SESSION ERROR HELPERS
======================================== */

export function isPurchaseSessionExpired(
  error: unknown
): boolean {
  return (
    error instanceof PurchaseError &&
    error.status === 401
  );
}

export function isPurchaseAccessDenied(
  error: unknown
): boolean {
  return (
    error instanceof PurchaseError &&
    error.status === 403
  );
}

export function isUncertainPurchaseError(
  error: unknown
): boolean {
  return (
    error instanceof PurchaseError &&
    error.uncertain
  );
}
