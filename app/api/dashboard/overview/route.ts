import { connection, NextResponse } from "next/server";

import { loadDashboardOverview } from "@/lib/dashboard/server";
import { POSApiError } from "@/lib/pos/server";

const noStoreHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
};

export async function GET() {
  await connection();

  try {
    const overview = await loadDashboardOverview();

    return NextResponse.json(overview, {
      status: 200,
      headers: noStoreHeaders,
    });
  } catch (error) {
    console.error("[Dashboard Overview API Error]", error);

    if (error instanceof POSApiError) {
      return NextResponse.json(
        {
          message: error.message,
          code: error.code ?? "POS_API_ERROR",
          status: error.status,
        },
        {
          status: error.status,
          headers: noStoreHeaders,
        }
      );
    }

    return NextResponse.json(
      {
        message: "Dashboard Data ရယူ၍ မရပါ။",
        code: "DASHBOARD_OVERVIEW_ERROR",
      },
      {
        status: 500,
        headers: noStoreHeaders,
      }
    );
  }
}