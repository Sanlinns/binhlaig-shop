import { NextResponse, type NextRequest } from "next/server";
import { assertAuthOrigin, AuthError, authErrorResponse } from "@/lib/auth";
import { cookieOptions, deviceCookie, openSession, sealSession, sessionCookie } from "@/lib/shop-session";
import { refreshSession } from "@/lib/spring-sign-in";

export async function proxy(request: NextRequest) {
  // Origin validation remains in every mutation handler. Refresh happens before
  // dispatch, so Server Components only read cookies and mutations never replay.
  if (request.nextUrl.pathname.startsWith("/api/auth/") && request.nextUrl.pathname !== "/api/auth/session") return NextResponse.next();
  try {
    const current = openSession(request.cookies.get(sessionCookie)?.value, request.cookies.get(deviceCookie)?.value);
    if (!current || !current.refreshToken || current.accessExpiresAt > Date.now() + 30_000) return NextResponse.next();
    // Do not let cross-site mutation requests rotate a valid session.
    if (!["GET", "HEAD"].includes(request.method)) {
      assertAuthOrigin(request);
    }
    const updated = await refreshSession(current);
    const value = sealSession(updated);
    request.cookies.set(sessionCookie, value);
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("cookie", request.cookies.toString());
    const response = NextResponse.next({ request: { headers: requestHeaders } });
    response.cookies.set(sessionCookie, value, { ...cookieOptions(), expires: new Date(updated.expiresAt) });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    if (!request.nextUrl.pathname.startsWith("/api/") && error instanceof AuthError && error.status === 401) {
      return NextResponse.redirect(new URL("/sign-in?expired=1", request.url));
    }
    return authErrorResponse(error);
  }
}

export const config = { matcher: ["/dashboard/:path*", "/shop/:path*", "/api/:path*"] };
