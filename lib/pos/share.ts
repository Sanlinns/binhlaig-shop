import "server-only";
import { resolveAuthenticatedCurrency } from "@/lib/currency/server";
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
  return {active:true,grantId:signature(g,"link"),paired:g.paired,staffId:g.staff.staffId,expires:g.expires,
    url:authOrigin()+"/share/pos#"+g.shop+"."+signature(g,"link")};
}
const denied = () => new POSApiError("POS Link သက်တမ်းကုန်သွားပါပြီ သို့မဟုတ် ပိတ်ထားပါသည်။", 403, "LINK_INVALID");
function configured() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new POSApiError("Private Blob ချိတ်ဆက်ရန် လိုအပ်ပါသည်။", 503, "STORE_MISSING");
}
function storageError(stage: string, e: unknown): never {
  if (e instanceof POSApiError) throw e;
  const conflict = e instanceof BlobPreconditionFailedError;
  // get() 2.9.0 reports HTTP failures as generic BlobError, unlike the control-plane API.
  const access = e instanceof BlobAccessError || e instanceof BlobClientTokenExpiredError ||
    (e instanceof Error && /^(?:Vercel Blob: )?Failed to fetch blob: (401|403)\b/.test(e.message));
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
function retryable(e:unknown) {
  return e instanceof POSApiError && ["LINK_CHANGED","BLOB_WRITE_FAILED","BLOB_RATE_LIMIT"].includes(e.code ?? "");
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
  const raw=await new Response(obj.stream).text();
  const record=JSON.parse(raw) as Grant | null;
  if(record!==null && record.shop!==shop) throw denied();
  return {record, snapshot:hash(raw)};
}
async function save(shop:number, record: Grant | null, snapshot?:string) {
  let etag:string | undefined;
  if(snapshot){
    // HEAD before re-reading. A change after HEAD fails ifMatch, and a prior
    // change is detected by comparing the actual uncached JSON to the snapshot.
    const meta=await head(path(shop)).catch(e=>storageError("HEAD",e));
    if(!meta.etag) throw new POSApiError("Blob version မရပါ။",503,"BLOB_ETAG_MISSING");
    const latest=await read(shop);
    if(latest?.snapshot!==snapshot){
      console.warn("[POS Share]",{stage:"SNAPSHOT",code:"LINK_CHANGED"});
      throw new POSApiError("Link ပြောင်းထားပါသည်။",409,"LINK_CHANGED");
    }
    etag=meta.etag;
  }
  await put(path(shop), JSON.stringify(record), {
    access:"private", addRandomSuffix:false, contentType:"application/json", cacheControlMaxAge:60,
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
export async function manageShare(action:string, staffId:number | null, password:unknown, expectedGrant?:unknown) {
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
    if (expectedGrant !== undefined && (typeof expectedGrant !== "string" || !same(expectedGrant,signature(target,"link"))))
      throw new POSApiError("Link အသစ်ဖြစ်နေပါသည်။ အခြေအနေပြန်စစ်ပါ။",409,"LINK_REPLACED");
    let current=existing;
    for(let attempt=0;attempt<3;attempt++){
      if(!current?.record) return {active:false};
      if(!same(signature(current.record,"link"),signature(target,"link")))
        throw new POSApiError("Link အသစ် ပြောင်းထားလို့ မပိတ်ခဲ့ပါ။",409,"LINK_REPLACED");
      let failure:unknown;
      try {
        // Replace the grant with JSON null. No token survives and stale writers lose their ETag.
        await save(shop,null,current.snapshot);
      } catch(e){failure=e;}
      let after;
      try { after=await read(shop); } catch(e) { throw failure ?? e; }
      if(!after?.record){
        await closeGrant(current.record).catch(()=>undefined);
        return {active:false};
      }
      if(failure && !retryable(failure)) throw failure;
      if (!same(signature(after.record,"link"),signature(target,"link")))
        throw new POSApiError("Link အသစ်ဖြစ်နေပါသည်။ အခြေအနေပြန်စစ်ပါ။",409,"LINK_REPLACED");
      if (attempt === 2 && failure) throw failure;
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
  const device = "pos_" + fresh().slice(0,36);
  const s = await springSignIn({shopCode,username:profile.username,password},device);
  if (s.shopId !== shop || s.userId !== profile.id || s.id === owner.session.id) throw denied();
  const secret = fresh();
  const expires = Math.min(s.expiresAt, Date.now()+8*3600000);
  const record:Grant = {shop,staff,expires,device,sealed:sealSession(s),secretHash:hash(secret),paired:false};
  let current=existing;
  for (let attempt=0; attempt<3; attempt++) {
    // Do not resurrect a candidate that was committed and then revoked while its response was lost.
    if (attempt>0 && (existing?.record
      ? !current?.record || !same(signature(current.record,"link"),signature(existing.record,"link"))
      : current?.snapshot !== existing?.snapshot))
      throw new POSApiError("Link အခြေအနေပြောင်းသွားပါသည်။ ပြန်စစ်ပါ။",409,"LINK_CHANGED");
    if (current?.record && current.record.expires>Date.now()) {
      if (same(signature(current.record,"link"),signature(record,"link"))) return describe(current.record);
      throw new POSApiError("အသုံးပြုနေသော Link ရှိပါသည်။ အခြေအနေပြန်စစ်ပါ။",409,"ACTIVE_LINK");
    }
    let failure:unknown;
    try { await save(shop,record,current?.snapshot); } catch(e) { failure=e; }
    try { current=await read(shop); } catch(e) { throw failure ?? e; }
    if (current?.record && same(signature(current.record,"link"),signature(record,"link"))) return describe(current.record);
    // A create-only collision can be reported as a generic SDK error. Inspect the winner first.
    if (current?.record && current.record.expires>Date.now())
      throw new POSApiError("အသုံးပြုနေသော Link ရှိပါသည်။ အခြေအနေပြန်စစ်ပါ။",409,"ACTIVE_LINK");
    if (failure && (!retryable(failure) || attempt===2)) throw failure;
    if (attempt===2) throw new POSApiError("Link သိမ်းဆည်းမှုကို အတည်မပြုနိုင်ပါ။ ထပ်မံစစ်ဆေးပါ။",503,"CREATE_NOT_CONFIRMED");
  }
  throw denied();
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
  return {record,snapshot:loaded.snapshot};
}
export async function exchange(value:unknown) {
  const {record,snapshot} = await resolve(value,false);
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
  let current={record,snapshot};
  for(let attempt=0;attempt<3;attempt++) {
    let failure:unknown;
    try { await save(record.shop,{...current.record,paired:true,browserHash:hash(cookie)},current.snapshot); }
    catch(e) { failure=e; }
    let after;
    try { after=await resolve(value,false); } catch(e) { throw failure ?? e; }
    if (!same(signature(after.record,"link"),signature(record,"link"))) throw denied();
    if (after.record.paired) {
      if (after.record.browserHash!==hash(cookie)) throw new POSApiError("အခြား browser နှင့် ချိတ်ထားပါသည်။",403,"DEVICE_MISMATCH");
      return {value:cookie,expires};
    }
    if (failure && (!retryable(failure) || attempt===2)) throw failure;
    current=after;
    if(attempt<2) await new Promise(done=>setTimeout(done,150*(attempt+1)));
    if(attempt===2) throw new POSApiError("ချိတ်ဆက်မှုကို အတည်မပြုနိုင်ပါ။ ပြန်စစ်ပါ။",503,"PAIR_NOT_CONFIRMED");
  }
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
    let current=loaded;
    for(let attempt=0;attempt<3;attempt++) {
      if (!same(signature(current.record,"link"),signature(g,"link"))) throw denied();
      let failure:unknown;
      try { await save(g.shop,{...current.record,sealed:sealSession(updated)},current.snapshot); }
      catch(e) { failure=e; }
      // A revoke wins over an in-flight refresh, including a lost write response.
      current=await resolve(value,true);
      const persisted=decode(current.record);
      if (persisted.id !== s.id) throw denied();
      if (persisted.accessExpiresAt>Date.now()+30000) { s=persisted;break; }
      if (failure && (!retryable(failure) || attempt===2)) throw failure;
      if(attempt===2) throw new POSApiError("Session ပြန်သိမ်း၍ မရပါ။ ပြန်စမ်းပါ။",503,"REFRESH_NOT_CONFIRMED");
    }
  }
  if (s.accessExpiresAt <= Date.now()) throw denied();
  const profile=await validateSpringAccess(s.token,g.shop);
  if (profile.id !== s.userId || !["ADMIN","OWNER"].includes(profile.role)) throw denied();
  const staff=await cashier(s.token,g.shop,g.staff.staffId);
  if (staff.id !== g.staff.id || staff.role !== g.staff.role) throw denied();
  const currency=await resolveAuthenticatedCurrency(s.token,g.shop,profile,s.currency);
  // Recheck after upstream authentication/refresh so concurrent revocation fails closed.
  const final=await resolve(value,true);
  if (!same(signature(final.record,"link"),signature(g,"link"))) throw denied();
  return {staff,token:s.token,currency,expires:g.expires,binding:hash(value!)};
}


