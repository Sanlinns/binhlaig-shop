"use client";
import { useEffect, useRef, useState } from "react";
import { FACE_UNAVAILABLE } from "@/lib/face/types";
import type { Staff } from "@/lib/staff/types";
import FaceStatusBadge from "./FaceStatusBadge";
import { getFaceStatus } from "@/lib/face/client";

export default function FaceRegisterDialog({ staff, onClose }: { staff: Staff; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [identity, setIdentity] = useState(false);
  const [consent, setConsent] = useState(false);
  const [message, setMessage] = useState(FACE_UNAVAILABLE);
  const [busy, setBusy] = useState(false);
  async function retry() {
    if (busy) return;
    setBusy(true);
    try { setMessage((await getFaceStatus()).message); }
    catch (error) { setMessage(error instanceof Error ? error.message : FACE_UNAVAILABLE); }
    finally { setBusy(false); }
  }
  useEffect(() => { const el = dialog.current!; el.showModal(); return () => el.close(); }, []);
  return <dialog ref={dialog} onCancel={onClose} aria-labelledby="face-register-title" className="m-auto max-h-[90dvh] w-[min(94vw,560px)] space-y-5 overflow-y-auto rounded-2xl bg-white p-6 text-slate-900 shadow-2xl backdrop:bg-slate-950/70 dark:bg-slate-900 dark:text-white">
    <h2 id="face-register-title" className="text-xl font-semibold">Face Registration</h2>
    <p className="break-words">{staff.fullName} · Staff ID {staff.staffId ?? "—"} · Shop {staff.shopCode} ({staff.shopId})</p>
    <FaceStatusBadge />
    <p className="text-sm text-slate-500">Registration date: မသိရသေးပါ</p>
    <p className="text-sm leading-7">မျက်နှာမှတ်ပုံတင်ခြင်းသည် ရွေးချယ်နိုင်သော POS ဝင်ရောက်နည်း ဖြစ်ပါသည်။ သဘောတူပါက မျက်နှာပုံကို ဆိုင်၏ Backend သို့ ပေးပို့ပြီး ဤဝန်ထမ်း၏ POS အထောက်အထား အတည်ပြုရန် အသုံးပြုမည်ဖြစ်ပါသည်။ ပိုင်ရှင် သို့မဟုတ် အုပ်ချုပ်သူထံ ဖျက်သိမ်းရန် တောင်းဆိုနိုင်ပါသည်။ Staff ID နှင့် Staff Card နည်းလမ်းများကို ဆက်လက်အသုံးပြုနိုင်ပါသည်။</p>
    <label className="flex min-h-12 items-start gap-3 text-sm leading-7"><input type="checkbox" checked={identity} onChange={e => setIdentity(e.target.checked)} className="mt-2" /> ဝန်ထမ်းအထောက်အထားနှင့် ဆိုင်ကို စစ်ဆေးပြီးပါပြီ။</label>
    <label className="flex min-h-12 items-start gap-3 text-sm leading-7"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-2" /> ဝန်ထမ်းက ရည်ရွယ်ချက်ကို နားလည်ပြီး မျက်နှာမှတ်ပုံတင်ရန် ဆန္ဒအလျောက် သဘောတူပါသည်။</label>
    <p role="status" className="text-sm leading-7 text-amber-700 dark:text-amber-300">{message} မှတ်ပုံတင်ခြင်းအတွက် ကင်မရာကို မဖွင့်နိုင်သေးပါ။</p>
    <div className="flex flex-wrap gap-3">
      <button type="button" disabled title={identity && consent ? FACE_UNAVAILABLE : "Identity confirmation and explicit consent required"} className="min-h-12 rounded-xl bg-blue-600 px-4 text-white opacity-50">Register / Update Face</button>
      <button type="button" disabled className="min-h-12 rounded-xl border px-4 opacity-50">Delete Face</button>
      <button type="button" disabled={busy} onClick={() => void retry()} className="min-h-12 rounded-xl border px-4">{busy ? "စစ်ဆေးနေသည်…" : "Retry service"}</button>
      <button type="button" onClick={onClose} className="min-h-12 rounded-xl bg-slate-500/10 px-5">Cancel</button>
    </div>
  </dialog>;
}
