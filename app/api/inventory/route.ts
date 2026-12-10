import { NextResponse } from "next/server";

import {
  loadInventory,
} from "@/lib/inventory/server";

import {
  POSApiError,
} from "@/lib/pos/server";

export async function GET() {
  try {
    const result = await loadInventory();

    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "no-store",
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
            "Cache-Control": "no-store",
          },
        }
      );
    }

    console.error(
      "[Inventory API Error]",
      error
    );

    return NextResponse.json(
      {
        message:
          "ကုန်ပစ္စည်းလက်ကျန်စာရင်း ရယူ၍မရပါ။",
      },
      { status: 500 }
    );
  }
}