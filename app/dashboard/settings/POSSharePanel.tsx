"use client";
import { useEffect, useRef, useState } from "react";

type State={active:boolean;staffId?:number;expires?:number;paired?:boolean;url?:string};
async function call(action:string,staffId?:string,password?:string):Promise<State>{
  const res=await fetch("/api/settings/pos-share",{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,staffId,password})});
  const data=await res.json();
  if(!res.ok)throw new Error(data.message || "Link ဖန်တီး၍ မရပါ။");
  return data;
}
export default function POSSharePanel(){
  const [state,setState]=useState<State>();
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [expanded,setExpanded]=useState(false);
  const form=useRef<HTMLFormElement>(null);
  useEffect(()=>{
    if(!expanded)return;
    let live=true;
    call("status").then(s=>{if(live)setState(old=>({...s,url:s.active&&!s.paired?old?.url:undefined}));}).catch(e=>{if(live)setMessage(e.message);});
    return ()=>{live=false;};
  },[expanded]);
  async function submit(action:string){
    if(busy)return;
    setBusy(true);setMessage("");
    const data=form.current?new FormData(form.current):null;
    form.current?.reset();
    try{
      setState(await call(action,String(data?.get("staffId")??""),String(data?.get("password")??"")));
    }catch(e){setMessage(e instanceof Error?e.message:"ပြန်စမ်းပါ။");}
    finally{setBusy(false);}
  }
  const button="rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50";
  const input="min-w-0 rounded-xl border border-slate-400/40 bg-transparent p-3";
  return <section className="rounded-2xl border border-blue-400/30 bg-blue-500/5 p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="font-semibold">POS Share</h2><p className="mt-1 text-sm">ငွေရှင်းစက်တစ်လုံးအတွက် Link ဖန်တီးရန်</p></div>
      <button type="button" className={button} disabled={busy} aria-expanded={expanded} onClick={()=>{setMessage("");setExpanded(!expanded);}}>{expanded?"ပိတ်ရန်":"Share POS"}</button>
    </div>
    {expanded && <div className="mt-4 space-y-3 text-sm leading-7">
      <p>ပထမဆုံး Link ဖွင့်တဲ့ စက်မှာသာ သုံးနိုင်ပါတယ်။ သတ်မှတ်ထားတဲ့ Staff ID နဲ့ ငွေရှင်းနိုင်ပါတယ်။ အခြားသူဆီ မပို့ပါနဲ့။</p>
      {state?.active ? <>
        <p>Staff ID {state.staffId} · {state.paired?"စက်ချိတ်ပြီး":"ချိတ်ရန်စောင့်နေသည်"} · {new Date(state.expires!).toLocaleString()} အထိ</p>
        {state.url && <div className="flex flex-wrap gap-2"><input readOnly aria-label="POS link" className={input+" flex-1"} value={state.url} onFocus={e=>e.target.select()}/>
        <button className={button} onClick={async()=>{try{await navigator.clipboard.writeText(state.url!);setMessage("Link ကူးပြီးပါပြီ။");}catch{setMessage("Link ကို ရွေးပြီး Copy လုပ်ပါ။");}}}>Copy Link</button></div>}
        {!state.paired&&!state.url&&<p>Link ပျောက်သွားလျှင် အရင်ပိတ်ပြီး အသစ်ထုတ်ပါ။</p>}
        <button className="rounded-xl bg-red-600 px-4 py-3 text-white" disabled={busy} onClick={()=>{if(window.confirm("လက်ရှိ POS Link ကို ပိတ်မှာလား။"))void submit("revoke");}}>Link ပြန်ပိတ်ရန်</button>
      </> : state && <>
        <p>အများဆုံး ၈ နာရီ သုံးနိုင်ပါတယ်။ စက်အသစ်ချိတ်ဖို့ ဆိုင်ပိုင်ရှင်က တစ်ကြိမ် အတည်ပြုပေးရပါမယ်။</p>
        <form ref={form} onSubmit={e=>{e.preventDefault();void submit("create");}} className="flex flex-wrap gap-3">
          <input className={input} required name="staffId" inputMode="numeric" placeholder="Staff ID" aria-label="Staff ID" maxLength={15}/>
          <input className={input} required name="password" type="password" autoComplete="current-password" placeholder="Owner Password" aria-label="Owner Password"/>
          <button className={button} disabled={busy}>Create Link</button>
        </form>
      </>}
      <p role="status">{busy?"ခဏစောင့်ပါ…":message}</p>
    </div>}
  </section>;
}
