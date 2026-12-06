import { NextResponse } from "next/server";

import {
  getPOSSession,
  springRequest,
  verifyPOSOrigin,
  POSApiError,
} from "@/lib/pos/server";

interface Context {
  params: Promise<{
    receiptNo: string;
  }>;
}

export async function DELETE(
  request: Request,
  context: Context
) {
  try {
    verifyPOSOrigin(request);

    const { receiptNo } = await context.params;

    if (!receiptNo?.trim()) {
      return NextResponse.json(
        {
          message: "Receipt No မရှိပါ။",
        },
        { status: 400 }
      );
    }

    const { token } = await getPOSSession();

    const data = await springRequest(
      `/api/pos/receipts/${encodeURIComponent(receiptNo)}`,
      token,
      {
        method: "DELETE",
      }
    );

    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if (error instanceof POSApiError) {
      return NextResponse.json(
        {
          message: error.message,
          code: error.code,
        },
        {
          status: error.status,
        }
      );
    }

    console.error("[DELETE SALES ERROR]", error);

    return NextResponse.json(
      {
        message: "အရောင်းစာရင်း ဖျက်၍ မရပါ။",
        code: "DELETE_SALES_FAILED",
      },
      {
        status: 500,
      }
    );
  }
}