import { connection, NextResponse } from "next/server";

import { loadSales } from "@/lib/sales/server";
import { POSApiError } from "@/lib/pos/server";

export async function GET() {
  await connection();

  try {
    const data = await loadSales();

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
          headers: {
            "Cache-Control": "private, no-store",
          },
        }
      );
    }

    console.error("[Sales API Error]", error);

    return NextResponse.json(
      {
        message: "အရောင်းစာရင်း ရယူ၍ မရပါ။",
        code: "SALES_LOAD_FAILED",
      },
      {
        status: 500,
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  }
}