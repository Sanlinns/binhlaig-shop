"use client";
import { useEffect, useRef, useState } from "react";

type State={active:boolean;grantId?:string;paired?:boolean;staffId?:number;expires?:number;url?:string};
async function call(action:string,staffId?:string,password?:string,grantId?:string):Promise<State>{
  const res=await fetch("/api/settings/pos-share",{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,staffId,password,grantId})});
  const data=await res.json();
  if(!res.ok)throw new Error((data.message || "Link အခြေအနေ စစ်ဆေး၍ မရပါ။")+" ["+(data.code || res.status)+"]");
  return data;
}
export default function POSSharePanel(){
  const [state,setState]=useState<State>();
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [expanded,setExpanded]=useState(false);
  const form=useRef<HTMLFormElement>(null);
  const request=useRef(0);
  const submitting=useRef(false);
  useEffect(()=>{
    if(!expanded)return;
    const current=++request.current;
    let cancelled=false;
    call("status").then(s=>{if(!cancelled && request.current===current)setState(s);})
      .catch(e=>{if(!cancelled && request.current===current)setMessage(e.message);});
    return ()=>{cancelled=true;};
  },[expanded]);
  useEffect(()=>{
    if(!expanded || !state?.active || !state.expires)return;
    const expires=state.expires;
    const check=()=>{
      if(Date.now()>=expires){
        setState(old=>old?.expires===expires?{active:false}:old);
        setMessage("Link သက်တမ်းကုန်သွားပါပြီ။ အသစ်ဖန်တီးနိုင်ပါတယ်။");
      }
    };
    const timer=window.setTimeout(check,Math.max(0,expires-Date.now()+10));
    window.addEventListener("focus",check);
    return ()=>{window.clearTimeout(timer);window.removeEventListener("focus",check);};
  },[expanded,state]);
  async function submit(action:string){
    if(submitting.current)return;
    submitting.current=true;
    request.current++;
    setBusy(true);setMessage("");
    const data=form.current?new FormData(form.current):null;
    if(action==="create")form.current?.reset();
    try{
      const result=await call(action,String(data?.get("staffId")??""),String(data?.get("password")??""),state?.grantId);
      setState(result);
      if(action!=="status")setState(await call("status"));
      if(action==="revoke" && !result.active)setMessage("POS Link ပိတ်ပြီးပါပြီ။");
    }catch(e){
      const reason=e instanceof Error?e.message:"ပြန်စမ်းပါ။";
      try{
        const latest=await call("status");
        setState(latest);
        setMessage(reason);
      }catch{
        setState(undefined);
        setMessage(reason);
      }
    }
    finally{submitting.current=false;setBusy(false);}
  }
  async function copyLink(){
    if(submitting.current)return;
    submitting.current=true;setBusy(true);setMessage("");
    try{
      const latest=await call("status");setState(latest);
      if(!latest.active || !latest.url)throw new Error("Link သက်တမ်းကုန်ပြီ သို့မဟုတ် ပိတ်ထားပါသည်။");
      await navigator.clipboard.writeText(latest.url);
      setState(await call("status"));
      setMessage("Link ကူးပြီးပါပြီ။");
    }catch(e){setMessage(e instanceof Error?e.message:"Link ကူးမရပါ။ ပြန်စမ်းပါ။");}
    finally{submitting.current=false;setBusy(false);}
  }
  const button="rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50";
  const input="min-w-0 rounded-xl border border-slate-400/40 bg-transparent p-3";
  return <section className="rounded-2xl border border-blue-400/30 bg-blue-500/5 p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="font-semibold">POS Share</h2><p className="mt-1 text-sm">POS Link ဖန်တီးရန်၊ ကူးယူရန်နှင့် ပိတ်ရန်</p></div>
      <button type="button" className={button} disabled={busy} aria-expanded={expanded} onClick={()=>{setMessage("");setState(undefined);setExpanded(!expanded);}}>{expanded?"ပိတ်ရန်":"Share POS"}</button>
    </div>
    {expanded && <div className="mt-4 space-y-3 text-sm leading-7">
      <p>သက်တမ်းမကုန်မချင်း Link ကို ထပ်ကူးပြီး ပထမဆုံးချိတ်ထားတဲ့ စက်နဲ့ browser မှာ ပြန်ဖွင့်နိုင်ပါတယ်။ Cookie ဖျက်ထားရင် Link ပိတ်ပြီး အသစ်ထုတ်ပါ။</p>
      {state?.active ? <>
        <p>Staff ID {state.staffId} · အသုံးပြုနိုင်သည် · {new Date(state.expires!).toLocaleString()} အထိ</p>
        <p>{state.paired?"စက်ချိတ်ပြီးပါပြီ":"ချိတ်ရန်စောင့်နေသည်"}</p>
        {state.url && <div className="flex flex-wrap gap-2"><input readOnly aria-label="POS link" className={input+" flex-1"} value={state.url} onFocus={e=>e.target.select()}/>
        <button disabled={busy} className={button} onClick={()=>void copyLink()}>Copy Link</button></div>}
        <button className="rounded-xl bg-red-600 px-4 py-3 text-white" disabled={busy} onClick={()=>{if(window.confirm("ဒီ Link ကို ပိတ်လိုက်ရင် ချိတ်ထားတဲ့စက် ဆက်သုံးလို့မရတော့ပါ။ ပိတ်မှာလား။"))void submit("revoke");}}>Revoke Link</button>
      </> : state && <>
        <p>လက်ရှိ အသုံးပြုနိုင်သော Link မရှိပါ။</p>
        <p>အများဆုံး ၈ နာရီ သုံးနိုင်ပါတယ်။ Link ဖန်တီးဖို့ ဆိုင်ပိုင်ရှင်က တစ်ကြိမ် အတည်ပြုပေးရပါမယ်။</p>
        <form ref={form} onSubmit={e=>{e.preventDefault();void submit("create");}} className="flex flex-wrap gap-3">
          <input className={input} required name="staffId" inputMode="numeric" placeholder="Staff ID" aria-label="Staff ID" maxLength={15}/>
          <input className={input} required name="password" type="password" autoComplete="current-password" placeholder="Owner Password" aria-label="Owner Password"/>
          <button className={button} disabled={busy}>Create Link</button>
        </form>
      </>}
      <button type="button" className="ml-3 underline" disabled={busy} onClick={()=>void submit("status")}>Retry / အခြေအနေပြန်စစ်ရန်</button>
      <p role="status">{busy?"ခဏစောင့်ပါ…":message}</p>
    </div>}
  </section>;
}

