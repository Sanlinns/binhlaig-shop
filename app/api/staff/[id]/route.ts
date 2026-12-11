import { NextResponse } from "next/server";

import {
  updateStaff,
  deleteStaff,
} from "@/lib/staff/server";

import {
  POSApiError,
  verifyPOSOrigin,
} from "@/lib/pos/server";

/* ========================================
   CONFIGURATION
======================================== */

const headers = {
  "Cache-Control": "private, no-store",
};

const isDevelopment =
  process.env.NODE_ENV === "development";

interface Context {
  params: Promise<{
    id: string;
  }>;
}

/* ========================================
   RESPONSE
======================================== */

function jsonResponse(
  data: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(data, {
    status,
    headers,
  });
}

/* ========================================
   VALIDATE ID
======================================== */

function validateId(value: string) {
  const id = Number(value);

  if (
    !/^\d+$/.test(value) ||
    !Number.isSafeInteger(id) ||
    id <= 0
  ) {
    throw new POSApiError(
      "Staff ID မမှန်ပါ။",
      400,
      "INVALID_STAFF_ID"
    );
  }

  return id;
}

/* ========================================
   UPDATE STAFF
======================================== */

export async function PUT(
  request: Request,
  { params }: Context
) {
  try {
    verifyPOSOrigin(request);

    const { id } = await params;

    const staffId = validateId(id);

    const input = await request
      .json()
      .catch(() => null);

    const staff = await updateStaff(
      staffId,
      input
    );

    return jsonResponse({
      ok: true,
      code: "STAFF_UPDATED",
      staff,
    });
  } catch (error) {
    console.error(
      "[Staff Update Error]",
      error instanceof Error
        ? error.message
        : "Unknown Error"
    );

    if (error instanceof POSApiError) {
      return jsonResponse(
        {
          ok: false,
          message: error.message,
          code: error.code,
        },
        error.status
      );
    }

    return jsonResponse(
      {
        ok: false,
        code: "STAFF_UPDATE_ERROR",
        message:
          "ဝန်ထမ်းအချက်အလက် ပြင်ဆင်၍ မရပါ။",
      },
      500
    );
  }
}

/* ========================================
   DELETE STAFF
======================================== */

export async function DELETE(
  request: Request,
  { params }: Context
) {
  const startedAt = Date.now();

  let stage = "ORIGIN_VALIDATION";

  let staffId: number | null = null;

  let submitted = false;

  try {
    /* ====================================
       ORIGIN VALIDATION
    ==================================== */

    verifyPOSOrigin(request);

    /* ====================================
       STAFF ID VALIDATION
    ==================================== */

    stage = "STAFF_ID_VALIDATION";

    const { id } = await params;

    staffId = validateId(id);

    console.log("[Staff Delete Request]", {
      staffId,
    });

    /* ====================================
       FUNCTION VALIDATION
    ==================================== */

    stage = "DELETE_FUNCTION_VALIDATION";

    if (typeof deleteStaff !== "function") {
      throw new POSApiError(
        "lib/staff/server.ts မှာ deleteStaff function မရှိပါ။",
        500,
        "DELETE_FUNCTION_NOT_FOUND"
      );
    }

    /* ====================================
       DELETE STAFF REQUEST
    ==================================== */

    stage = "STAFF_DELETE_REQUEST";

    submitted = true;

    await deleteStaff(staffId);

    /* ====================================
       DELETE SUCCESS
    ==================================== */

    stage = "COMPLETED";

    console.log(
      "[Staff Delete Completed]",
      {
        staffId,
        duration:
          Date.now() - startedAt,
      }
    );

    return jsonResponse({
      ok: true,

      code: "STAFF_DELETED",

      message:
        "ဝန်ထမ်းကို ဖျက်သိမ်းပြီးပါပြီ။",

      id: staffId,

      uncertain: false,
    });

  } catch (error) {

    /* ====================================
       READ ORIGINAL ERROR
    ==================================== */

    const message =
      error instanceof Error
        ? error.message
        : "Unknown Staff Delete Error";

    const status =
      error instanceof POSApiError
        ? error.status
        : 500;

    const code =
      error instanceof POSApiError
        ? error.code
        : "STAFF_DELETE_ERROR";

    const uncertain =
      submitted && status >= 500;

    /* ====================================
       TERMINAL DEBUG LOG
    ==================================== */

    console.error(
      "[Staff Delete Error]",
      {
        staffId,

        stage,

        status,

        code,

        message,

        uncertain,

        duration:
          Date.now() - startedAt,
      }
    );

    /* ====================================
       DEVELOPMENT STACK TRACE
    ==================================== */

    if (
      isDevelopment &&
      error instanceof Error
    ) {
      console.error(
        "[Staff Delete Stack]",
        error.stack
      );
    }

    /* ====================================
       ERROR RESPONSE
    ==================================== */

    return jsonResponse(
      {
        ok: false,

        code,

        stage,

        status,

        uncertain,

        message: isDevelopment
          ? `${message}\nStage: ${stage}\nCode: ${code}`
          : uncertain
            ? "ဖျက်သိမ်းမှု အခြေအနေ မသေချာပါ။ Staff List ကို ပြန်စစ်ဆေးပါ။"
            : status < 500
              ? message
              : "ဝန်ထမ်းကို ဖျက်သိမ်း၍ မရပါ။",
      },

      status
    );
  }
}