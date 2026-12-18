import { assertAuthOrigin, AuthError } from "@/lib/auth";
import { manageShare } from "@/lib/pos/share";
import { POSApiError } from "@/lib/pos/server";
import { parsePOSStaffId } from "@/lib/pos/staff-types";

export async function POST(req:Request){
  const headers={"Cache-Control":"private, no-store"};
  try {
    assertAuthOrigin(req);
    const body=await req.json().catch(()=>null);
    const data=await manageShare(body?.action,parsePOSStaffId(body?.staffId),body?.password);
    return Response.json(data,{headers});
  } catch(e) {
    const known=e instanceof AuthError || e instanceof POSApiError;
    return Response.json({message:known?e.message:"Link သိမ်း၍ မရပါ။ Private Blob ချိတ်ဆက်မှုကို စစ်ဆေးပါ။"},{status:known?e.status:503,headers});
  }
}
