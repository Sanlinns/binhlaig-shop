import { connection, NextResponse } from "next/server";
import { POSApiError } from "@/lib/pos/server";
import { loadShopReport } from "@/lib/reports/server";

function reply(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: {
    "Cache-Control": "private, no-store", Vary: "Cookie",
  } });
}

export async function GET(request: Request) {
  await connection();
  const params = new URL(request.url).searchParams;
  const days = params.get("days") ?? "7";
  const end = params.get("end") || "";
  if (!["1","7","15","30"].includes(days) ||
      (end && (!/^\d{4}-\d{2}-\d{2}$/.test(end) || !Number.isFinite(Date.parse(end)) ||
        new Date(end).toISOString().slice(0,10) !== end))) {
    return reply({code:"INVALID_RANGE"},400);
  }
  try {
    return reply(await loadShopReport(Number(days), end));
  } catch (e) {
    if (e instanceof POSApiError) {
      const status = e.status >= 400 && e.status <= 599 ? e.status : 502;
      return reply({code:e.code || "REPORT_UPSTREAM_ERROR"}, status);
    }
    console.error("[Reports] Failed to process receipts", e instanceof Error ? e.name : "Unknown");
    return reply({code:"REPORT_LOAD_FAILED"},500);
  }
}
