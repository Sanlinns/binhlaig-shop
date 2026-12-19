import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { assertAuthOrigin, AuthError } from "@/lib/auth";
import { cookieOptions } from "@/lib/shop-session";
import { exchange, authorize, visitorCookie } from "@/lib/pos/share";
import { checkout } from "@/lib/pos/checkout-handler";
import { POSApiError, loadPOSProducts, springRequest } from "@/lib/pos/server";
import { POS_IDLE_TIMEOUT_MS, parsePOSStaffId } from "@/lib/pos/staff-types";

type Params={params:Promise<{action:string}>};
const key="mini_pos_idle";
const headers={"Cache-Control":"private, no-store"};
function send(data:unknown,status=200){return Response.json(data,{status,headers});}
function sign(binding:string,text:string){
  return createHmac("sha256",process.env.SHOP_SESSION_SECRET!).update("visitor-v1|"+binding+"|"+text).digest("base64url");
}
const locked=()=>new POSApiError("Staff ID ပြန်ထည့်ပါ။",401,"POS_STAFF_LOCKED");

async function handle(req:Request,ctx:Params){
  await connection();
  try {
    const {action}=await ctx.params;
    const isPost=req.method==="POST";
    if (isPost) assertAuthOrigin(req);
    if (!(isPost?["exchange","login","activity","logout","checkout"]:["products","session","receipt","currency"]).includes(action))
      return send({ok:false},405);
    const jar=await cookies();
    const clear=()=>jar.set(key,"",{...cookieOptions(),maxAge:0});
    if(action==="exchange"){
      const body=await req.json().catch(()=>null);
      const pair=await exchange(body?.code);
      jar.set(visitorCookie,pair.value,{...cookieOptions(),expires:pair.expires});
      clear();
      return send({ok:true});
    }
    if(action==="logout"){clear();return send({ok:true,locked:true});}
    const value=jar.get(visitorCookie)?.value;
    const grant=await authorize(value);
    const {staff,binding,token}=grant;
    if(action==="currency") return send({currency:grant.currency});
    function write(login:number,now:number){
      const end=Math.min(grant.expires,now+POS_IDLE_TIMEOUT_MS);
      if(end<=Date.now())throw locked();
      const text=[login,now,end].join(".");
      jar.set(key,text+"."+sign(binding,text),{...cookieOptions(),expires:new Date(end)});
      return view(login,now,end);
    }
    function view(login:number,time:number,end:number){
      return {staff,loginAt:new Date(login).toISOString(),lastActivityAt:new Date(time).toISOString(),expiresAt:new Date(end).toISOString()};
    }
    function current(){
      const raw=jar.get(key)?.value ?? "";
      const parts=raw.split(".");
      if(parts.length!==4)throw locked();
      const sig=Buffer.from(parts[3]);
      const expected=Buffer.from(sign(binding,parts.slice(0,3).join(".")));
      if(sig.length!==expected.length || !timingSafeEqual(sig,expected))throw locked();
      const [login,time,end]=parts.map(Number);
      if(!(end>Date.now()) || end>grant.expires)throw locked();
      return view(login,time,end);
    }
    if(action==="login"){
      const body=await req.json().catch(()=>null);
      if(parsePOSStaffId(body?.staffId)!==staff.staffId) throw new POSApiError("Staff ID စစ်ဆေးပါ။",403,"STAFF_UNAVAILABLE");
      const now=Date.now();
      return send({ok:true,staff,session:write(now,now),idleTimeoutMs:POS_IDLE_TIMEOUT_MS});
    }
    if(action==="checkout"){
      let first=true;
      return await checkout(req,{token,currency:grant.currency,verify:async()=>{
        if (first) { first=false; return current(); }
        const fresh=await authorize(value);
        if(fresh.binding!==binding || fresh.staff.id!==staff.id || fresh.staff.role!==staff.role) throw locked();
        return current();
      }});
    }
    const session=current();
    if(action==="products")return send({products:await loadPOSProducts(token)});
    if(action==="receipt"){
      const info=await springRequest("/api/receipt-settings/my-shop",token);
      if(info?.shopId!==staff.shopId) throw locked();
      const {shopId,shopName,address,phone,secondPhone,footerMessage,ads}=info;
      return send({shopId,shopName,address,phone,secondPhone,footerMessage,ads:Array.isArray(ads)?ads:[]});
    }
    const result=action==="activity"?write(Date.parse(session.loginAt),Date.now()):session;
    return send({ok:true,authenticated:true,locked:false,staff,session:result,remainingMs:Date.parse(result.expiresAt)-Date.now(),idleTimeoutMs:POS_IDLE_TIMEOUT_MS});
  }catch(e){
    const known=e instanceof POSApiError || e instanceof AuthError;
    return send({ok:false,locked:true,code:known?e.code:"SHARE_ERROR",message:known?e.message:"POS ချိတ်ဆက်၍ မရပါ။" },known?e.status:503);
  }
}
export {handle as POST,handle as GET};
