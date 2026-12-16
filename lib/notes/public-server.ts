import "server-only";

import {
  getSpringBase,
  POSApiError,
} from "@/lib/pos/server";

import type {
  PublicNoteShareInfo,
  PublicNoteSubmissionResponse,
} from "./share-types";

/* =========================================
   CONFIGURATION
========================================= */

const IS_DEVELOPMENT =
  process.env.NODE_ENV === "development";

const PUBLIC_NOTES_API =
  "/api/public/notes";

const REQUEST_TIMEOUT = 60_000;

const MAX_FILE_SIZE =
  10 * 1024 * 1024;

const MAX_TOTAL_SIZE =
  30 * 1024 * 1024;

const MAX_IMAGES = 10;

const MAX_TITLE_LENGTH = 160;

const MAX_CONTENT_LENGTH = 100000;

const MAX_SUBMITTER_LENGTH = 100;

/* =========================================
   VALIDATION PATTERNS
========================================= */

const TOKEN_PATTERN =
  /^[A-Za-z0-9_-]{43,128}$/;

const UUID_PATTERN =
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

const ERROR_CODE_PATTERN =
  /^[A-Z0-9_]{1,80}$/;

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

/* =========================================
   SPRING ERROR RESPONSE
========================================= */

type PublicSpringError = {
  status?: number;
  code?: string;
  errorCode?: string;
  message?: string;
  error?: string;
  detail?: string;
  timestamp?: string;
};

/* =========================================
   ERROR MESSAGES
========================================= */

const ERROR_MESSAGES: Record<
  string,
  string
> = {
  SHARE_LINK_INVALID:
    "Share Link မှားနေပါသည်။",

  INVALID_SHARE_TOKEN:
    "Share Token မှားနေပါသည်။",

  SHARE_TOKEN_REQUIRED:
    "Share Token လိုအပ်ပါသည်။",

  SHARE_LINK_NOT_FOUND:
    "Share Link ကို ရှာမတွေ့ပါ။",

  SHARE_LINK_EXPIRED:
    "Share Link သက်တမ်းကုန်ဆုံးပါပြီ။",

  SHARE_LINK_REVOKED:
    "ဆိုင်ရှင်မှ Share Link ကို ပိတ်ထားပါသည်။",

  SHARE_LINK_DISABLED:
    "Share Link ကို အသုံးပြုခွင့် ပိတ်ထားပါသည်။",

  SUBMISSION_LIMIT_REACHED:
    "တင်သွင်းနိုင်သည့် အကြိမ်ရေ ပြည့်သွားပါပြီ။",

  IMAGE_UPLOAD_DISABLED:
    "ဓာတ်ပုံတင်ခွင့် မရှိပါ။",

  IMAGE_LIMIT_EXCEEDED:
    "ဓာတ်ပုံအရေအတွက် ကျော်လွန်နေပါသည်။",

  IMAGE_TOO_LARGE:
    "ဓာတ်ပုံအရွယ်အစား ကြီးနေပါသည်။",

  INVALID_IMAGE:
    "ဓာတ်ပုံ Format မှားနေပါသည်။",

  UNSUPPORTED_IMAGE_TYPE:
    "JPG၊ PNG၊ WebP ပုံများသာ အသုံးပြုနိုင်ပါသည်။",

  IMAGE_DIMENSIONS_EXCEEDED:
    "ဓာတ်ပုံ Resolution ကြီးလွန်းနေပါသည်။",

  INVALID_NOTE_TITLE:
    "မှတ်စုခေါင်းစဉ် မှားနေပါသည်။",

  INVALID_NOTE_CONTENT:
    "မှတ်စုစာသား မှားနေပါသည်။",

  INVALID_SUBMITTER:
    "တင်သွင်းသူအမည် မှားနေပါသည်။",

  INVALID_REQUEST_ID:
    "Request ID မှားနေပါသည်။",

  IDEMPOTENCY_CONFLICT:
    "မူလ Request ID နှင့် အချက်အလက် မကိုက်ညီပါ။",

  RATE_LIMIT_EXCEEDED:
    "Request များနေပါသည်။ ခဏစောင့်ပြီး ပြန်ကြိုးစားပါ။",

  INVALID_REQUEST_ORIGIN:
    "Frontend Origin မှားနေပါသည်။",

  ORIGIN_NOT_ALLOWED:
    "Frontend Domain ကို Server မှ ခွင့်မပြုထားပါ။",

  FORBIDDEN:
    "Server မှ အသုံးပြုခွင့် မပြုပါ။",

  ACCESS_DENIED:
    "အသုံးပြုခွင့် ငြင်းပယ်ခံရပါသည်။",

  UNAUTHORIZED:
    "Authentication လိုအပ်နေပါသည်။",

  SHOP_INACTIVE:
    "ဆိုင်အကောင့်ကို ပိတ်ထားပါသည်။",

  ACCOUNT_DISABLED:
    "အကောင့်အသုံးပြုခွင့် ပိတ်ထားပါသည်။",

  SUBSCRIPTION_EXPIRED:
    "ဆိုင်၏ Subscription သက်တမ်းကုန်ဆုံးပါပြီ။",

  PUBLIC_NOTE_SUBMISSION_FAILED:
    "မှတ်စုတင်သွင်းမှု မအောင်မြင်ပါ။",

  HTTP_400:
    "ပေးပို့ထားသော အချက်အလက် မှားနေပါသည်။",

  HTTP_401:
    "Public API မှ Login တောင်းနေပါသည်။",

  HTTP_403:
    "Public Notes API ကို Server မှ ခွင့်မပြုပါ။",

  HTTP_404:
    "Public Notes API သို့မဟုတ် Share Link ကို ရှာမတွေ့ပါ။",

  HTTP_409:
    "တင်သွင်းထားသော အချက်အလက်နှင့် ပဋိပက္ခဖြစ်နေပါသည်။",

  HTTP_410:
    "Share Link သက်တမ်းကုန်ဆုံးခြင်း သို့မဟုတ် ပိတ်ထားခြင်း ဖြစ်နိုင်ပါသည်။",

  HTTP_413:
    "Upload File Size ကြီးလွန်းနေပါသည်။",

  HTTP_415:
    "File Format ကို Server မှ လက်မခံပါ။",

  HTTP_429:
    "Request များလွန်းနေပါသည်။ ခဏစောင့်ပါ။",

  HTTP_500:
    "Spring Boot Server အတွင်း Error ဖြစ်နေပါသည်။",

  HTTP_502:
    "Backend Response မှားနေပါသည်။",

  HTTP_503:
    "Spring Boot Server အသုံးပြု၍မရပါ။",

  HTTP_504:
    "Server တုံ့ပြန်မှု ကြာမြင့်နေပါသည်။",
};

