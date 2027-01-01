"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from "react";

import {
  UserRoundPlus,
  Save,
  X,
  LoaderCircle,
} from "lucide-react";

import type {
  Staff,
  StaffInput,
} from "@/lib/staff/types";

interface Props {
  staff: Staff | null;
  onClose: () => void;
  onSave: (
    input: StaffInput
  ) => Promise<void>;
}

const field = "min-h-11 w-full min-w-0 rounded-xl bl-field px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-bl-blue disabled:opacity-60";
const labelStyle = "mb-1.5 block text-xs font-medium leading-relaxed text-bl-muted";
const roleLabel = (value:string) => ({OWNER:"ဆိုင်ပိုင်ရှင်",ADMIN:"စီမံခန့်ခွဲသူ",STAFF:"ဝန်ထမ်း",CASHIER:"ငွေရှင်းဝန်ထမ်း",MANAGER:"မန်နေဂျာ",KITCHEN:"မီးဖိုချောင်ဝန်ထမ်း"} as Record<string,string>)[value]??value;

const roles = [
  "STAFF",
  "CASHIER",
  "MANAGER",
  "KITCHEN",
];

function initialForm(staff: Staff | null) {
  return {
    fullName: staff?.fullName ?? "",
    staffId: String(staff?.staffId ?? ""),
    email: staff?.email ?? "",
    phone: staff?.phone ?? "",
    nrc: staff?.nrc ?? "",

    dateOfBirth: staff?.dateOfBirth ?? "",

    role: staff?.role?.toUpperCase() ?? "STAFF",
    branch: staff?.branch ?? "",
    status: staff?.status?.toUpperCase() ?? "ACTIVE",

    startDate: staff?.startDate ?? "",
    salary: String(staff?.salary ?? ""),

    address: staff?.address ?? "",

    emergencyContact:
      staff?.emergencyContact ?? "",

    emergencyPhone:
      staff?.emergencyPhone ?? "",

    note: staff?.note ?? "",
    password: "",
  };
}

