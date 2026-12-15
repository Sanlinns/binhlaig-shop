import { connection, NextResponse } from "next/server";

import {
  getPOSStaffSession,
} from "@/lib/pos/staff-session";

import {
  POS_IDLE_TIMEOUT_MS,
  type POSStaffSessionResponse,
} from "@/lib/pos/staff-types";

import {
  POSApiError,
} from "@/lib/pos/server";

/* ========================================
   RESPONSE HEADERS
======================================== */

const responseHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  Pragma: "no-cache",
};

/* ========================================
   GET STAFF SESSION

   GET /api/pos/staff/session
======================================== */

export async function GET() {
  await connection();

  try {
    /* ====================================
       READ CURRENT STAFF SESSION
    ==================================== */

    const session =
      await getPOSStaffSession();

    /* ====================================
       SESSION NOT FOUND / EXPIRED
    ==================================== */

    if (!session) {
      const response: POSStaffSessionResponse = {
        ok: true,

        authenticated: false,

        session: null,
      };

      return NextResponse.json(
        {
          ...response,

          locked: true,

          idleTimeoutMs:
            POS_IDLE_TIMEOUT_MS,

          remainingMs: 0,

          serverTime:
            new Date().toISOString(),
        },
        {
          status: 200,

          headers: responseHeaders,
        }
      );
    }

    /* ====================================
       CALCULATE REMAINING TIME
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
       SESSION EXPIRED
    ==================================== */

    if (
      !Number.isFinite(remainingMs) ||
      remainingMs <= 0
    ) {
      return NextResponse.json(
        {
          ok: true,

          authenticated: false,

          locked: true,

          session: null,

          remainingMs: 0,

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
    }

    /* ====================================
       ACTIVE STAFF SESSION
    ==================================== */

    const response: POSStaffSessionResponse = {
      ok: true,

      authenticated: true,

      session,
    };

    return NextResponse.json(
      {
        ...response,

        locked: false,

        staff: session.staff,

        remainingMs,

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
            "STAFF_SESSION_ERROR",

          message:
            error.status >= 500
              ? "Staff Session စစ်ဆေး၍ မရပါ။"
              : error.message,
        },
        {
          status: error.status,

          headers: responseHeaders,
        }
      );
    }

    /* ====================================
       UNKNOWN ERROR
    ==================================== */

    console.error(
      "[POS Staff Session Error]",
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

        code: "STAFF_SESSION_ERROR",

        message:
          "Staff Session အခြေအနေကို စစ်ဆေး၍ မရပါ။",
      },
      {
        status: 500,

        headers: responseHeaders,
      }
    );
  }
}