/* =========================================
   GET FRONTEND ORIGIN
========================================= */

function getFrontendOrigin(): string {
  const origin =
    process.env.SHOP_APP_ORIGIN;

  if (!origin) {
    throw new POSApiError(
      "SHOP_APP_ORIGIN မသတ်မှတ်ရသေးပါ။",
      503,
      "ORIGIN_CONFIG_MISSING"
    );
  }

  try {
    const url = new URL(origin);

    if (
      url.protocol !== "http:" &&
      url.protocol !== "https:"
    ) {
      throw new Error("Invalid protocol.");
    }

    return url.origin;
  } catch {
    throw new POSApiError(
      "SHOP_APP_ORIGIN မှားနေပါသည်။",
      503,
      "INVALID_ORIGIN_CONFIG"
    );
  }
}

/* =========================================
   VALIDATE SHARE TOKEN
========================================= */

function validateShareToken(
  token: string
): string {
  if (
    typeof token !== "string" ||
    !TOKEN_PATTERN.test(token)
  ) {
    throw new POSApiError(
      "Share Token မှားနေပါသည်။",
      404,
      "SHARE_LINK_INVALID"
    );
  }

  return token;
}

/* =========================================
   GET SHARE TOKEN FROM REQUEST
========================================= */

export function getShareToken(
  request: Request
): string {
  const token = request.headers.get(
    "X-Note-Share-Token"
  );

  if (!token) {
    throw new POSApiError(
      "Share Token မတွေ့ပါ။",
      404,
      "SHARE_TOKEN_REQUIRED"
    );
  }

  return validateShareToken(
    token.trim()
  );
}

/* =========================================
   VALIDATE REQUEST ID
========================================= */

function validateRequestId(
  value: FormDataEntryValue | null
): string {
  if (
    typeof value !== "string" ||
    !UUID_PATTERN.test(value)
  ) {
    throw new POSApiError(
      "Request ID မှားနေပါသည်။",
      400,
      "INVALID_REQUEST_ID"
    );
  }

  return value;
}

/* =========================================
   VALIDATE TITLE
========================================= */