export default function StaffForm({
  staff,
  onClose,
  onSave,
}: Props) {
  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const titleId = useId();

  const [form, setForm] = useState(
    () => initialForm(staff)
  );

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const savingRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;

    dialog?.showModal();

    return () => {
      dialog?.close();
    };
  }, []);

  function update(
    key: keyof typeof form,
    value: string
  ) {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();

    if (savingRef.current) return;

    const staffId = Number(form.staffId);

    if (
      !Number.isSafeInteger(staffId) ||
      staffId <= 0
    ) {
      setError("Staff ID မမှန်ပါ။");
      return;
    }

    savingRef.current = true;

    setBusy(true);
    setError("");

    const nullable = (value: string) =>
      value.trim() || null;

    try {
      await onSave({
        fullName: form.fullName.trim(),
        staffId,
        email: form.email.trim(),

        phone: nullable(form.phone),
        nrc: nullable(form.nrc),

        role: form.role,
        branch: nullable(form.branch),
        status: form.status,

        dateOfBirth:
          form.dateOfBirth || null,

        startDate:
          form.startDate || null,

        salary:
          form.salary === ""
            ? null
            : Number(form.salary),

        address: nullable(form.address),

        emergencyContact:
          nullable(form.emergencyContact),

        emergencyPhone:
          nullable(form.emergencyPhone),

        note: nullable(form.note),

        ...(form.password
          ? { password: form.password }
          : {}),
      });
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Staff Save Error"
      );
    } finally {
      savingRef.current = false;
      setBusy(false);
    }
  }

  const fields = [
    {
      key: "fullName",
      label: "ဝန်ထမ်းအမည်",
      type: "text",
      required: true,
    },
    {
      key: "staffId",
      label: "ဝန်ထမ်း ID",
      type: "number",
      required: true,
    },
    {
      key: "email",
      label: "အီးမေးလ်",
      type: "email",
      required: true,
    },
    {
      key: "phone",
      label: "ဖုန်းနံပါတ်",
      type: "tel",
    },
    {
      key: "nrc",
      label: "မှတ်ပုံတင်အမှတ်",
      type: "text",
    },
    {
      key: "dateOfBirth",
      label: "မွေးသက္ကရာဇ်",
      type: "date",
    },
    {
      key: "branch",
      label: "ဌာနခွဲ",
      type: "text",
    },
    {
      key: "startDate",
      label: "အလုပ်စဝင်သည့်ရက်",
      type: "date",
    },
    {
      key: "salary",
      label: "လစာ",
      type: "number",
    },
    {
      key: "password",
      label: staff
        ? "စကားဝှက်အသစ် (မဖြည့်လည်းရသည်)"
        : "စကားဝှက်",
      type: "password",
      required: !staff,
    },
    {
      key: "emergencyContact",
      label: "အရေးပေါ် ဆက်သွယ်ရန်အမည်",
      type: "text",
    },
    {
      key: "emergencyPhone",
      label: "အရေးပေါ် ဖုန်းနံပါတ်",
      type: "tel",
    },
  ] as const;

  return <dialog lang="my" ref={dialogRef} aria-labelledby={titleId} onCancel={event=>{event.preventDefault();if(!busy)onClose();}} className="fixed inset-0 m-auto max-h-[92dvh] w-[95vw] max-w-3xl overflow-y-auto rounded-2xl border border-bl-border bg-bl-surface p-0 text-bl-ink shadow-bl-glass backdrop:bg-black/50 backdrop:backdrop-blur-sm">
    <form onSubmit={submit}>
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-bl-border bg-bl-surface px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bl-selected text-bl-blue"><UserRoundPlus size={21}/></span><h2 id={titleId} className="font-semibold leading-relaxed">{staff?"ဝန်ထမ်းအချက်အလက် ပြင်ဆင်ရန်":"ဝန်ထမ်းအသစ် ထည့်သွင်းရန်"}</h2></div>
        <button type="button" disabled={busy} onClick={onClose} aria-label="ပိတ်ရန်" className="grid size-11 shrink-0 place-items-center rounded-xl bl-field hover:bg-bl-accent disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-bl-blue"><X size={19}/></button>
      </header>
      <fieldset disabled={busy} className="min-w-0 space-y-4 p-4 sm:p-5">
        {error&&<p role="alert" className="rounded-xl border border-bl-border bg-bl-danger/10 p-3 text-sm text-bl-danger">{error}</p>}
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          {fields.map(item=><label key={item.key} className="min-w-0">
            <span className={labelStyle}>{item.label}{"required" in item && item.required && <span aria-hidden="true" className="ml-1 text-bl-danger">*</span>}</span>
            <input type={item.type} value={form[item.key]} required={"required" in item?item.required:false}
              min={item.key==="staffId"?1:item.key==="salary"?0:undefined}
              step={item.key==="salary"?"any":undefined}
              minLength={item.key==="password"?8:undefined} maxLength={item.key==="password"?72:undefined}
              autoComplete={item.key==="password"?"new-password":undefined}
              onChange={e=>update(item.key,e.target.value)} className={field}/>
          </label>)}
          <label className="min-w-0"><span className={labelStyle}>ဝန်ထမ်းရာထူး <span aria-hidden="true" className="text-bl-danger">*</span></span>
            <select value={form.role} onChange={e=>update("role",e.target.value)} className={field} required>
              {!roles.includes(form.role)&&<option value={form.role}>{roleLabel(form.role)}</option>}
              {roles.map(role=><option key={role} value={role}>{roleLabel(role)}</option>)}
            </select>
          </label>
          <label className="min-w-0"><span className={labelStyle}>အခြေအနေ</span>
            <select value={form.status} onChange={e=>update("status",e.target.value)} className={field}>
              {!["ACTIVE","INACTIVE"].includes(form.status)&&<option value={form.status}>{form.status}</option>}
              <option value="ACTIVE">အသုံးပြုနိုင်</option><option value="INACTIVE">ပိတ်ထား</option>
            </select>
          </label>
        </div>
        <label className="block"><span className={labelStyle}>နေရပ်လိပ်စာ</span><textarea value={form.address} onChange={e=>update("address",e.target.value)} rows={2} className={field+" resize-y"}/></label>
        <label className="block"><span className={labelStyle}>မှတ်ချက်</span><textarea value={form.note} onChange={e=>update("note",e.target.value)} rows={2} className={field+" resize-y"}/></label>
      </fieldset>
      <footer className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-bl-border bg-bl-surface px-4 py-3 sm:px-5">
        <button type="button" disabled={busy} onClick={onClose} className="inline-flex min-h-11 items-center justify-center rounded-xl bl-field px-4 text-sm font-medium hover:bg-bl-accent disabled:opacity-40">မလုပ်တော့ပါ</button>
        <button type="submit" disabled={busy} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bl-action px-4 text-sm font-semibold hover:brightness-95 disabled:opacity-50">
          {busy?<LoaderCircle size={17} className="motion-safe:animate-spin"/>:<Save size={17}/>}
          {busy?"သိမ်းဆည်းနေပါသည်…":"အချက်အလက် သိမ်းဆည်းရန်"}
        </button>
      </footer>
    </form>
  </dialog>;
}
