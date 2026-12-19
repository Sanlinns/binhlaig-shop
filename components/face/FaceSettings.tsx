"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { getFaceStatus } from "@/lib/face/client";
import { FACE_UNAVAILABLE, type FaceStatus } from "@/lib/face/types";

const FaceCamera = dynamic(() => import("./FaceCamera"), { ssr: false });

export default function FaceSettings() {
  const [camera, setCamera] = useState(false);
  const [status, setStatus] = useState<FaceStatus | null>(null);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  async function check() {
    if (busy) return;
    setBusy(true); setProblem("");
    try { setStatus(await getFaceStatus()); }
    catch (e) { setProblem(e instanceof Error ? e.message : FACE_UNAVAILABLE); }
    finally { setBusy(false); }
  }
  return <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-white/[0.025]">
    <h2 className="text-lg font-semibold">Face Authentication</h2>
    <p className="text-sm leading-7 text-slate-500 dark:text-slate-400">{FACE_UNAVAILABLE}</p>
    <dl className="grid gap-2 text-sm sm:grid-cols-2">
      <div><dt>Availability</dt><dd>အသုံးမပြုနိုင်သေးပါ</dd></div>
      <div><dt>Backend service</dt><dd>API contract လိုအပ်ပါသည်</dd></div>
      <div><dt>Server feature flag</dt><dd>{status ? status.enabled ? "Enabled (backend unavailable)" : "Disabled" : "မစစ်ဆေးရသေးပါ"}</dd></div>
      <div><dt>Registered staff / Last updated</dt><dd>ဝန်ဆောင်မှုမှ အချက်အလက် မရရှိသေးပါ</dd></div>
    </dl>
    <label className="flex min-h-12 items-center gap-3 text-sm"><input type="checkbox" role="switch" checked={false} disabled aria-describedby="face-setting-note" /> Enable Face Unlock</label>
    <p id="face-setting-note" className="text-xs text-slate-500">ဆိုင်အလိုက် လုံခြုံစွာ သိမ်းဆည်းနိုင်သော Backend setting လိုအပ်ပါသည်။</p>
    {problem && <p role="alert" className="text-sm text-red-500">{problem}</p>}
    <div className="flex flex-wrap gap-3 text-sm">
      <button type="button" onClick={() => setCamera(true)} className="min-h-12 rounded-xl bg-blue-600 px-5 text-white">Camera Test</button>
      <button type="button" onClick={() => void check()} disabled={busy} className="min-h-12 rounded-xl border border-slate-300 px-4 dark:border-white/20">{busy ? "စစ်ဆေးနေသည်…" : "Check service / Retry"}</button>
      <Link href="/dashboard/staff" className="flex min-h-12 items-center rounded-xl px-4 text-blue-500">Face Registration စီမံရန်</Link>
    </div>
    {camera && <FaceCamera onClose={() => setCamera(false)} />}
  </section>;
}
