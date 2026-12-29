import { NextResponse } from "next/server";
import { POSApiError, verifyPOSOrigin } from "@/lib/pos/server";
import { purchaseRequest } from "@/lib/purchases/server";

function reply(data: unknown, status = 200) {
  return NextResponse.json(data, {status, headers: {"Cache-Control":"private, no-store"}});
}

export async function DELETE(request: Request) {
  try {
    verifyPOSOrigin(request);
    const params = new URL(request.url).searchParams;
    const id = params.get("id") ?? "";
    const version = params.get("version") ?? "";
    const purchaseNo = params.get("purchaseNo") ?? "";
    if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id)) ||
        !/^(0|[1-9]\d*)$/.test(version) || !Number.isSafeInteger(Number(version)) ||
        !purchaseNo.trim() || purchaseNo.length > 64) return reply({code:"INVALID_DRAFT"},400);
    const query = new URLSearchParams({version,purchaseNo});
    const result = await purchaseRequest("/api/purchases/"+id+"?"+query, "DELETE");
    if (result?.deleted !== true || result.id !== Number(id) || result.purchaseNo !== purchaseNo)
      return reply({code:"DELETE_NOT_CONFIRMED"},502);
    return reply({id:result.id, deleted:true, purchaseNo});
  } catch (err) {
    if (err instanceof POSApiError) return reply({code:err.code || "DELETE_FAILED"},err.status);
    return reply({code:"DELETE_NOT_CONFIRMED"},502);
  }
}