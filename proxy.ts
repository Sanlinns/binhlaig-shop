import {
  NextResponse,
  type NextRequest,
} from "next/server";

import {
  assertAuthOrigin,
  AuthError,
  authErrorResponse,
} from "@/lib/auth";

import {
  cookieOptions,
  deviceCookie,
  openSession,
  sealSession,
  sessionCookie,
} from "@/lib/shop-session";

import {
  refreshSession,
} from "@/lib/spring-sign-in";

/* =========================================
   SESSION REFRESH CONFIGURATION
========================================= */

const REFRESH_BEFORE_EXPIRY = 30_000;

/* =========================================
   PROXY
========================================= */

export async function proxy(
  request: NextRequest
) {
  const pathname = request.nextUrl.pathname;

  const isApiRoute =
    pathname.startsWith("/api/");

  const isAuthRoute =
    pathname.startsWith("/api/auth/");

  const isSessionRoute =
    pathname === "/api/auth/session";

  /* =========================================
     SKIP AUTHENTICATION ENDPOINTS
  ========================================= */

  if (isAuthRoute && !isSessionRoute) {
    return NextResponse.next();
  }

  try {
    /* =========================================
       READ CURRENT SESSION
    ========================================= */

    const sessionValue =
      request.cookies.get(sessionCookie)?.value;

    const deviceValue =
      request.cookies.get(deviceCookie)?.value;

    const current = openSession(
      sessionValue,
      deviceValue
    );

    /* =========================================
       NO SESSION
    ========================================= */

    if (!current || !current.refreshToken) {
      return NextResponse.next();
    }

    /* =========================================
       CHECK ACCESS TOKEN EXPIRATION
    ========================================= */

    const shouldRefresh =
      current.accessExpiresAt <=
      Date.now() + REFRESH_BEFORE_EXPIRY;

    if (!shouldRefresh) {
      return NextResponse.next();
    }

    /* =========================================
       VALIDATE REQUEST ORIGIN
    ========================================= */

    if (
      request.method !== "GET" &&
      request.method !== "HEAD"
    ) {
      assertAuthOrigin(request);
    }

    /* =========================================
       REFRESH SPRING BOOT SESSION
    ========================================= */

    const updated = await refreshSession(
      current
    );

    /* =========================================
       ENCRYPT UPDATED SESSION
    ========================================= */

    const value = sealSession(updated);

    /* =========================================
       UPDATE CURRENT REQUEST COOKIE
    ========================================= */

    request.cookies.set(
      sessionCookie,
      value
    );

    const requestHeaders = new Headers(
      request.headers
    );

    requestHeaders.set(
      "cookie",
      request.cookies.toString()
    );

    /* =========================================
       CONTINUE CURRENT REQUEST
    ========================================= */

    const response = NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });

    /* =========================================
       UPDATE BROWSER SESSION COOKIE
    ========================================= */

    response.cookies.set(
      sessionCookie,
      value,
      {
        ...cookieOptions(),
        expires: new Date(
          updated.expiresAt
        ),
      }
    );

    /* =========================================
       PREVENT SESSION CACHING
    ========================================= */

    response.headers.set(
      "Cache-Control",
      "private, no-store"
    );

    return response;
  } catch (error) {
    /* =========================================
       EXPIRED PAGE SESSION
    ========================================= */

    if (
      !isApiRoute &&
      error instanceof AuthError &&
      error.status === 401
    ) {
      return NextResponse.redirect(
        new URL(
          "/sign-in?expired=1",
          request.url
        )
      );
    }

    /* =========================================
       API ERROR RESPONSE
    ========================================= */

    return authErrorResponse(error);
  }
}

/* =========================================
   PROXY ROUTE MATCHER
========================================= */

export const config = {
  matcher: [
    // Dashboard
    "/dashboard/:path*",

    // Shop
    "/shop/:path*",

    // Code Notes
    "/note/:path*",

    // All API Routes
    "/api/:path*",
  ],
};