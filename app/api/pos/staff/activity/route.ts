import { NextResponse } from "next/server";

import {
  assertPOSRequestOrigin,
  touchPOSStaffSession,
} from "@/lib/pos/staff-session";

import {
  POS_IDLE_TIMEOUT_MS,
} from "@/lib/pos/staff-types";

import {
  POSApiError,
} from "@/lib/pos/server";

/* ========================================
   RESPONSE HEADERS
======================================== */

const responseHeaders = {
  "Cache-Control": "no-store, max-age=0",
  Pragma: "no-cache",
};

/* ========================================
   STAFF ACTIVITY API

   POST /api/pos/staff/activity
======================================== */

export async function POST(
  request: Request
) {
  try {
    /* ====================================
       SAME ORIGIN SECURITY
    ==================================== */

    assertPOSRequestOrigin(request);

    /* ====================================
       UPDATE STAFF SESSION ACTIVITY

       Only an active session can be renewed.
       Expired sessions cannot be restored.
    ==================================== */

    const session =
      await touchPOSStaffSession();

    /* ====================================
       STAFF SESSION LOCKED
    ==================================== */

    if (!session) {
      return NextResponse.json(
        {
          ok: false,

          authenticated: false,

          locked: true,

          session: null,

          remainingMs: 0,

          code: "POS_STAFF_LOCKED",

          message:
            "POS Session သက်တမ်းကုန်ဆုံးသွားပါပြီ။ Staff ID ပြန်ထည့်ပေးပါ။",
        },
        {
          status: 401,

          headers: responseHeaders,
        }
      );
    }

    /* ====================================
       SESSION EXPIRATION TIME
    ==================================== */

    const now = Date.now();

    const expiresAt =
      new Date(
        session.expiresAt
      ).getTime();

    const remainingMs = Math.max(
      0,
      expiresAt - now
    );

    /* ====================================
       VALIDATE EXPIRATION
    ==================================== */

    if (
      !Number.isFinite(remainingMs) ||
      remainingMs <= 0
    ) {
      return NextResponse.json(
        {
          ok: false,

          authenticated: false,

          locked: true,

          session: null,

          remainingMs: 0,

          code: "POS_STAFF_LOCKED",

          message:
            "Staff Session သက်တမ်းကုန်ဆုံးပါပြီ။",
        },
        {
          status: 401,

          headers: responseHeaders,
        }
      );
    }

    /* ====================================
       ACTIVITY SUCCESS RESPONSE
    ==================================== */

    return NextResponse.json(
      {
        ok: true,

        authenticated: true,

        locked: false,

        staff: session.staff,

        session,

        remainingMs,

        lastActivityAt:
          session.lastActivityAt,

        expiresAt:
          session.expiresAt,

        idleTimeoutMs:
          POS_IDLE_TIMEOUT_MS,

        serverTime:
          new Date(now).toISOString(),
      },
      {
        status: 200,

        headers: responseHeaders,
      }
    );
  } catch (error) {
    /* ====================================
       KNOWN API ERROR
    ==================================== */

    if (error instanceof POSApiError) {
      return NextResponse.json(
        {
          ok: false,

          authenticated: false,

          locked: true,

          session: null,

          code:
            error.code ||
            "STAFF_ACTIVITY_ERROR",

          message:
            error.status >= 500
              ? "Staff Session သက်တမ်းတိုး၍ မရပါ။"
              : error.message,
        },
        {
          status: error.status,

          headers: responseHeaders,
        }
      );
    }

    /* ====================================
       UNKNOWN SERVER ERROR
    ==================================== */

    console.error(
      "[POS Staff Activity Error]",
      error instanceof Error
        ? error.name
        : "UnknownError"
    );

    return NextResponse.json(
      {
        ok: false,

        authenticated: false,

        locked: true,

        session: null,

        code: "STAFF_ACTIVITY_ERROR",

        message:
          "Staff Activity သိမ်းဆည်း၍ မရပါ။",
      },
      {
        status: 500,

        headers: responseHeaders,
      }
    );
  }
}