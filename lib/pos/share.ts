import "server-only";
import { cookies } from "next/headers";
import { get, put, head, BlobAccessError, BlobClientTokenExpiredError, BlobPreconditionFailedError, BlobServiceRateLimited, BlobStoreNotFoundError, BlobStoreSuspendedError } from "@vercel/blob";
import { createHash, randomBytes, createHmac, timingSafeEqual } from "node:crypto";
import { authOrigin, authRequest } from "@/lib/auth";
import { getSession } from "@/lib/session";
import { validateSpringAccess } from "@/lib/spring-access";
import { openSession, sealSession, tokenClaims, type SessionData } from "@/lib/shop-session";
import { refreshSession, springSignIn } from "@/lib/spring-sign-in";
import { POSApiError, springRequest } from "./server";
import { isPOSStaffRole, type POSStaff } from "./staff-types";

type Grant = {
  shop: number; expires: number; staff: POSStaff; secretHash: string; paired: boolean; browserHash?: string;
  device: string; sealed: string;
};
export const visitorCookie = "mini_pos_pair";
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const fresh = () => randomBytes(32).toString("base64url");
const path = (shop: number) => "pos-links/" + hash(authOrigin() + "|" + shop) + ".json";
// Domain-separate the link from each browser's signed session.
// Only immutable grant fields participate, so refreshing Spring does not rotate the URL.
function signature(g: Grant, purpose: "link" | "browser", nonce = "") {
  const key = Buffer.from(process.env.SHOP_SESSION_SECRET ?? "", "base64");
  if (key.length !== 32) throw new POSApiError("Session configuration စစ်ဆေးပါ။",503,"SESSION_CONFIG_MISSING");
  return createHmac("sha256", key)
    .update(JSON.stringify(["mini-pos-share-v2", authOrigin(), purpose, g.shop,
      g.staff.id, g.staff.staffId, g.expires, g.secretHash, nonce]))
    .digest("base64url");
}
function same(a:string,b:string) {
  const x=Buffer.from(a), y=Buffer.from(b);
  return x.length===y.length && timingSafeEqual(x,y);
}
function describe(g:Grant) {
  return {active:true,paired:g.paired,staffId:g.staff.staffId,expires:g.expires,
    url:authOrigin()+"/share/pos#"+g.shop+"."+signature(g,"link")};
}
const denied = () => new POSApiError("POS Link သက်တမ်းကုန်သွားပါပြီ သို့မဟုတ် ပိတ်ထားပါသည်။", 403, "LINK_INVALID");
function configured() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new POSApiError("Private Blob ချိတ်ဆက်ရန် လိုအပ်ပါသည်။", 503, "STORE_MISSING");
}
function storageError(stage: string, e: unknown): never {
  if (e instanceof POSApiError) throw e;
  const conflict = e instanceof BlobPreconditionFailedError;
  const access = e instanceof BlobAccessError || e instanceof BlobClientTokenExpiredError;
  const code = conflict ? "LINK_CHANGED" : access ? "BLOB_ACCESS_DENIED" :
    e instanceof BlobServiceRateLimited ? "BLOB_RATE_LIMIT" :
    e instanceof BlobStoreNotFoundError ? "BLOB_STORE_NOT_FOUND" :
    e instanceof BlobStoreSuspendedError ? "BLOB_SUSPENDED" : "BLOB_" + stage + "_FAILED";
  console.error("[POS Share]", {stage, code, type:e instanceof Error ? e.constructor.name : "unknown"});
  throw new POSApiError(conflict ? "Link အခြေအနေ ပြောင်းသွားပါပြီ။ ပြန်စစ်ပြီး ထပ်လုပ်ပါ။" :
    access ? "Private Blob ဖတ်ရေးခွင့်ကို စစ်ဆေးပါ။" :
    code === "BLOB_RATE_LIMIT" ? "ခဏစောင့်ပြီး ပြန်စမ်းပါ။" : "POS Link အခြေအနေကို ပြန်စစ်ပေးပါ။",
    conflict ? 409 : code === "BLOB_RATE_LIMIT" ? 429 : 503,code);
}
async function read(shop: number) {
  try { return await readRecord(shop); }
  catch (e) { return storageError("READ", e); }
}
async function readRecord(shop: number) {
  configured();
  const obj = await get(path(shop), {access:"private", useCache:false});
  if (!obj) return null;
  if (obj.statusCode !== 200 || !obj.stream) throw denied();
  if (!obj.blob.etag) throw new POSApiError("Link version မရပါ။",503,"BLOB_ETAG_MISSING");
  const record = await new Response(obj.stream).json() as Grant | null;
  if (!record) return {record:null, etag:obj.blob.etag};
  if (record.shop !== shop) throw denied();
  return { record, etag: obj.blob.etag };
}
async function save(shop:number, record: Grant | null, etag?:string) {
  if (etag) {
    // Compare the HTTP ETag from get with the SDK metadata before writing.
    const meta = await head(path(shop)).catch(e=>storageError("HEAD",e));
    const normalize=(tag:string)=>tag.trim().replace(/^"(.+)"$/, "$1");
    if(!meta.etag || normalize(meta.etag)!==normalize(etag))
      throw new POSApiError("Link အခြေအနေ ပြောင်းသွားပါပြီ။",409,"LINK_CHANGED");
    etag=meta.etag;
  }
  await put(path(shop), JSON.stringify(record), {
    access:"private", addRandomSuffix:false, contentType:"application/json",
    ...(etag ? {allowOverwrite:true,ifMatch:etag} : {allowOverwrite:false}),
  }).catch(e=>storageError("WRITE",e));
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
    return grant && grant.expires > Date.now() ? describe(grant) : {active:false};
  }
  if (action === "revoke") {
    const target=existing?.record;
    if(!target) return {active:false};
    let current=existing;
    for(let attempt=0;attempt<3;attempt++){
      if(!current?.record) return {active:false};
      if(current.record.secretHash!==target.secretHash || current.record.expires!==target.expires)
        throw new POSApiError("Link အသစ် ပြောင်းထားလို့ မပိတ်ခဲ့ပါ။",409,"LINK_REPLACED");
      let failure:unknown;
      try {
        // Replace the grant with JSON null. No token survives and stale writers lose their ETag.
        await save(shop,null,current.etag);
      } catch(e){failure=e;}
      const after=await read(shop);
      if(!after?.record){
        await closeGrant(current.record).catch(()=>undefined);
        return {active:false};
      }
      if(failure && (!(failure instanceof POSApiError) || failure.code!=="LINK_CHANGED")) throw failure;
      current=after;
      if(attempt<2) await new Promise(done=>setTimeout(done,80*(attempt+1)));
    }
    throw new POSApiError("Link ပိတ်ပြီးကြောင်း အတည်မပြုနိုင်ပါ။ အခြေအနေ ပြန်စစ်ပါ။",409,"REVOKE_NOT_CONFIRMED");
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
  return describe(record);
}
async function resolve(value:unknown, browser:boolean) {
  if (typeof value !== "string" || !/^[1-9]\d{0,15}\.[\w-]{43}(?:\.[\w-]{43})?$/.test(value)) throw denied();
  const [id,part,proof] = value.split(".");
  const shop = Number(id);
  if (!Number.isSafeInteger(shop)) throw denied();
  const loaded = await read(shop);
  if (!loaded?.record || loaded.record.expires <= Date.now()) throw denied();
  const record=loaded.record;
  if (browser) {
    // Preserve pre-upgrade paired browser cookies until their original expiry.
    const valid=proof ? record.paired && !!record.browserHash && same(hash(value),record.browserHash) && same(proof,signature(record,"browser",part))
      : record.paired && !record.browserHash && same(hash(part),record.secretHash);
    if (!valid) throw denied();
  } else {
    // Old unconsumed links still work. Never treat a paired cookie as a URL.
    if (proof || !(same(part,signature(record,"link")) ||
        ((!record.paired || !!record.browserHash) && same(hash(part),record.secretHash)))) throw denied();
  }
  return {record,etag:loaded.etag};
}
export async function exchange(value:unknown) {
  const {record,etag} = await resolve(value,false);
  const expires=new Date(record.expires);
  if(record.paired){
    const existing=(await cookies()).get(visitorCookie)?.value;
    if(!existing || !existing.startsWith(record.shop+".")) throw new POSApiError("ပထမဆုံး ချိတ်ထားတဲ့ browser မှာသာ ပြန်ဖွင့်နိုင်ပါတယ်။",403,"DEVICE_MISMATCH");
    const current=await resolve(existing,true);
    if(current.record.secretHash !== record.secretHash) throw denied();
    return {value:existing,expires};
  }
  const nonce = fresh();
  const cookie=[record.shop,nonce,signature(record,"browser",nonce)].join(".");
  await save(record.shop,{...record,paired:true,browserHash:hash(cookie)},etag);
  return {value:cookie,expires};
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

