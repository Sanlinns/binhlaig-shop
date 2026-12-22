"use client";
import { useEffect, useRef, useState } from "react";
import { FACE_UNAVAILABLE } from "@/lib/face/types";
import { faceMessage } from "@/lib/face/messages";
import { useFaceStatus } from "@/lib/face/use-face-status";
import type { Staff } from "@/lib/staff/types";
import dynamic from "next/dynamic";
import Link from "next/link";
import FaceStatusBadge from "./FaceStatusBadge";
import { deleteFace, FaceClientError } from "@/lib/face/client";

const FaceCamera = dynamic(() => import("./FaceCamera"), { ssr: false });

export default function FaceRegisterDialog({ staff, onClose }: { staff: Staff; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [identity, setIdentity] = useState(false);
  const [consent, setConsent] = useState(false);
  const [camera, setCamera] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");
  const pending = useRef<AbortController | null>(null);
  const { status, loading, error, refresh } = useFaceStatus(staff.id);
  const busy = loading || deleting;
  const active = staff.status === "ACTIVE";
  useEffect(() => {
    const el = dialog.current!; el.showModal();
    return () => { el.close(); pending.current?.abort(); };
  }, []);
  async function retry() { if (busy) return; setProblem(""); setNotice(""); await refresh(); }
  async function remove() {
    if (busy || pending.current || !confirmDelete || status?.registered !== true) return;
    const controller = new AbortController(); pending.current = controller;
    setDeleting(true); setProblem(""); setNotice("");
    try {
      await deleteFace(staff.id, controller.signal);
      if (!controller.signal.aborted) {
        setConfirmDelete(false); setNotice("မျက်နှာမှတ်ပုံတင်ကို Backend မှ ဖျက်သိမ်းပြီးပါပြီ။");
        await refresh();
      }
    } catch (error) {
      if (!controller.signal.aborted) { setProblem(error instanceof FaceClientError ? `${error.message} (${error.code})` : FACE_UNAVAILABLE); await refresh(); }
    } finally { if (!controller.signal.aborted) setDeleting(false); if (pending.current === controller) pending.current = null; }
  }
  return <dialog ref={dialog} onCancel={onClose} aria-labelledby="face-register-title" aria-busy={busy} className="m-auto max-h-[90dvh] w-[min(94vw,760px)] space-y-5 overflow-y-auto rounded-2xl bg-white p-6 text-slate-900 shadow-2xl backdrop:bg-slate-950/70 dark:bg-slate-900 dark:text-white">
    <h2 id="face-register-title" className="text-xl font-semibold">Face Registration</h2>
    <p className="break-words">{staff.fullName} · Staff ID {staff.staffId ?? "—"} · Shop {staff.shopCode} ({staff.shopId})</p>
    <FaceStatusBadge registered={loading ? null : status?.registered} />
    <p className="text-sm text-slate-500">Registration date: {status?.registeredAt ? new Date(status.registeredAt).toLocaleString("my-MM") : status?.registered === false ? "မှတ်ပုံမတင်ရသေးပါ" : "မသိရသေးပါ"}</p>
    <p className="text-sm leading-7">မျက်နှာမှတ်ပုံတင်ခြင်းသည် ရွေးချယ်နိုင်သော POS ဝင်ရောက်နည်း ဖြစ်ပါသည်။ သဘောတူပါက မျက်နှာပုံကို ဆိုင်၏ Backend သို့ ပေးပို့ပြီး ဤဝန်ထမ်း၏ POS အထောက်အထား အတည်ပြုရန် အသုံးပြုမည်ဖြစ်ပါသည်။ ပိုင်ရှင် သို့မဟုတ် အုပ်ချုပ်သူထံ ဖျက်သိမ်းရန် တောင်းဆိုနိုင်ပါသည်။ Staff ID နှင့် Staff Card နည်းလမ်းများကို ဆက်လက်အသုံးပြုနိုင်ပါသည်။</p>
    <label className="flex min-h-12 items-start gap-3 text-sm leading-7"><input type="checkbox" checked={identity} onChange={e => setIdentity(e.target.checked)} className="mt-2" /> ဝန်ထမ်းအထောက်အထားနှင့် ဆိုင်ကို စစ်ဆေးပြီးပါပြီ။</label>
    <label className="flex min-h-12 items-start gap-3 text-sm leading-7"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-2" /> ဝန်ထမ်းက ရည်ရွယ်ချက်ကို နားလည်ပြီး မျက်နှာမှတ်ပုံတင်ရန် ဆန္ဒအလျောက် သဘောတူပါသည်။</label>
    {!active && <p className="text-sm text-amber-700 dark:text-amber-300">မှတ်ပုံတင်ရန် အသုံးပြုနိုင်သော ဝန်ထမ်းဖြစ်ရန် လိုအပ်ပါသည်။ ဖျက်သိမ်းခြင်းကို ဆက်လုပ်နိုင်ပါသည်။</p>}
    {busy ? <p role="status" className="text-sm">Backend အခြေအနေ စစ်ဆေးနေသည်…</p> : !status?.canEnroll && <p className="rounded-xl bg-amber-500/10 p-4 text-sm leading-7 text-amber-700 dark:text-amber-300">မျက်နှာမှတ်ပုံတင်ခြင်းအတွက် Server အသင့်မဖြစ်သေးပါ။ Camera ကို သီးခြားစမ်းသပ်နိုင်ပါသည်။</p>}
    <details className="rounded-xl border border-slate-200 p-4 text-sm leading-7 dark:border-white/10">
      <summary className="cursor-pointer">အသေးစိတ် စစ်ဆေးရန်</summary>
      <p>Backend enrollment: {status?.enrollmentSupported === true ? "အသင့်ဖြစ်သည်" : status?.enrollmentSupported === false ? "အသင့်မဖြစ်သေးပါ" : "မသိရသေးပါ"}</p>
      {status?.blockers.map(item => <p key={item.code}>{item.message}</p>)}
      <p>{faceMessage("FACE_CAPTURE_UNSUPPORTED")}</p>
      <Link href="/dashboard/settings" className="text-blue-600 dark:text-blue-400">Face Settings သို့သွားရန်</Link>
    </details>
    {(problem || error) && <p role="alert" className="text-sm leading-7 text-red-600 dark:text-red-300">{problem || `${error?.message} (${error?.code})`}</p>}
    {notice && !error && <p role="status" className="text-sm leading-7 text-green-700 dark:text-green-300">{notice}</p>}
    {status?.registered && <label className="flex min-h-12 items-center gap-3 text-sm"><input type="checkbox" checked={confirmDelete} onChange={e => setConfirmDelete(e.target.checked)} /> ဤဝန်ထမ်း၏ မျက်နှာမှတ်ပုံတင်ကို အပြီးဖျက်ရန် အတည်ပြုပါသည်။</label>}
    <div className="flex flex-wrap gap-3">
      <button type="button" disabled={!active || !identity || !consent || busy || !status?.canEnroll} title={faceMessage("FACE_CAPTURE_UNSUPPORTED")} className="min-h-12 rounded-xl bg-blue-600 px-4 text-white disabled:opacity-50">{status?.registered ? "Update Face" : "Register Face"}</button>
      <button type="button" disabled={busy || !confirmDelete || status?.registered !== true} onClick={() => void remove()} className="min-h-12 rounded-xl border px-4 disabled:opacity-50">Delete Face</button>
      <button type="button" onClick={() => setCamera(true)} className="min-h-12 rounded-xl bg-cyan-600 px-4 text-white">Camera စမ်းသပ်ရန်</button>
      <button type="button" disabled={busy} onClick={() => void retry()} className="min-h-12 rounded-xl border px-4">Retry service</button>
      <button type="button" onClick={onClose} className="min-h-12 rounded-xl bg-slate-500/10 px-5">ပိတ်ရန်</button>
    </div>
    {camera && <FaceCamera onClose={() => setCamera(false)} />}
  </dialog>;
}
