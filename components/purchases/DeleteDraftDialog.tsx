"use client";

import { useEffect, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { button, input } from "./ui";
import { api } from "@/lib/purchases/client";
import { money } from "@/lib/purchases/calculations";

type Draft = {
  id: number; purchaseNo: string; version?: number; status: string;
  grandTotal: number; currency: string; purchaseDate: string;
};

export default function DeleteDraftDialog({row, close}: {
  row: Draft; close: (deleted: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const lock = useRef(false);
  const [typed,setTyped] = useState("");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [version,setVersion] = useState<number | null>(null);
  const eligible = version !== null && row.status === "DRAFT";
  useEffect(() => {
    const controller = new AbortController();
    const {signal} = controller;
    api<Draft & {paidAmount:number}>("purchases/"+row.id, undefined, {signal}).then(current=>{
      if (signal.aborted) return;
      if (current.id !== row.id || !row.purchaseNo || current.purchaseNo !== row.purchaseNo ||
          current.status !== "DRAFT" || current.purchaseDate !== row.purchaseDate ||
          current.currency !== row.currency || Number(current.grandTotal) !== Number(row.grandTotal) ||
          current.paidAmount == null || Number(current.paidAmount) !== 0 ||
          typeof current.version !== "number" || !Number.isSafeInteger(current.version) ||
          current.version < 0 || (row.version != null && row.version !== current.version)) {
        setError("စာရင်းပြောင်းထားသည် သို့မဟုတ် ဖျက်၍မရသော စာရင်းဖြစ်သည်။ ပိတ်ပြီး ပြန်စစ်ပါ။");
        return;
      }
      setVersion(current.version);
    }).catch(()=>{
      if (!signal.aborted) setError("မူကြမ်းကို ပြန်စစ်၍မရပါ။ မဖျက်ရသေးပါ။");
    });
    return () => controller.abort();
  },[row]);
  const ready = eligible && typed.trim() === row.purchaseNo && !busy && !error;
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  async function remove() {
    if (!ready || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const params = new URLSearchParams({
        id:String(row.id), purchaseNo:typed.trim(), version:String(version),
      });
      const response = await fetch("/api/purchases/delete-draft?"+params, {
        method:"DELETE", cache:"no-store", credentials:"same-origin", redirect:"error",
      });
      const data = await response.json().catch(()=>null);
      if (response.ok && data?.deleted === true && data.id === row.id && data.purchaseNo === row.purchaseNo) {
        close(true);
        return;
      }
      const message = response.status === 405 ? "Spring Boot DELETE API ဖွင့်ထားခြင်း ရှိမရှိ စစ်ပါ။" :
        response.status === 404 ? "မူကြမ်း သို့မဟုတ် DELETE API မတွေ့ပါ။ စာရင်းပြန်စစ်ပါ။" :
        response.status === 409 ? "စာရင်း ပြောင်းလဲထားသည် သို့မဟုတ် ဖျက်ခွင့်မရှိသော စာရင်းဖြစ်သည်။" :
        [401,403].includes(response.status) ? "အကောင့်နှင့် ဖျက်ခွင့်ကို စစ်ဆေးပါ။" :
        "ဖျက်ပြီးကြောင်း အတည်မပြုနိုင်ပါ။ ပိတ်ပြီး စာရင်းပြန်စစ်ပါ။";
      setError(message+" ("+response.status+" · "+(data?.code || "DELETE_FAILED")+")");
    } catch {
      setError("ချိတ်ဆက်မှု ပြတ်သွားပါသည်။ ထပ်မဖျက်မီ ပိတ်ပြီး စာရင်းပြန်စစ်ပါ။");
    } finally {
      lock.current=false;
      setBusy(false);
    }
  }
  return <dialog ref={ref} aria-labelledby="delete-draft-title"
    onCancel={event=>{event.preventDefault(); if(!lock.current) close(false);}}
    className="fixed inset-0 m-auto max-h-[90dvh] w-[min(92vw,460px)] overflow-y-auto rounded-3xl bg-white p-6 text-sm leading-7 text-neutral-900 shadow-2xl backdrop:bg-black/50 dark:bg-neutral-900 dark:text-neutral-100">
    <h2 id="delete-draft-title" className="flex items-center gap-2 text-lg font-semibold">
      <Trash2 className="text-red-500" size={22}/> မူကြမ်းကို အပြီးဖျက်မလား။
    </h2>
    <div className="my-4 rounded-xl bg-neutral-500/10 p-4">
      <strong className="select-all">{row.purchaseNo}</strong>
      <p>{row.purchaseDate} · {money(row.grandTotal,row.currency)}</p>
    </div>
    <p className="text-red-600 dark:text-red-300">မူကြမ်းနှင့် ပစ္စည်းလိုင်းများ အပြီးပျက်ပါမည်။ ပြန်ယူ၍ မရပါ။</p>
    {eligible ? <label className="my-4 block">အတည်ပြုရန် အထက်ပါ ဝယ်ယူစာရင်းနံပါတ်ကို ထည့်ပါ။
      <input autoComplete="off" spellCheck={false} className={input+" mt-2 w-full"} value={typed}
        disabled={busy || !!error} onChange={e=>setTyped(e.target.value)}/>
    </label> : (!error && <p role="status">မူကြမ်းကို စစ်ဆေးနေသည်…</p>)}
    {error && <p role="alert" className="break-words">{error}</p>}
    <div className="mt-4 flex justify-end gap-3">
      <button type="button" disabled={busy} className={button} onClick={()=>close(false)}>ပိတ်ရန်</button>
      <button type="button" disabled={!ready} onClick={()=>void remove()}
        className="min-h-11 rounded-xl bg-red-600 px-4 font-semibold text-white disabled:opacity-40">
        {busy?"ဖျက်နေသည်…":"အပြီးဖျက်မည်"}
      </button>
    </div>
  </dialog>;
}
