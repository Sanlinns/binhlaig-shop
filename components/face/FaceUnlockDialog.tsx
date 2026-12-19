"use client";
import { ScanFace } from "lucide-react";
import { FACE_UNAVAILABLE } from "@/lib/face/types";

// The backend adapter does not exist. Keep this entry point disabled: no camera,
// browser detection callback, or ID-only login fallback may authorize face unlock.
export default function FaceUnlockDialog() {
  return <div className="space-y-2">
    <button type="button" disabled aria-describedby="face-unlock-unavailable" className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-cyan-500/20 bg-cyan-500/5 px-4 text-sm text-slate-500 opacity-70"><ScanFace size={22} /> Face Unlock</button>
    <p id="face-unlock-unavailable" className="text-center text-xs leading-6 text-slate-500">{FACE_UNAVAILABLE}</p>
  </div>;
}
