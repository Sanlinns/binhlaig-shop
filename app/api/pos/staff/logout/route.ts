import { NextResponse } from "next/server";

import {
  destroyPOSStaffSession,
  assertPOSRequestOrigin,
} from "@/lib/pos/staff-session";

import type {
  POSStaffLogoutResponse,
} from "@/lib/pos/staff-types";

import { POSApiError } from "@/lib/pos/server";

/* ========================================
   STAFF LOGOUT API
   POST /api/pos/staff/logout
======================================== */

export async function POST(request: Request) {
  try {
    assertPOSRequestOrigin(request);

    /* ====================================
       DESTROY STAFF SESSION
    ==================================== */

    await destroyPOSStaffSession();

    /* ====================================
       SUCCESS RESPONSE
    ==================================== */

    const response: POSStaffLogoutResponse = {
      ok: true,

      locked: true,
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
    if (error instanceof POSApiError) {
      return NextResponse.json(
        {
          ok: false,

          code:
            error.code ||
            "STAFF_LOGOUT_FAILED",

          message:
            error.status >= 500
              ? "Staff Session ပိတ်၍ မရသေးပါ။"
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

    console.error(
      "[POS Staff Logout Error]",
      error instanceof Error
        ? error.name
        : "UnknownError"
    );

    return NextResponse.json(
      {
        ok: false,

        code: "STAFF_LOGOUT_FAILED",

        message:
          "Staff Session ပိတ်၍ မရပါ။ ပြန်ကြိုးစားပါ။",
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