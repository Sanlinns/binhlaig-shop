import { connection, NextResponse } from "next/server";

import {
  getPOSSession,
  loadPOSProducts,
  POSApiError,
} from "@/lib/pos/server";

export async function GET() {
  await connection();

  try {
    const { token } = await getPOSSession();

    const products =
      await loadPOSProducts(token);

    return NextResponse.json(
      { products },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch (error) {
    if (error instanceof POSApiError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    console.error("POS products error:", error);

    return NextResponse.json(
      {
        message: "ကုန်ပစ္စည်းစာရင်း ရယူ၍မရပါ။",
      },
      { status: 500, headers: { "Cache-Control": "private, no-store" } }
    );
  }
}