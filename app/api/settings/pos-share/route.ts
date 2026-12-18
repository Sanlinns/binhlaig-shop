import { assertAuthOrigin, AuthError } from "@/lib/auth";
import { manageShare } from "@/lib/pos/share";
import { POSApiError } from "@/lib/pos/server";
import { parsePOSStaffId } from "@/lib/pos/staff-types";

export async function POST(req:Request){
  const headers={"Cache-Control":"private, no-store"};
  let action="unknown";
  try {
    assertAuthOrigin(req);
    const body=await req.json().catch(()=>null);
    if(["status","create","revoke"].includes(body?.action)) action=body.action;
    const data=await manageShare(body?.action,parsePOSStaffId(body?.staffId),body?.password,body?.grantId);
    return Response.json(data,{headers});
  } catch(e) {
    const known=e instanceof AuthError || e instanceof POSApiError;
    const code=known ? e.code : "SHARE_UNEXPECTED";
    console.error("[POS Share Settings]",{action,code,type:e instanceof Error?e.constructor.name:"unknown"});
    return Response.json({code,message:known?e.message:"POS Link လုပ်ဆောင်ချက် မအောင်မြင်ပါ။"},{status:known?e.status:503,headers});
  }
}

