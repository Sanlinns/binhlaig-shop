"use client";
import { useEffect, useRef, useState } from "react";
import MiniShopPOS from "@/components/pos/MiniShopPOS";

export default function SharedPOS(){
  const started=useRef(false);
  const [ready,setReady]=useState(false);
  const [error,setError]=useState("");
  useEffect(()=>{
    if(started.current)return;
    started.current=true;
    const code=window.location.hash.slice(1);
    if(!code){setReady(true);return;}
    history.replaceState(null,"","/share/pos");
    void fetch("/api/shared-pos/exchange",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code}),cache:"no-store"})
      .then(async r=>{if(!r.ok)throw new Error((await r.json()).message);setReady(true);})
      .catch(e=>setError(e.message || "POS Link သုံး၍ မရပါ။"));
  },[]);
  if(!ready)return <main role="status" className="mx-auto max-w-lg p-10">{error||"POS ချိတ်ဆက်နေပါသည်…"}</main>;
  return <main className="h-dvh min-h-0 w-full"><MiniShopPOS initialProducts={[]} cashierName="" /></main>;
}