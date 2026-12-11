import { NextResponse } from "next/server";

import {
  createPOSStaffSession,
  assertPOSRequestOrigin,
} from "@/lib/pos/staff-session";

import {
  POS_IDLE_TIMEOUT_MS,
  parsePOSStaffId,
  type POSStaffLoginResponse,
} from "@/lib/pos/staff-types";

import { POSApiError } from "@/lib/pos/server";

/* ========================================
   STAFF LOGIN API
   POST /api/pos/staff/login
======================================== */

export async function POST(request: Request) {
  try {
    assertPOSRequestOrigin(request);

    /* ====================================
       CONTENT TYPE
    ==================================== */

    const contentType =
      request.headers.get("content-type");

    if (
      !contentType?.startsWith(
        "application/json"
      )
    ) {
      return NextResponse.json(
        {
          ok: false,

          code: "INVALID_CONTENT_TYPE",

          message: "Request Format မမှန်ပါ။",
        },
        {
          status: 415,

          headers: {
            "Cache-Control": "no-store",
          },
        }
      );
    }

    /* ====================================
       READ REQUEST
    ==================================== */

    const body = await request
      .json()
      .catch(() => null);

    const staffId = parsePOSStaffId(
      body?.staffId
    );

    if (!staffId) {
      return NextResponse.json(
        {
          ok: false,

          code: "INVALID_STAFF_ID",

          message: "Staff ID မှန်ကန်စွာ ထည့်ပါ။",
        },
        {
          status: 400,

          headers: {
            "Cache-Control": "no-store",
          },
        }
      );
    }

    /* ====================================
       CREATE STAFF SESSION
    ==================================== */

    const session =
      await createPOSStaffSession(
        staffId
      );

    /* ====================================
       SUCCESS RESPONSE
    ==================================== */

    const response: POSStaffLoginResponse = {
      ok: true,

      staff: session.staff,

      session,

      idleTimeoutMs:
        POS_IDLE_TIMEOUT_MS,
    };

    return NextResponse.json(
      response,
      {
        status: 200,

        headers: {
          "Cache-Control": "no-store",
        },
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

          code:
            error.code ||
            "STAFF_LOGIN_FAILED",

          message:
            error.status >= 500
              ? "Staff Login Service နှင့် ချိတ်ဆက်၍ မရပါ။"
              : error.message,
        },
        {
          status: error.status,

          headers: {
            "Cache-Control": "no-store",
          },
        }
      );
    }

    /* ====================================
       UNKNOWN SERVER ERROR
    ==================================== */

    console.error(
      "[POS Staff Login Error]",
      error instanceof Error
        ? error.name
        : "UnknownError"
    );

    return NextResponse.json(
      {
        ok: false,

        code: "INTERNAL_SERVER_ERROR",

        message:
          "Staff Login ဝင်၍ မရပါ။ ပြန်ကြိုးစားပါ။",
      },
      {
        status: 500,

        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }
}