function validateTitle(
  value: FormDataEntryValue | null
): string {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > MAX_TITLE_LENGTH ||
    value.includes("\0")
  ) {
    throw new POSApiError(
      "မှတ်စုခေါင်းစဉ် ထည့်ပေးပါ။",
      400,
      "INVALID_NOTE_TITLE"
    );
  }

  return value.trim();
}

/* =========================================
   VALIDATE CONTENT
========================================= */

function validateContent(
  value: FormDataEntryValue | null
): string {
  if (value === null) {
    return "";
  }

  if (
    typeof value !== "string" ||
    value.length > MAX_CONTENT_LENGTH ||
    value.includes("\0")
  ) {
    throw new POSApiError(
      "မှတ်စုစာသား မှားနေပါသည်။",
      400,
      "INVALID_NOTE_CONTENT"
    );
  }

  return value;
}

/* =========================================
   VALIDATE SUBMITTER
========================================= */

function validateSubmitter(
  value: FormDataEntryValue | null
): string {
  if (value === null) {
    return "";
  }

  if (
    typeof value !== "string" ||
    value.length > MAX_SUBMITTER_LENGTH ||
    value.includes("\0")
  ) {
    throw new POSApiError(
      "တင်သွင်းသူအမည် မှားနေပါသည်။",
      400,
      "INVALID_SUBMITTER"
    );
  }

  return value.trim();
}

/* =========================================
   VALIDATE IMAGE FILES
========================================= */

function validateImages(
  values: FormDataEntryValue[]
): File[] {
  if (values.length > MAX_IMAGES) {
    throw new POSApiError(
      "ဓာတ်ပုံ 10 ပုံထက် မကျော်ရပါ။",
      400,
      "IMAGE_LIMIT_EXCEEDED"
    );
  }

  const files: File[] = [];

  let totalSize = 0;

  for (const value of values) {
    if (!(value instanceof File)) {
      throw new POSApiError(
        "Image File မှားနေပါသည်။",
        400,
        "INVALID_IMAGE"
      );
    }

    if (value.size <= 0) {
      throw new POSApiError(
        "ဓာတ်ပုံတွင် Data မရှိပါ။",
        400,
        "INVALID_IMAGE"
      );
    }

    if (
      !ALLOWED_IMAGE_TYPES.includes(
        value.type
      )
    ) {
      throw new POSApiError(
        "JPG၊ PNG၊ WebP ပုံများသာ အသုံးပြုနိုင်ပါသည်။",
        400,
        "UNSUPPORTED_IMAGE_TYPE"
      );
    }

    if (value.size > MAX_FILE_SIZE) {
      throw new POSApiError(
        "ဓာတ်ပုံတစ်ပုံလျှင် 10 MB ထက် မကျော်ရပါ။",
        413,
        "IMAGE_TOO_LARGE"
      );
    }

    totalSize += value.size;

    if (totalSize > MAX_TOTAL_SIZE) {
      throw new POSApiError(
        "ဓာတ်ပုံစုစုပေါင်း 30 MB ထက် မကျော်ရပါ။",
        413,
        "IMAGE_TOO_LARGE"
      );
    }

    files.push(value);
  }

  return files;
}

/* =========================================
   GET BACKEND ERROR CODE
========================================= */

function getBackendErrorCode(
  data: PublicSpringError | null,
  status: number
): string {
  const candidates = [
    data?.code,
    data?.errorCode,
    data?.error,
  ];

  for (const value of candidates) {
    if (
      typeof value === "string" &&
      ERROR_CODE_PATTERN.test(value)
    ) {
      return value;
    }
  }

  return `HTTP_${status}`;
}

/* =========================================
   GET ERROR MESSAGE
========================================= */

function getPublicErrorMessage(
  code: string,
  status: number
): string {
  if (ERROR_MESSAGES[code]) {
    return ERROR_MESSAGES[code];
  }

  const httpCode = `HTTP_${status}`;

  if (ERROR_MESSAGES[httpCode]) {
    return ERROR_MESSAGES[httpCode];
  }

  return `Public Notes API Error (${status})`;
}

/* =========================================
   CHECK JSON OBJECT
========================================= */

function isObject(
  value: unknown
): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

/* =========================================
   PUBLIC SPRING API REQUEST
========================================= */

