"use client";
import { useEffect, useRef, useState } from "react";
import MiniShopPOS from "@/components/pos/MiniShopPOS";

export default function SharedPOS(){
  const started=useRef(false);
  const pending=useRef("");
  const busy=useRef(false);
  const [ready,setReady]=useState(false);
  const [error,setError]=useState("");
  async function connect(){
    if(busy.current || !pending.current)return;
    busy.current=true;
    setError("");
    try{
      const r=await fetch("/api/shared-pos/exchange",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({code:pending.current}),cache:"no-store"
      });
      if(!r.ok){
        const data=await r.json().catch(()=>null);
        const code=typeof data?.code==="string"?data.code:String(r.status);
        setError(code==="LINK_CHANGED"?
          "စက်ချိတ်တာ မပြီးသေးပါ။ ခဏစောင့်ပြီး ပြန်ချိတ်ပါ။ [LINK_CHANGED]":
          (data?.message || "POS Link သုံး၍ မရပါ။")+" ["+code+"]");
        return;
      }
      pending.current="";
      setReady(true);
    }catch{
      setError("ချိတ်ဆက်မှု မအောင်မြင်ပါ။ အင်တာနက် စစ်ပြီး ပြန်ချိတ်ပါ။");
    }finally{busy.current=false;}
  }
  useEffect(()=>{
    if(started.current)return;
    started.current=true;
    pending.current=window.location.hash.slice(1);
    if(!pending.current){setReady(true);return;}
    history.replaceState(history.state,"","/share/pos");
    void connect();
  },[]);
  if(!ready)return <main className="mx-auto max-w-lg p-10">
    <p role="status">{error||"POS ချိတ်ဆက်နေပါသည်…"}</p>
    {error && <button type="button" onClick={()=>void connect()}
      className="mt-5 rounded-xl bg-blue-600 px-5 py-3 text-white">ပြန်ချိတ်ရန်</button>}
  </main>;
  return <main className="h-dvh min-h-0 w-full"><MiniShopPOS initialProducts={[]} cashierName="" /></main>;
}
