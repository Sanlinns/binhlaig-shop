import type {
  PageResult,
} from "./types";

/* ========================================
   PURCHASE ERROR
======================================== */

export class PurchaseError extends Error {
  constructor(
    message: string,

    public uncertain: boolean,

    public status: number
  ) {
    super(message);

    this.name = "PurchaseError";
  }
}

/* ========================================
   CLIENT API
======================================== */

export async function api<T>(
  path: string,

  body?: unknown
): Promise<T> {
  const mutation = body !== undefined;

  let response: Response;

  try {
    response = await fetch(
      `/api/purchase-module/${path}`,
      {
        cache: "no-store",

        credentials: "same-origin",

        ...(mutation
          ? {
              method: "POST",

              headers: {
                "Content-Type":
                  "application/json",
              },

              body: JSON.stringify(body),
            }
          : {}),
      }
    );

  } catch {
    throw new PurchaseError(
      mutation
        ? "Network Error ဖြစ်နေပါသည်။ မူလ Request ID ဖြင့်သာ ပြန်စမ်းပါ။"
        : "Server နှင့် ချိတ်ဆက်၍ မရပါ။",

      mutation,

      0
    );
  }

  const data = await response
    .json()
    .catch(() => null);

  if (
    !response.ok ||
    data === null ||
    data?.ok === false
  ) {
    throw new PurchaseError(
      data?.message ||
        `HTTP ${response.status}`,

      mutation &&
        (
          data?.uncertain === true ||
          response.status >= 500 ||
          response.ok ||
          data === null
        ),

      response.status
    );
  }

  return data as T;
}

/* ========================================
   PAGINATION VALIDATION
======================================== */

export function pageResult<T>(
  value: unknown
): PageResult<T> {
  if (
    !value ||
    typeof value !== "object"
  ) {
    throw new Error(
      "Invalid pagination response."
    );
  }

  const result =
    value as PageResult<T>;

  if (
    !Array.isArray(result.content) ||
    !Number.isSafeInteger(result.totalPages) ||
    !Number.isSafeInteger(result.totalElements) ||
    result.totalPages < 0 ||
    result.totalElements < 0
  ) {
    throw new Error(
      "Backend pagination contract မကိုက်ညီပါ။"
    );
  }

  return result;
}