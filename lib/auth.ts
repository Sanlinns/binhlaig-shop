import "server-only";

export class AuthError extends Error {
  constructor(message: string, public status: number, public code: string) {
    super(message);
    this.name = "AuthError";
  }
}

export function authOrigin() {
  const value = process.env.SHOP_APP_ORIGIN;
  if (!value) throw new AuthError("Shop Origin configuration မရှိပါ။", 503, "AUTH_CONFIG_MISSING");
  const url = new URL(value);
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(url.hostname)) {
    throw new AuthError("HTTPS Shop Origin လိုအပ်ပါသည်။", 503, "AUTH_CONFIG_INVALID");
  }
  return url.origin;
}

export function assertAuthOrigin(request: Request) {
  if (request.headers.get("origin") !== authOrigin()) {
    throw new AuthError("ဤ Request ကို ခွင့်မပြုပါ။", 403, "INVALID_ORIGIN");
  }
}

export async function authRequest(path: string, options: RequestInit = {}) {
  const base = process.env.SPRING_API_BASE_URL;
  if (!base) throw new AuthError("Spring API configuration မရှိပါ။", 503, "AUTH_CONFIG_MISSING");
  try {
    return await fetch(new URL(path, base), {
      ...options, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
    });
  } catch (error) {
    const timeout = error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name);
    throw new AuthError(
      timeout ? "Server ချိတ်ဆက်မှု အချိန်ကြာမြင့်နေပါသည်။ ပြန်ကြိုးစားပါ။" : "Server နှင့် ချိတ်ဆက်၍ မရပါ။ ခဏနေ ပြန်ကြိုးစားပါ။",
      timeout ? 504 : 503, timeout ? "CONNECTION_TIMEOUT" : "SERVER_CONNECTION_ERROR",
    );
  }
}

export function authErrorResponse(error: unknown) {
  const known = error instanceof AuthError;
  return Response.json({ ok: false, message: known ? error.message : "အကောင့် ချိတ်ဆက်မှုကို ပြန်စစ်ပေးပါ။", code: known ? error.code : "AUTH_ERROR" }, {
    status: known ? error.status : 503, headers: { "Cache-Control": "private, no-store" },
  });
}
