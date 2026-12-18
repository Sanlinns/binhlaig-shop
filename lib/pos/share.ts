import "server-only";
import { get, put } from "@vercel/blob";
import { createHash, randomBytes } from "node:crypto";
import { authOrigin, authRequest } from "@/lib/auth";
import { getSession } from "@/lib/session";
import { validateSpringAccess } from "@/lib/spring-access";
import { openSession, sealSession, tokenClaims, type SessionData } from "@/lib/shop-session";
import { refreshSession, springSignIn } from "@/lib/spring-sign-in";
import { POSApiError, springRequest } from "./server";
import { isPOSStaffRole, type POSStaff } from "./staff-types";

type Grant = {
  shop: number; expires: number; staff: POSStaff; secretHash: string; paired: boolean;
  device: string; sealed: string;
};
export const visitorCookie = "mini_pos_pair";
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const fresh = () => randomBytes(32).toString("base64url");
const path = (shop: number) => "pos-links/" + hash(authOrigin() + "|" + shop) + ".json";
const denied = () => new POSApiError("POS Link သက်တမ်းကုန်သွားပါပြီ သို့မဟုတ် ပိတ်ထားပါသည်။", 403, "LINK_INVALID");
function configured() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new POSApiError("Private Blob ချိတ်ဆက်ရန် လိုအပ်ပါသည်။", 503, "STORE_MISSING");
}
async function read(shop: number) {
  configured();
  const obj = await get(path(shop), {access:"private", useCache:false});
  if (!obj) return null;
  if (obj.statusCode !== 200 || !obj.stream) throw denied();
  const record = await new Response(obj.stream).json() as Grant | null;
  if (!record) return {record:null, etag:obj.blob.etag};
  if (record.shop !== shop) throw denied();
  return { record, etag: obj.blob.etag };
}
async function save(shop:number, record: Grant | null, etag?:string) {
  await put(path(shop), JSON.stringify(record), {
    access:"private", addRandomSuffix:false, contentType:"application/json",
    allowOverwrite: Boolean(etag), ...(etag ? {ifMatch:etag} : {}),
  });
}
async function cashier(token:string, shop:number, card:number): Promise<POSStaff> {
  const rows = await springRequest("/api/staff",token);
  if (!Array.isArray(rows)) throw denied();
  const matches = rows.filter(r=>r.shopId === shop && r.staffId === card);
  const row = matches[0];
  if (matches.length !== 1 || row.status !== "ACTIVE" || !isPOSStaffRole(row.role) ||
      !Number.isSafeInteger(row.id) || row.id <= 0 || typeof row.fullName !== "string" || !row.fullName.trim()) {
    throw new POSApiError("Staff ID သို့မဟုတ် POS ခွင့်ပြုချက် စစ်ဆေးပါ။",403,"STAFF_UNAVAILABLE");
  }
  return { id:row.id, staffId:card, shopId:shop, role:row.role, fullName:row.fullName, imageUrl:null };
}
async function closeGrant(record:Grant) {
  const s = openSession(record.sealed,record.device);
  if (s && s.accessExpiresAt > Date.now()) {
    await authRequest("/api/auth/logout",{method:"POST",headers:{Origin:authOrigin(),Authorization:"Bearer "+s.token}}).catch(()=>null);
  }
}
export async function manageShare(action:string, staffId:number | null, password:unknown) {
  const owner = await getSession();
  if (!owner || owner.businessType !== "MINI_SHOP") throw denied();
  const shop = owner.shopId;
  const profile = await validateSpringAccess(owner.token,shop);
  if (!["ADMIN","OWNER"].includes(profile.role)) throw denied();
  const existing = await read(shop);
  if (action === "status") {
    const grant = existing?.record;
    return grant && grant.expires > Date.now() ? {active:true, staffId:grant.staff.staffId, paired:grant.paired, expires:grant.expires} : {active:false};
  }
  if (action === "revoke") {
    // Tombstone first. A stale exchange or refresh cannot rewrite the revoked link.
    if (existing?.record) {
      await save(shop,null,existing.etag);
      await closeGrant(existing.record);
    }
    return {active:false};
  }
  if (action !== "create" || !staffId || typeof password !== "string" || !password.trim()) {
    throw new POSApiError("Staff ID နှင့် ဆိုင်ပိုင်ရှင် စကားဝှက် ထည့်ပါ။",400,"INVALID_REQUEST");
  }
  if (existing?.record && existing.record.expires > Date.now()) throw new POSApiError("လက်ရှိ Link ကို အရင်ပိတ်ပါ။",409,"ACTIVE_LINK");
  const staff = await cashier(owner.token, shop, staffId);
  const shopCode = tokenClaims(owner.token)?.shopCode;
  if (!shopCode) throw denied();
  // Independent Spring device. No owner password or owner cookies are shared.
  const device = "pos_" + hash(authOrigin()+"|"+shop+"|"+owner.user.id).slice(0,36);
  const s = await springSignIn({shopCode,username:profile.username,password},device);
  if (s.shopId !== shop || s.userId !== profile.id || s.id === owner.session.id) throw denied();
  const secret = fresh();
  const expires = Math.min(s.expiresAt, Date.now()+8*3600000);
  const record:Grant = {shop,staff,expires,device,sealed:sealSession(s),secretHash:hash(secret),paired:false};
  await save(shop,record,existing?.etag);
  return {active:true,staffId,expires,paired:false,url:authOrigin()+"/share/pos#"+shop+"."+secret};
}
async function resolve(value:unknown,paired:boolean) {
  if (typeof value !== "string" || !/^[1-9]\d{0,15}\.[\w-]{43}$/.test(value)) throw denied();
  const [id,secret] = value.split(".");
  const shop = Number(id);
  const loaded = await read(shop);
  if (!loaded?.record || loaded.record.paired !== paired || loaded.record.secretHash !== hash(secret) ||
      loaded.record.expires <= Date.now()) throw denied();
  return {record:loaded.record,etag:loaded.etag};
}
export async function exchange(value:unknown) {
  const {record,etag} = await resolve(value,false);
  const secret = fresh();
  await save(record.shop,{...record,paired:true,secretHash:hash(secret)},etag);
  return {value:record.shop+"."+secret, expires:new Date(record.expires)};
}
function decode(record:Grant) {
  const data=openSession(record.sealed,record.device);
  if (!data || data.shopId !== record.shop || data.businessType !== "MINI_SHOP") throw denied();
  return data;
}
export async function authorize(value:string | undefined) {
  const loaded=await resolve(value,true);
  const g=loaded.record;
  let s:SessionData=decode(g);
  if (s.accessExpiresAt <= Date.now()+30000 && s.refreshToken) {
    const updated=await refreshSession(s);
    try {
      await save(g.shop,{...g,sealed:sealSession(updated)},loaded.etag);
      s=updated;
    } catch {
      const current=decode((await resolve(value,true)).record);
      if (current.id !== s.id || current.accessExpiresAt <= Date.now()) throw denied();
      s=current;
    }
  }
  if (s.accessExpiresAt <= Date.now()) throw denied();
  const profile=await validateSpringAccess(s.token,g.shop);
  if (profile.id !== s.userId || !["ADMIN","OWNER"].includes(profile.role)) throw denied();
  const staff=await cashier(s.token,g.shop,g.staff.staffId);
  if (staff.id !== g.staff.id || staff.role !== g.staff.role) throw denied();
  return {staff,token:s.token,expires:g.expires,binding:hash(value!)};
}
