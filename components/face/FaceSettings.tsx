"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Camera, RefreshCw, ScanFace } from "lucide-react";
import { FaceClientError, updateFaceSetting } from "@/lib/face/client";
import { useFaceStatus } from "@/lib/face/use-face-status";
import { faceMessage } from "@/lib/face/messages";

const FaceCamera = dynamic(() => import("./FaceCamera"), { ssr: false });
const tones = {
  green: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  orange: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  red: "bg-red-500/10 text-red-700 dark:text-red-300",
  gray: "bg-slate-500/10 text-slate-600 dark:text-slate-400",
};
type Tone = keyof typeof tones;
function Indicator({ value, kind = "flag" }: { value: boolean | string | null | undefined; kind?: "flag" | "connection" | "ready" | "model" }) {
  let tone: Tone = "orange", label = "မသိရသေးပါ";
  if (typeof value === "boolean") {
    tone = value ? "green" : kind === "flag" ? "gray" : "red";
    label = value ? kind === "connection" ? "ချိတ်ဆက်ထားသည်" : kind === "ready" ? "အသင့်ဖြစ်သည်" : "ဖွင့်ထားသည်"
      : kind === "connection" ? "ချိတ်ဆက်၍ မရပါ" : kind === "ready" ? "အသင့်မဖြစ်သေးပါ" : "ပိတ်ထားသည်";
  } else if (typeof value === "string") {
    tone = value === "READY" ? "green" : value === "DISABLED" ? "gray" : ["INVALID", "FAILED", "LOAD_FAILED", "INCOMPATIBLE", "UNAVAILABLE"].includes(value) ? "red" : "orange";
    label = value;
  }
  return <span className={`inline-flex max-w-full items-center gap-2 rounded-full px-2.5 py-1 text-xs leading-5 ${tones[tone]}`}><span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" /><span className="break-words">{label}</span></span>;
}
const card = "min-w-0 space-y-4 rounded-xl border border-slate-200/80 p-4 dark:border-white/10";
const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-medium disabled:opacity-50 dark:border-white/15";
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-2 last:border-0 dark:border-white/5"><dt className="text-slate-500 dark:text-slate-400">{label}</dt><dd className="min-w-0 break-words text-right">{children}</dd></div>;
}
function DateValue({ value }: { value: string | null | undefined }) {
  return value ? <time dateTime={value}>{new Date(value).toLocaleString("my-MM")}</time> : <span className="text-slate-500">Backend မှ မပေးထားပါ</span>;
}
export default function FaceSettings() {
  const { status, loading, error, refresh } = useFaceStatus();
  const [camera, setCamera] = useState(false);
  const [confirmation, setConfirmation] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [saveError, setSaveError] = useState<FaceClientError | null>(null);
  const mutation = useRef<AbortController | null>(null);
  useEffect(() => () => mutation.current?.abort(), []);
  const switchDisabled = loading || saving || status?.settingsSupported !== true || status.shopEnabled === null ||
    (status.shopEnabled === false && !status.canEnableShop);
  async function save(enabled: boolean) {
    if (mutation.current || !status || switchDisabled) return;
    const controller = new AbortController(); mutation.current = controller;
    setSaving(true); setSaveError(null); setNotice(""); setConfirmation(null);
    try {
      await updateFaceSetting(enabled, status.settingsVersion, controller.signal);
      if (!controller.signal.aborted) {
        setNotice(enabled ? "ဆိုင်၏ Face Unlock ဆက်တင်ကို ဖွင့်ပြီး သိမ်းဆည်းထားပါပြီ။" : "ဆိုင်၏ Face Unlock ဆက်တင်ကို ပိတ်ပြီး သိမ်းဆည်းထားပါပြီ။");
        await refresh();
      }
    } catch (problem) {
      if (!controller.signal.aborted) {
        setSaveError(problem instanceof FaceClientError ? problem : new FaceClientError("ဆက်တင် သိမ်းဆည်း၍ မရပါ။ ပြန်စစ်ပါ။", "FACE_SETTINGS_UNAVAILABLE", 503));
        // A conflict, timeout or lost write response requires an authoritative reread.
        await refresh();
      }
    } finally {
      if (!controller.signal.aborted) setSaving(false);
      if (mutation.current === controller) mutation.current = null;
    }
  }
  async function check() {
    if (loading || saving) return;
    setSaveError(null); setNotice(""); setConfirmation(null);
    await refresh();
  }
  return <section aria-labelledby="face-settings-title" aria-busy={loading || saving} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 dark:border-white/10 dark:bg-white/[0.025] dark:text-slate-100 sm:p-5">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3"><span className="rounded-xl bg-cyan-500/10 p-3 text-cyan-600 dark:text-cyan-300"><ScanFace size={24} /></span><div><h2 id="face-settings-title" className="text-lg font-semibold">Face Authentication</h2><p className="mt-1 text-xs leading-6 text-slate-500">မျက်နှာဝန်ဆောင်မှုနှင့် ဆိုင်၏ လုံခြုံရေးဆက်တင်များ</p></div></div>
      <button type="button" onClick={() => void check()} disabled={loading || saving} className={button}><RefreshCw size={16} className={loading ? "animate-spin motion-reduce:animate-none" : ""} />{loading ? "စစ်ဆေးနေသည်…" : "Refresh Status"}</button>
    </header>
    {(error || saveError) && <div role="alert" className="rounded-xl bg-red-500/10 p-3 text-sm leading-7 text-red-700 dark:text-red-300">{(error ?? saveError)?.message}</div>}
    {notice && !error && <p role="status" className="rounded-xl bg-emerald-500/10 p-3 text-sm leading-7 text-emerald-700 dark:text-emerald-300">{notice}</p>}
    {loading ? <div role="status" className="grid gap-4 md:grid-cols-2"><span className="sr-only">မျက်နှာဝန်ဆောင်မှု အခြေအနေကို စစ်ဆေးနေသည်…</span>{[0, 1, 2, 3].map(item => <div key={item} aria-hidden="true" className={`${card} animate-pulse motion-reduce:animate-none`}><div className="h-4 w-1/3 rounded bg-slate-200 dark:bg-white/10" /><div className="h-20 rounded bg-slate-100 dark:bg-white/5" /></div>)}</div>
    : <div className="grid gap-4 md:grid-cols-2">
      <section className={card} aria-labelledby="face-system-title"><h3 id="face-system-title" className="text-sm font-semibold">System Status</h3><dl className="text-sm">
        <Field label="Backend connection"><Indicator value={status?.backendConnected} kind="connection" /></Field>
        <Field label="Frontend feature flag"><Indicator value={status?.frontendEnabled} /></Field>
        <Field label="Backend feature flag"><Indicator value={status?.backendEnabled} /></Field>
        <Field label="Backend prerequisites"><Indicator value={status?.backendReady} kind="ready" /></Field>
        <Field label="Authentication readiness"><Indicator value={status?.authenticationReady} kind="ready" /></Field>
        <Field label="Availability"><Indicator value={status ? status.available : null} kind="ready" /></Field>
      </dl></section>
      <section className={card} aria-labelledby="face-models-title"><h3 id="face-models-title" className="text-sm font-semibold">AI Models</h3><dl className="text-sm">
        <Field label="Detection"><Indicator value={status?.detectionModel} kind="model" /></Field>
        <Field label="Embedding / Recognition"><Indicator value={status?.embeddingModel} kind="model" /></Field>
        <Field label="Liveness / PAD"><Indicator value={status?.livenessModel} kind="model" /></Field>
      </dl><p className="text-xs leading-6 text-slate-500">Model ဖွင့်နိုင်ခြင်းတစ်ခုတည်းဖြင့် အထောက်အထား အတည်ပြု၍ မရပါ။ Backend ၏ လုံခြုံရေးအတည်ပြုချက် လိုအပ်ပါသည်။</p></section>
      <section className={card} aria-labelledby="face-security-title"><h3 id="face-security-title" className="text-sm font-semibold">Security</h3><dl className="text-sm">
        <Field label="Detection biometric validation"><Indicator value={status?.detectionReady} kind="ready" /></Field>
        <Field label="Embedding biometric validation"><Indicator value={status?.embeddingReady} kind="ready" /></Field>
        <Field label="Liveness readiness"><Indicator value={status?.livenessReady} kind="ready" /></Field>
        <Field label="Encryption configured"><Indicator value={status?.encryptionReady} kind="ready" /></Field>
        <Field label="Calibration configured"><Indicator value={status?.thresholdReady} kind="ready" /></Field>
        <Field label="Frontend capture protocol"><Indicator value={status?.captureSupported} kind="ready" /></Field>
        <Field label="Secure POS handoff"><Indicator value={status?.posHandoffSupported} kind="ready" /></Field>
      </dl></section>
      <section className={card} aria-labelledby="face-staff-title"><h3 id="face-staff-title" className="text-sm font-semibold">Staff Registration</h3><dl className="text-sm">
        <Field label="Registered staff count">{status?.registeredCount ?? <span className="text-amber-700 dark:text-amber-300">Backend မှ အရေအတွက် မပေးထားပါ</span>}</Field>
        <Field label="Backend enrollment readiness"><Indicator value={status?.enrollmentSupported} kind="ready" /></Field>
        <Field label="Last updated"><DateValue value={status?.updatedAt} /></Field>
      </dl><Link href="/dashboard/staff" className={`${button} text-blue-600 dark:text-blue-400`}>Face Registration စီမံရန်</Link></section>
      <section className={card} aria-labelledby="face-preference-title"><h3 id="face-preference-title" className="text-sm font-semibold">Face Unlock Settings</h3>
        <label className="flex min-h-12 items-center justify-between gap-3 text-sm font-medium"><span>Enable Face Unlock<small className="mt-1 block font-normal text-slate-500">ဆိုင်အလိုက် Backend တွင် သိမ်းဆည်းထားသော ဆက်တင်</small></span><input type="checkbox" role="switch" className="size-5 shrink-0 accent-blue-600 disabled:opacity-40" checked={status?.shopEnabled === true} disabled={switchDisabled} onChange={event => { setConfirmation(event.target.checked); setNotice(""); setSaveError(null); }} aria-describedby="face-setting-note" /></label>
        <p id="face-setting-note" className="text-xs leading-6 text-slate-500">{status?.settingsSupported === false ? faceMessage("FACE_SETTINGS_UNSUPPORTED") : status?.settingsErrorCode ? faceMessage(status.settingsErrorCode) : status?.shopEnabled === null || !status ? "ဆက်တင်အခြေအနေကို အတည်ပြု၍ မရသေးပါ။" : status.shopEnabled ? "AI အသင့်မဖြစ်သော်လည်း ဆက်တင်ကို ပိတ်နိုင်ပါသည်။" : status.canEnableShop ? "ဖွင့်ရန် အတည်ပြုပြီး Backend တွင် သိမ်းဆည်းပါ။" : "လိုအပ်သော လုံခြုံရေးစစ်ဆေးမှုများ အသင့်ဖြစ်မှသာ ဖွင့်နိုင်ပါသည်။"}</p>
        {confirmation !== null && <div className="space-y-3 rounded-lg bg-slate-500/5 p-3"><p className="text-sm leading-7">{confirmation ? "ဤဆိုင်အတွက် Face Unlock ဆက်တင် ဖွင့်ရန် အတည်ပြုပါသလား။" : "ဤဆိုင်အတွက် Face Unlock ဆက်တင် ပိတ်ရန် အတည်ပြုပါသလား။"}</p><div className="flex flex-wrap gap-2"><button type="button" disabled={switchDisabled} onClick={() => void save(confirmation)} className={button}>အတည်ပြု၍ သိမ်းဆည်းရန်</button><button type="button" onClick={() => setConfirmation(null)} className={button}>မလုပ်တော့ပါ</button></div></div>}
        {saving && <p role="status" className="text-sm">Backend တွင် သိမ်းဆည်းနေသည်…</p>}
        <p className="text-xs leading-6 text-slate-500">{faceMessage("FACE_POS_HANDOFF_UNSUPPORTED")}</p>
      </section>
    </div>}
    {!loading && !!status?.blockers.length && <aside aria-label="လိုအပ်သော ပြင်ဆင်မှုများ" className="rounded-xl bg-amber-500/10 p-4 text-sm leading-7 text-amber-800 dark:text-amber-200"><ul className="list-disc space-y-1 pl-5">{status.blockers.map(item => <li key={item.code}>{item.message}</li>)}</ul></aside>}
    <section className={card} aria-labelledby="face-diagnostics-title"><h3 id="face-diagnostics-title" className="text-sm font-semibold">Diagnostics</h3><dl className="grid gap-x-6 text-xs sm:grid-cols-2">
      <Field label="Last checked">{status ? <DateValue value={status.checkedAt} /> : "မစစ်ဆေးရသေးပါ"}</Field>
      <Field label="Backend code"><span className="font-mono">{error?.code ?? status?.errorCode ?? "—"}</span></Field>
      <Field label="Settings code"><span className="font-mono">{saveError?.code ?? status?.settingsErrorCode ?? "—"}</span></Field>
      <Field label="Settings API"><Indicator value={status?.settingsSupported} kind="connection" /></Field>
    </dl></section>
    <footer className="flex flex-wrap items-center gap-3"><button type="button" onClick={() => setCamera(true)} className={`${button} bg-blue-600 text-white`}><Camera size={17} />Camera Test</button><p className="max-w-xl text-xs leading-6 text-slate-500">ကင်မရာ စမ်းသပ်မှုသည် Backend နှင့် သီးခြားဖြစ်ပြီး မှတ်ပုံတင်ခြင်း သို့မဟုတ် POS ဝင်ရောက်ခြင်း မပြုလုပ်ပါ။</p></footer>
    {camera && <FaceCamera onClose={() => setCamera(false)} />}
  </section>;
}
