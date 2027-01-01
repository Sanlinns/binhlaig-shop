"use client";

import {
  useEffect,
  useRef,
} from "react";

import {
  Trash2,
  X,
  Loader2,
  AlertTriangle,
} from "lucide-react";

import type {
  Staff,
} from "@/lib/staff/types";

import StaffAvatar from "./StaffAvatar";

/* ========================================
   TYPES
======================================== */

type Props = {
  staff: Staff;
  busy: boolean;
  error?: string;
  uncertain?: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
};

/* ========================================
   DELETE STAFF DIALOG
======================================== */

export default function DeleteStaffDialog({
  staff,
  busy,
  error = "",
  uncertain = false,
  onClose,
  onConfirm,
}: Props) {
  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const cancelRef =
    useRef<HTMLButtonElement>(null);

  /* ======================================
     OPEN DIALOG
  ====================================== */

  useEffect(() => {
    const dialog =
      dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    cancelRef.current?.focus();

    return () => {
      if (dialog?.open) {
        dialog.close();
      }
    };
  }, []);

  return <dialog lang="my" ref={dialogRef} aria-labelledby="delete-staff-title" aria-describedby="delete-staff-description" onCancel={event=>{event.preventDefault();if(!busy)onClose();}} className="fixed inset-0 m-auto max-h-[90dvh] w-[94vw] max-w-md overflow-y-auto rounded-2xl border border-bl-border bg-bl-surface p-0 text-bl-ink shadow-bl-glass backdrop:bg-black/50 backdrop:backdrop-blur-sm">
    <header className="flex items-center justify-between gap-3 border-b border-bl-border px-4 py-3"><h2 id="delete-staff-title" className="flex items-center gap-2 text-sm font-semibold text-bl-danger"><Trash2 size={19}/> ဝန်ထမ်း ဖျက်သိမ်းရန်</h2><button type="button" disabled={busy} onClick={onClose} aria-label="ပိတ်ရန်" className="grid size-11 place-items-center rounded-xl bl-field hover:bg-bl-accent disabled:opacity-40"><X size={19}/></button></header>
    <div className="space-y-4 p-5">
      <p id="delete-staff-description" className="text-sm leading-relaxed">အောက်ပါဝန်ထမ်းကို ဖျက်သိမ်းရန် သေချာပါသလား။</p>
      <section className="flex items-center gap-3 rounded-2xl bl-panel p-4">
        <StaffAvatar key={staff.id+":"+(staff.imageUrl??"")} name={staff.fullName} imageUrl={staff.imageUrl} size={64} className="ring-1 ring-bl-border"/>
        <div className="min-w-0 flex-1"><h3 className="break-words font-semibold">{staff.fullName}</h3><p className="mt-1 font-mono text-xs text-bl-blue">ID: {staff.staffId??"—"}</p><div className="mt-2 flex flex-wrap gap-2 text-xs"><span className="rounded-lg bl-selected px-2 py-1">{staff.role||"—"}</span><span className="rounded-lg bl-field px-2 py-1 text-bl-muted">{staff.branch||"—"}</span></div></div>
      </section>
      <div className="flex items-start gap-2 rounded-xl border border-bl-border bg-bl-warning/10 p-3 text-sm text-bl-warning"><AlertTriangle size={20} className="shrink-0"/><p>ဖျက်သိမ်းပြီးနောက် ဤဝန်ထမ်း၏ POS အသုံးပြုခွင့်ကို ပိတ်သိမ်းရပါမည်။</p></div>
      {error&&<p role="alert" className="whitespace-pre-wrap break-words rounded-xl border border-bl-border bg-bl-danger/10 p-3 text-sm text-bl-danger">{error}</p>}
      {uncertain&&<p className="text-sm text-bl-warning">ဤစာမျက်နှာကို ပိတ်ပြီး ဝန်ထမ်းစာရင်းကို ပြန်လည်ရယူ၍ စစ်ဆေးပါ။</p>}
    </div>
    <footer className="grid grid-cols-2 gap-3 border-t border-bl-border p-4">
      <button ref={cancelRef} type="button" disabled={busy} onClick={onClose} className="min-h-11 rounded-xl bl-field px-3 text-sm font-semibold hover:bg-bl-accent disabled:opacity-40">{uncertain?"ပိတ်ရန်":"မလုပ်တော့ပါ"}</button>
      <button type="button" disabled={busy||uncertain} onClick={()=>{void onConfirm();}} className="inline-flex min-h-11 touch-manipulation items-center justify-center gap-2 rounded-xl bg-red-700 px-3 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-40">
        {busy?<Loader2 size={17} className="motion-safe:animate-spin"/>:<Trash2 size={17}/>}
        {busy?"ဖျက်သိမ်းနေသည်…":"ဖျက်သိမ်းရန်"}
      </button>
    </footer>
  </dialog>;
}
