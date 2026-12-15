import { connection, NextResponse } from "next/server";

import {
  loadStaff,
  createStaff,
} from "@/lib/staff/server";

import {
  POSApiError,
  verifyPOSOrigin,
} from "@/lib/pos/server";

const headers = {
  "Cache-Control": "private, no-store",
};

function errorResponse(error: unknown) {
  if (error instanceof POSApiError) {
    return NextResponse.json(
      {
        message: error.message,
        code: error.code,
      },
      {
        status: error.status,
        headers,
      }
    );
  }

  return NextResponse.json(
    {
      message: "Staff API Error ဖြစ်နေပါသည်။",
    },
    {
      status: 500,
      headers,
    }
  );
}

/* ========================================
   GET STAFF
======================================== */

export async function GET() {
  await connection();

  try {
    const staff = await loadStaff();

    return NextResponse.json(
      { staff },
      { headers }
    );
  } catch (error) {
    return errorResponse(error);
  }
}

/* ========================================
   CREATE STAFF
======================================== */

export async function POST(request: Request) {
  try {
    verifyPOSOrigin(request);

    const input = await request.json()
      .catch(() => null);

    const staff = await createStaff(input);

    return NextResponse.json(
      { staff },
      {
        status: 201,
        headers,
      }
    );
  } catch (error) {
    return errorResponse(error);
  }
}