async function publicRequest(
  path: string,
  token: string,
  formData?: FormData
): Promise<Record<string, unknown>> {
  const validToken =
    validateShareToken(token);

  const frontendOrigin =
    getFrontendOrigin();

  const springBase = getSpringBase();

  const url = new URL(
    path,
    springBase
  );

  const headers = new Headers();

  headers.set(
    "Accept",
    "application/json"
  );

  headers.set(
    "X-Note-Share-Token",
    validToken
  );

  /*
   * Forward configured frontend origin.
   * Next.js route handlers must validate
   * the incoming request origin first.
   */

  headers.set(
    "Origin",
    frontendOrigin
  );

  /*
   * Do not manually set Content-Type
   * for multipart FormData requests.
   *
   * fetch() creates the correct boundary.
   */

  const startedAt = Date.now();

  /* =========================================
     DEVELOPMENT REQUEST LOG
  ========================================= */

  if (IS_DEVELOPMENT) {
    console.log(
      "[Public Notes Spring Request]",
      {
        path,
        method: "POST",

        backendOrigin: url.origin,

        frontendOrigin,

        hasShareToken: Boolean(
          validToken
        ),

        hasFormData: Boolean(
          formData
        ),

        imageCount:
          formData?.getAll("images")
            .length ?? 0,

        authentication:
          "PUBLIC_SHARE_TOKEN",
      }
    );
  }

  /* =========================================
     SEND REQUEST
  ========================================= */

  let response: Response;

  let raw: string;

  try {
    response = await fetch(url, {
      method: "POST",

      headers,

      body: formData,

      cache: "no-store",

      credentials: "omit",

      redirect: "error",

      signal: AbortSignal.timeout(
        REQUEST_TIMEOUT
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
      "[Public Notes Connection Error]",
      {
        path,

        method: "POST",

        backendOrigin: url.origin,

        duration:
          Date.now() - startedAt,

        errorType: isTimeout
          ? "TIMEOUT"
          : "CONNECTION_FAILED",
      }
    );

    if (isTimeout) {
      throw new POSApiError(
        "Server တုံ့ပြန်မှု ကြာမြင့်နေပါသည်။ မူလ Request ဖြင့် ပြန်စမ်းပါ။",
        504,
        "PUBLIC_API_TIMEOUT"
      );
    }

    throw new POSApiError(
      "Spring Boot Server နှင့် ချိတ်ဆက်၍မရပါ။",
      503,
      "PUBLIC_API_UNAVAILABLE"
    );
  }

  /* =========================================
     PARSE RESPONSE
  ========================================= */

  const contentType =
    response.headers.get(
      "content-type"
    ) ?? "";

  const responseBody = raw.trim();

  let data: unknown = null;

  let validJson = false;

  if (responseBody) {
    try {
      data = JSON.parse(responseBody);

      validJson = true;
    } catch {
      data = null;
    }
  }

  /* =========================================
     HANDLE BACKEND ERROR
  ========================================= */

  if (!response.ok) {
    const errorData =
      isObject(data)
        ? (data as PublicSpringError)
        : null;

    const code = getBackendErrorCode(
      errorData,
      response.status
    );

    const message =
      getPublicErrorMessage(
        code,
        response.status
      );

    const isCorsError =
      response.status === 403 &&
      responseBody
        .toLowerCase()
        .includes("invalid cors request");

    const isAccessDenied =
      response.status === 403 &&
      responseBody
        .toLowerCase()
        .includes("access denied");

    /* =========================================
       SAFE ERROR LOGGING
    ========================================= */

    console.error(
      "[Public Notes Spring API Error]",
      {
        path,

        method: "POST",

        status: response.status,

        statusText:
          response.statusText,

        contentType,

        code,

        message,

        duration:
          Date.now() - startedAt,

        ...(IS_DEVELOPMENT
          ? {
              backendOrigin:
                url.origin,

              frontendOrigin,

              hasShareToken: Boolean(
                validToken
              ),

              hasResponseBody:
                Boolean(responseBody),

              validJson,

              isCorsError,

              isAccessDenied,

              responseType: validJson
                ? "JSON"
                : responseBody
                  ? "TEXT"
                  : "EMPTY",
            }
          : {}),
      }
    );

    /* CORS REJECTION */

    if (isCorsError) {
      throw new POSApiError(
        "Spring Boot CORS configuration မှ Frontend Origin ကို ခွင့်မပြုပါ။",
        403,
        "INVALID_CORS_REQUEST"
      );
    }

    /* OTHER BACKEND ERRORS */

    throw new POSApiError(
      message,
      response.status,
      code
    );
  }

  /* =========================================
     VALIDATE SUCCESS RESPONSE
  ========================================= */

  if (
    !validJson ||
    !isObject(data)
  ) {
    console.error(
      "[Public Notes Invalid Response]",
      {
        path,

        method: "POST",

        status: response.status,

        contentType,

        duration:
          Date.now() - startedAt,

        validJson,
      }
    );

    throw new POSApiError(
      "Spring Boot API မှ JSON Response မှန်ကန်စွာ ပြန်မပေးပါ။",
      502,
      "INVALID_PUBLIC_RESPONSE"
    );
  }

  /* =========================================
     SUCCESS LOG
  ========================================= */

  if (IS_DEVELOPMENT) {
    console.log(
      "[Public Notes Spring API Success]",
      {
        path,

        method: "POST",

        status: response.status,

        duration:
          Date.now() - startedAt,
      }
    );
  }

  return data;
}

/* =========================================
   PUBLIC SHARE LINK INFO
========================================= */

export async function getPublicNoteInfo(
  token: string
): Promise<PublicNoteShareInfo> {
  const result = await publicRequest(
    `${PUBLIC_NOTES_API}/info`,
    token
  );

  const linkName = result.linkName;

  const allowImages =
    result.allowImages;

  const maxImages = result.maxImages;

  const expiresAt = result.expiresAt;

  if (
    typeof linkName !== "string" ||
    !linkName.trim() ||
    typeof allowImages !== "boolean" ||
    typeof maxImages !== "number" ||
    !Number.isInteger(maxImages) ||
    maxImages < 0 ||
    maxImages > MAX_IMAGES ||
    (allowImages && maxImages < 1) ||
    typeof expiresAt !== "number" ||
    !Number.isSafeInteger(expiresAt) ||
    expiresAt <= 0
  ) {
    throw new POSApiError(
      "Share Link အချက်အလက် မှားနေပါသည်။",
      502,
      "INVALID_SHARE_INFO_RESPONSE"
    );
  }

  return {
    linkName,

    allowImages,

    maxImages,

    expiresAt,
  };
}

/* =========================================
   PUBLIC NOTE SUBMISSION
========================================= */

export async function submitPublicNote(
  token: string,
  input: FormData
): Promise<PublicNoteSubmissionResponse> {
  validateShareToken(token);

  /* REQUEST ID */

  const requestId = validateRequestId(
    input.get("requestId")
  );

  /* NOTE TITLE */

  const title = validateTitle(
    input.get("title")
  );

  /* NOTE CONTENT */

  const content = validateContent(
    input.get("content")
  );

  /* SUBMITTED BY */

  const submittedBy = validateSubmitter(
    input.get("submittedBy")
  );

  /* IMAGE FILES */

  const images = validateImages(
    input.getAll("images")
  );

  /* REQUIRE TEXT OR IMAGE */

  if (
    !content.trim() &&
    images.length === 0
  ) {
    throw new POSApiError(
      "စာသား သို့မဟုတ် ဓာတ်ပုံ အနည်းဆုံးတစ်ခု ထည့်ပါ။",
      400,
      "INVALID_NOTE_CONTENT"
    );
  }

  /* =========================================
     BUILD MULTIPART REQUEST
  ========================================= */

  const formData = new FormData();

  formData.append(
    "requestId",
    requestId
  );

  formData.append(
    "title",
    title
  );

  formData.append(
    "content",
    content
  );

  formData.append(
    "submittedBy",
    submittedBy
  );

  for (const image of images) {
    formData.append(
      "images",
      image,
      image.name
    );
  }

  /* =========================================
     SEND TO SPRING BOOT
  ========================================= */

  const result = await publicRequest(
    `${PUBLIC_NOTES_API}/submit`,
    token,
    formData
  );

  /* =========================================
     VALIDATE SUBMISSION RESPONSE
  ========================================= */

  if (
    result.ok !== true ||
    typeof result.submittedAt !== "number" ||
    !Number.isSafeInteger(
      result.submittedAt
    ) ||
    result.submittedAt <= 0
  ) {
    throw new POSApiError(
      "မှတ်စုတင်သွင်းမှု အခြေအနေ မသေချာပါ။ မူလ Request ID ဖြင့် Retry လုပ်ပါ။",
      502,
      "INVALID_PUBLIC_SUBMISSION_RESPONSE"
    );
  }

  /* =========================================
     RETURN SAFE PUBLIC RESPONSE
  ========================================= */

  return {
    ok: true,

    message:
      "မှတ်စုကို အောင်မြင်စွာ တင်သွင်းပြီးပါပြီ။",

    submittedAt:
      result.submittedAt,
  };
}