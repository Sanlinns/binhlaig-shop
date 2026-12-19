"use client";
import { ScanFace } from "lucide-react";
import { FACE_UNAVAILABLE } from "@/lib/face/types";
import { useFaceStatus } from "@/lib/face/use-face-status";
import { faceMessage } from "@/lib/face/messages";

export default function FaceUnlockDialog({ sharedTerminal = false }: { sharedTerminal?: boolean } = {}) {
  const { status, loading, error, refresh } = useFaceStatus();
  // The reference redeem revokes the owner bearer used by both POS session modes.
  // A verified result cannot safely be substituted for the existing POS session.
  return <div className="space-y-2">
    <button type="button" disabled={loading || !status?.canUnlock} aria-describedby="face-unlock-unavailable" className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-cyan-500/20 bg-cyan-500/5 px-4 text-sm text-slate-500 disabled:opacity-70"><ScanFace size={22} /> Face Unlock</button>
    <p id="face-unlock-unavailable" role={error ? "alert" : "status"} className="text-center text-xs leading-6 text-slate-500">{error?.message ?? (loading ? "စစ်ဆေးနေသည်…" : status?.message ?? FACE_UNAVAILABLE)}</p>
    {!loading && status && <p className="text-center text-xs leading-6 text-slate-500">{sharedTerminal ? "ဤမျှဝေ POS အတွက် သတ်မှတ်ထားသော ဝန်ထမ်းကိုသာ အသုံးပြုနိုင်ပါသည်။ လက်ရှိ Backend မှ လုံခြုံသော မျက်နှာဝင်ရောက်နည်း မပံ့ပိုးသေးပါ။" : faceMessage("FACE_POS_HANDOFF_UNSUPPORTED")}</p>}
    {(error?.code || status?.errorCode) && <p className="text-center font-mono text-xs text-slate-500">{error?.code ?? status?.errorCode}</p>}
    <button type="button" disabled={loading} onClick={() => void refresh()} className="min-h-10 w-full text-xs text-blue-500">{loading ? "စစ်ဆေးနေသည်…" : "Check service / Retry"}</button>
  </div>;
}
