import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import ts from 'typescript';
const require=createRequire(import.meta.url);
const sdk=require('@vercel/blob');
let stored,version=0,jar=new Map(),onPut,onRefresh,onStaff,writeFailure,readFailure,heads=0;
let now=Date.now();
class Clock extends Date {static now(){return now;}}
class POSApiError extends Error {constructor(message,status,code){super(message);this.status=status;this.code=code;}}
const staff={id:2,staffId:123,shopId:10,status:'ACTIVE',role:'CASHIER',fullName:'Staff',imageUrl:null};
const session={id:'shared',shopId:10,userId:7,businessType:'MINI_SHOP',token:'private-access',refreshToken:'private-refresh',expiresAt:now+8*3600000,accessExpiresAt:now+3600000};
const blob={...sdk,head:async()=>{heads++;return {etag:'incompatible-head-etag'};},get:async(_p,opts)=>{
 assert.equal(opts.access,'private');assert.equal(opts.useCache,false);
 if(readFailure)throw readFailure;
 if(stored===undefined)return null;
 return {statusCode:200,blob:{etag:'"http-'+version+'"'},stream:new Response(JSON.stringify(stored)).body};
},put:async(_p,body,opts)=>{
 if(onPut)await onPut();
 if(writeFailure)throw writeFailure;
 if(opts.ifMatch){assert.equal(opts.allowOverwrite,true);if(opts.ifMatch!=='"http-'+version+'"')throw new sdk.BlobPreconditionFailedError();}
 else {assert.equal(opts.allowOverwrite,false);if(stored!==undefined)throw new sdk.BlobError('already exists');}
 stored=JSON.parse(body);version++;
 if(lost){lost=false;throw new Error('response lost');}
 return {etag:'upload-'+version};
}};
let lost=false,loginCount=0;
const mocks={
 'server-only':{},'next/headers':{cookies:async()=>({get:k=>jar.has(k)?{value:jar.get(k)}:undefined,set:(k,v)=>jar.set(k,v)})},'next/server':{connection:async()=>{}},
 '@vercel/blob':blob,'@/lib/auth':{authOrigin:()=> 'https://minishop.binhlaig.com',authRequest:async()=>{},assertAuthOrigin:()=>{},AuthError:class extends Error{}},
 '@/lib/session':{getSession:async()=>({shopId:10,businessType:'MINI_SHOP',token:'owner',session:{id:'owner'},user:{id:7}})},
 '@/lib/spring-access':{validateSpringAccess:async()=>({id:7,username:'owner',role:'OWNER',region:'MYANMAR'})},
 '@/lib/shop-session':{openSession:s=>JSON.parse(s),sealSession:JSON.stringify,tokenClaims:()=>({shopCode:'SHOP'}),cookieOptions:()=>({})},
 '@/lib/spring-sign-in':{springSignIn:async(_i,device)=>({...session,id:'shared-'+(++loginCount),deviceId:device}),refreshSession:async s=>{if(onRefresh)await onRefresh();return {...s,accessExpiresAt:now+3600000};}},
 './server':{POSApiError,springRequest:async()=>{if(onStaff)await onStaff();return [staff];}},
 './staff-types':{isPOSStaffRole:r=>r==='CASHIER'},
 '@/lib/pos/staff-types':{POS_IDLE_TIMEOUT_MS:120000,parsePOSStaffId:v=>Number(v)},
 '@/lib/pos/server':{POSApiError,loadPOSProducts:async()=>[],springRequest:async()=>({shopId:10})},
 '@/lib/pos/checkout-handler':{checkout:async()=>{throw Error('not used');}},
};
function load(file){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,require:k=>k==='node:crypto'?require(k):assertMock(k),process:{env:{SHOP_SESSION_SECRET:Buffer.alloc(32,1).toString('base64'),BLOB_READ_WRITE_TOKEN:'mock'}},Buffer,Response,Error,Date:Clock,console:{error:()=>{}},setTimeout});return exports;}
function assertMock(k){assert.ok(k in mocks,'unexpected import '+k);return mocks[k];}
mocks["./config"]=load("lib/currency/config.ts");
mocks["@/lib/currency/server"]=load("lib/currency/server.ts");
const share=load('lib/pos/share.ts');mocks['@/lib/pos/share']=share;
const route=load('app/api/shared-pos/[action]/route.ts');
const manage=(action,grantId)=>share.manageShare(action,123,'password',grantId);
async function endpoint(action,body){const req=new Request('https://minishop.binhlaig.com/api/shared-pos/'+action,{method:body===undefined?'GET':'POST',body:body===undefined?undefined:JSON.stringify(body)});return route[req.method](req,{params:Promise.resolve({action})});}
function reset(){stored=undefined;version=0;jar=new Map();onPut=onRefresh=onStaff=writeFailure=readFailure=undefined;lost=false;}
let checks=0;
async function test(name,fn){reset();await fn();checks++;console.log('PASS '+name);}
await test('create, repeated copy, first-device pairing, reopen and revoke sessions',async()=>{
 const first=await manage('create');assert.ok(first.active);assert.ok(first.expires<=now+8*3600000);
 assert.equal((await manage('status')).url,first.url);assert.equal((await manage('status')).url,first.url);
 const code=first.url.split('#')[1],pair=await share.exchange(code);jar.set(share.visitorCookie,pair.value);
 assert.equal((await share.exchange(code)).value,pair.value);await share.authorize(pair.value);
 jar.clear();await assert.rejects(share.exchange(code),e=>e.code==='DEVICE_MISMATCH');
 await manage('revoke',first.grantId);await assert.rejects(share.authorize(pair.value),e=>e.code==='LINK_INVALID');
 await assert.rejects(share.exchange(code),e=>e.code==='LINK_INVALID');assert.equal(heads,0);
});
await test('legacy production record, double revoke, null record and new link',async()=>{
 const old=await manage('create');delete stored.browserHash;stored.paired=true;
 await manage('revoke',old.grantId);assert.equal(stored,null);assert.equal((await manage('revoke',old.grantId)).active,false);
 const next=await manage('create');assert.notEqual(next.url,old.url);
 await assert.rejects(manage('revoke',old.grantId),e=>e.code==='LINK_REPLACED');assert.equal((await manage('status')).url,next.url);
});
await test('different GET and HEAD ETags never compared',async()=>{await manage('create');await manage('revoke');assert.equal(heads,0);});
await test('pre-upgrade raw-secret browser cookie and link can be revoked',async()=>{
 await manage('create');const secret=Buffer.alloc(32,3).toString('base64url');
 stored.secretHash=createHash('sha256').update(secret).digest('hex');stored.paired=true;delete stored.browserHash;version++;
 const cookie='10.'+secret;await share.authorize(cookie);
 const state=await manage('status');await manage('revoke',state.grantId);
 await assert.rejects(share.authorize(cookie),e=>e.code==='LINK_INVALID');
});
await test('concurrent first browsers have exactly one binding',async()=>{
 const link=await manage('create');const results=await Promise.allSettled([share.exchange(link.url.split('#')[1]),share.exchange(link.url.split('#')[1])]);
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
});
await test('lost create response followed by revoke cannot resurrect a grant',async()=>{
 const original=blob.put;let once=true;
 blob.put=async(...args)=>{const result=await original(...args);if(once){once=false;stored=null;version++;throw Error('lost response after revoke');}return result;};
 try {await assert.rejects(manage('create'),e=>e.code==='LINK_CHANGED');assert.equal(stored,null);}finally{blob.put=original;}
});
await test('token refresh racing revoke cannot resurrect grant',async()=>{
 const link=await manage('create'),pair=await share.exchange(link.url.split('#')[1]);stored.sealed=JSON.stringify({...session,accessExpiresAt:now-1});version++;
 onRefresh=async()=>{onRefresh=undefined;await manage('revoke',link.grantId);};
 await assert.rejects(share.authorize(pair.value),e=>e.code==='LINK_INVALID');assert.equal(stored,null);
});
await test('revocation retries concurrent token writes exactly three times',async()=>{
 await manage('create');let n=0;onPut=async()=>{if(n++<2){stored.sealed=JSON.stringify(session);version++;}};
 await manage('revoke');assert.equal(stored,null);assert.equal(n,3);
});
await test('persistent conflicts preserve original LINK_CHANGED error',async()=>{
 await manage('create');onPut=async()=>{version++;};await assert.rejects(manage('revoke'),e=>e.code==='LINK_CHANGED');assert.ok(stored);
});
await test('replacement during revoke is never mutated',async()=>{
 await manage('create');onPut=async()=>{onPut=undefined;stored={...stored,secretHash:'replacement'};version++;};
 await assert.rejects(manage('revoke'),e=>e.code==='LINK_REPLACED');assert.equal(stored.secretHash,'replacement');
});
await test('concurrent creation has exactly one winner',async()=>{
 const results=await Promise.allSettled([manage('create'),manage('create')]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.ok(stored);assert.ok((await manage('status')).active);
});
await test('expired records allow creation and reject old browser',async()=>{
 const first=await manage('create'),pair=await share.exchange(first.url.split('#')[1]);now=stored.expires+1;
 await assert.rejects(share.authorize(pair.value),e=>e.code==='LINK_INVALID');assert.equal((await manage('status')).active,false);
 session.expiresAt=now+8*3600000;session.accessExpiresAt=now+3600000;assert.notEqual((await manage('create')).url,first.url);
});
await test('permission failures preserve error and active grant',async()=>{
 await manage('create');writeFailure=new sdk.BlobAccessError();await assert.rejects(manage('revoke'),e=>e.code==='BLOB_ACCESS_DENIED');assert.ok(stored);
 readFailure=new sdk.BlobAccessError();await assert.rejects(manage('status'),e=>e.code==='BLOB_ACCESS_DENIED');
 readFailure=new sdk.BlobError('Failed to fetch blob: 403 Forbidden');await assert.rejects(manage('status'),e=>e.code==='BLOB_ACCESS_DENIED');
});
await test('lost creation, pairing and revocation responses verified from storage',async()=>{
 lost=true;const link=await manage('create');lost=true;const pair=await share.exchange(link.url.split('#')[1]);await share.authorize(pair.value);lost=true;assert.equal((await manage('revoke')).active,false);assert.equal(stored,null);
});
await test('revocation during staff validation rejects protected request',async()=>{
 const link=await manage('create'),pair=await share.exchange(link.url.split('#')[1]);onStaff=async()=>{onStaff=undefined;await manage('revoke');};await assert.rejects(share.authorize(pair.value),e=>e.code==='LINK_INVALID');
});
await test('Staff ID unlock, active usage renews two-minute lock, revoked routes deny',async()=>{
 const link=await manage('create'),pair=await share.exchange(link.url.split('#')[1]);jar.set(share.visitorCookie,pair.value);
 assert.equal((await endpoint('login',{staffId:999})).status,403);
 let res=await endpoint('login',{staffId:123});assert.equal(res.status,200);let body=await res.json();assert.equal(Date.parse(body.session.expiresAt),now+120000);
 now+=60000;res=await endpoint('activity',{});body=await res.json();assert.equal(Date.parse(body.session.expiresAt),now+120000);
 now+=120001;res=await endpoint('session');assert.equal(res.status,401);assert.equal((await res.json()).code,'POS_STAFF_LOCKED');
 await endpoint('login',{staffId:123});await manage('revoke');assert.equal((await endpoint('products')).status,403);assert.equal((await endpoint('activity',{})).status,403);
});
console.log(`PASS: ${checks} POS share scenarios`);
