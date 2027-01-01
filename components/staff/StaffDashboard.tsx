"use client";
import { useMoneyFormatter } from "@/components/currency/CurrencyProvider";

import { useRef, useState } from "react";
import Link from "next/link";

import {
  Users,
  UserPlus,
  UserCheck,
  UserX,
  Search,
  RefreshCw,
  Pencil,
  Eye,
  ContactRound,
  Trash2,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";

import type {
  Staff,
  StaffInput,
} from "@/lib/staff/types";

import StaffForm from "./StaffForm";
import StaffAvatar from "./StaffAvatar";
import DeleteStaffDialog from "./DeleteStaffDialog";


/* ========================================
   COMMON STYLES
======================================== */

const panel = "min-w-0 rounded-2xl bl-surface-frame p-4 sm:p-5";
const control = "min-h-11 min-w-0 rounded-xl bl-field px-3 text-sm focus-visible:outline-2 focus-visible:outline-bl-blue";
const action = "inline-flex size-11 shrink-0 items-center justify-center rounded-xl bl-field transition-colors hover:bg-bl-accent disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-bl-blue";
const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-bl-blue disabled:opacity-50";
const roleLabel = (role: string) => ({OWNER:"ဆိုင်ပိုင်ရှင်",ADMIN:"စီမံခန့်ခွဲသူ",MANAGER:"မန်နေဂျာ",CASHIER:"ငွေရှင်းဝန်ထမ်း",KITCHEN:"မီးဖိုချောင်ဝန်ထမ်း",STAFF:"ဝန်ထမ်း",UNKNOWN:"မသတ်မှတ်ရသေး"} as Record<string,string>)[role] ?? role;
const statusLabel = (status: string) => ({ACTIVE:"အသုံးပြုနိုင်",INACTIVE:"ပိတ်ထား",UNKNOWN:"မသိရှိရ"} as Record<string,string>)[status] ?? status;
const statusColor = (status: string) => status==="ACTIVE"?"bg-bl-success/10 text-bl-success":status==="INACTIVE"?"bg-bl-danger/10 text-bl-danger":"bg-bl-accent text-bl-muted";
const count=(n:number)=>n.toLocaleString("en-US");

/* ========================================
   HELPERS
======================================== */

const statusOf = (staff: Staff) =>
  staff.status?.trim().toUpperCase() ||
  "UNKNOWN";

function canPrintCard(staff: Staff) {
  return statusOf(staff) === "ACTIVE" &&
    typeof staff.staffId === "number" &&
    Number.isSafeInteger(staff.staffId) && staff.staffId > 0;
}

function cardHref(staff: Staff) {
  return `/dashboard/staff/cards?staffId=${encodeURIComponent(String(staff.staffId))}`;
}

const roleOf = (staff: Staff) =>
  staff.role?.trim().toUpperCase() ||
  "UNKNOWN";



function getRoleColor(role: string) {
  switch (role) {
    case "ADMIN": case "OWNER": return "bg-bl-warning/10 text-bl-warning";
    case "MANAGER": return "bg-bl-violet/15 text-bl-violet";
    case "CASHIER": return "bg-bl-blue/10 text-bl-blue";
    default: return "bg-bl-accent/55 text-bl-ink";
  }
}

/* ========================================
   STAFF DASHBOARD
======================================== */

export default function StaffDashboard({
  initialStaff,
}: {
  initialStaff: Staff[];
}) {
  const { formatMoney: money } = useMoneyFormatter();
  const [staff, setStaff] =
    useState(initialStaff);

  const [query, setQuery] =
    useState("");

  const [role, setRole] =
    useState("ALL");

  const [status, setStatus] =
    useState("ALL");

  const [page, setPage] =
    useState(1);

  const [pageSize, setPageSize] =
    useState(15);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [blocked, setBlocked] =
    useState(false);

  const [editing, setEditing] =
    useState<Staff | null>(null);

  const [viewing, setViewing] =
    useState<Staff | null>(null);

  const [deleting, setDeleting] = useState<Staff | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deleteUncertain, setDeleteUncertain] = useState(false);

  const pendingRef = useRef(false);

  const detailRef =
    useRef<HTMLDialogElement>(null);

  /* ========================================
     STAFF SUMMARY
  ======================================== */

  const activeCount = staff.filter(
    (item) => statusOf(item) === "ACTIVE"
  ).length;

  const inactiveCount = staff.filter(
    (item) => statusOf(item) === "INACTIVE"
  ).length;

  const summaries = [
    { label: "စုစုပေါင်းဝန်ထမ်း", value: staff.length, icon: Users, color:"text-bl-blue", background:"bg-bl-blue/15" },
    { label: "အသုံးပြုနိုင်သော ဝန်ထမ်း", value: activeCount, icon: UserCheck, color:"text-bl-success", background:"bg-bl-success/15" },
    { label: "ပိတ်ထားသော ဝန်ထမ်း", value: inactiveCount, icon: UserX, color:"text-bl-danger", background:"bg-bl-danger/15" },
  ];

  /* ========================================
     ROLE OPTIONS
  ======================================== */

  const roles = Array.from(
    new Set(
      staff
        .map(roleOf)
        .filter((item) => item !== "UNKNOWN")
    )
  ).sort();

  /* ========================================
     SEARCH & FILTER
  ======================================== */

  const search = query.trim().toLowerCase();

  const filtered = staff.filter((item) => {
    const searchable = [
      item.fullName,
      item.staffId,
      item.phone,
      item.email,
      item.branch,
      item.role,
    ]
      .join(" ")
      .toLowerCase();

    const matchesSearch =
      !search ||
      searchable.includes(search);

    const matchesRole =
      role === "ALL" ||
      roleOf(item) === role;

    const matchesStatus =
      status === "ALL" ||
      statusOf(item) === status;

    return (
      matchesSearch &&
      matchesRole &&
      matchesStatus
    );
  });

  /* ========================================
     PAGINATION
  ======================================== */

  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / pageSize)
  );

  const currentPage = Math.min(
    page,
    totalPages
  );

  const start =
    (currentPage - 1) * pageSize;

  const visibleStaff = filtered.slice(
    start,
    start + pageSize
  );

  /* ========================================
     AUTHORIZATION
  ======================================== */

  function handleDenied(code: number) {
    if (code !== 401 && code !== 403) {
      return;
    }

    setBlocked(true);

    setStaff([]);
    setViewing(null);
    setEditing(null);
    setDeleting(null);
    setDeleteError("");

    detailRef.current?.close();

    if (code === 401) {
      window.location.assign("/sign-in");
    }
  }

  /* ========================================
     REFRESH STAFF
  ======================================== */

  async function refresh() {
    if (pendingRef.current) return;

    pendingRef.current = true;

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        "/api/staff",
        {
          method: "GET",
          cache: "no-store",
          credentials: "same-origin",
        }
      );

      const result = await response
        .json()
        .catch(() => null);

      handleDenied(response.status);

      if (
        !response.ok ||
        !Array.isArray(result?.staff)
      ) {
        throw new Error(
          result?.message ||
            `Staff API Error (${response.status})`
        );
      }

      setStaff(result.staff);
      setDeleteUncertain(false);
      setDeleteError("");
      setDeleting(null);

      setSuccess(
        "ဝန်ထမ်းစာရင်း Update လုပ်ပြီးပါပြီ။"
      );
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "ဝန်ထမ်းစာရင်း ရယူ၍ မရပါ။"
      );
    } finally {
      pendingRef.current = false;
      setBusy(false);
    }
  }

  /* ========================================
     UPDATE STAFF
  ======================================== */

  async function saveStaff(
    input: StaffInput
  ) {
    if (!editing) {
      throw new Error(
        "ပြင်ဆင်မည့် Staff မတွေ့ပါ။"
      );
    }

    if (pendingRef.current) {
      throw new Error(
        "အခြား Request လုပ်ဆောင်နေပါသည်။"
      );
    }

    pendingRef.current = true;

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/staff/${editing.id}`,
        {
          method: "PUT",

          credentials: "same-origin",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify(input),
        }
      );

      const result = await response
        .json()
        .catch(() => null);

      handleDenied(response.status);

      if (
        !response.ok ||
        !result?.staff ||
        !Number.isSafeInteger(result.staff.id)
      ) {
        throw new Error(
          result?.message ||
            "ဝန်ထမ်းအချက်အလက် ပြင်ဆင်၍ မရပါ။"
        );
      }

      const saved = result.staff as Staff;

      setStaff((prev) =>
        prev
          .map((item) =>
            item.id === saved.id
              ? saved
              : item
          )
          .sort((a, b) =>
            a.fullName.localeCompare(
              b.fullName
            )
          )
      );

      setEditing(null);

      setSuccess(
        `${saved.fullName} ၏ အချက်အလက် ပြင်ဆင်ပြီးပါပြီ။`
      );
    } finally {
      pendingRef.current = false;
      setBusy(false);
    }
  }

  /* ========================================
     VIEW & EDIT ACTIONS
  ======================================== */

  function canDeleteStaff(item: Staff) {
    return Number.isSafeInteger(item.id) && item.id > 0 &&
      !["OWNER", "ADMIN", "UNKNOWN"].includes(roleOf(item));
  }

  function openDelete(item: Staff) {
    if (busy || pendingRef.current || deleteUncertain || !canDeleteStaff(item)) return;
    setDeleteError("");
    setDeleting(item);
  }

  function closeDelete() {
    if (pendingRef.current) return;
    if (deleteUncertain) {
      setError("ဖျက်သိမ်းမှု အခြေအနေ မသေချာပါ။ Staff List ကို Refresh လုပ်ပြီး ပြန်စစ်ဆေးပါ။");
    }
    setDeleting(null);
    setDeleteError("");
  }

  async function handleDeleteStaff() {
    if (!deleting || pendingRef.current || deleteBusy || deleteUncertain || !canDeleteStaff(deleting)) return;
    const target = deleting;
    pendingRef.current = true;
    setBusy(true);
    setDeleteBusy(true);
    setDeleteError("");
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`/api/staff/${target.id}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      const result = await response.json().catch(() => null);

      // A forbidden deletion need not mean the entire staff list is forbidden.
      if (response.status === 401 ||
          (response.status === 403 && result?.code === "STAFF_PERMISSION_DENIED")) {
        handleDenied(response.status);
        return;
      }

      if (!response.ok || result?.ok !== true || result?.id !== target.id) {
        const uncertain = result?.uncertain === true || response.status >= 500 || response.ok || response.status === 404;
        if (uncertain) setDeleteUncertain(true);
        setDeleteError(
          (typeof result?.message === "string" ? result.message : `Staff Delete Failed (${response.status})`) +
          (uncertain ? "\nStaff List ကို Refresh လုပ်ပြီး ပြန်စစ်ဆေးပါ။" : "")
        );
        return;
      }

      setStaff(previous => previous.filter(item => item.id !== target.id));
      setDeleting(null);
      setSuccess(`${target.fullName} ကို ဖျက်သိမ်းပြီးပါပြီ။`);
    } catch {
      setDeleteUncertain(true);
      setDeleteError("ဖျက်သိမ်းမှု အခြေအနေ မသေချာပါ။ Staff List ကို Refresh လုပ်ပြီး ပြန်စစ်ဆေးပါ။");
    } finally {
      pendingRef.current = false;
      setDeleteBusy(false);
      setBusy(false);
    }
  }

  function openEdit(item: Staff) {
    if (busy) return;

    setError("");
    setSuccess("");

    setEditing(item);
  }

  function openView(item: Staff) {
    setViewing(item);

    detailRef.current?.showModal();
  }

  function closeView() {
    detailRef.current?.close();

    setViewing(null);
  }

  function resetFilters() {
    setQuery("");
    setRole("ALL");
    setStatus("ALL");
    setPage(1);
  }

  if (blocked) {
    return <section role="alert" className="rounded-2xl bl-surface-frame p-5 text-sm text-bl-danger">
      <p>ဝန်ထမ်းစာရင်း ကြည့်ရှုခွင့်မရှိပါ။</p>
      <Link href="/dashboard" className={button+" mt-3 bl-field text-bl-ink"}>အနှစ်ချုပ်သို့ ပြန်သွားရန်</Link>
    </section>;
  }

  function rowActions(item: Staff) {
    return <div className="flex flex-wrap items-center gap-1.5">
      <button type="button" title="အသေးစိတ် ကြည့်ရန်" aria-label={item.fullName+" အသေးစိတ် ကြည့်ရန်"} onClick={()=>openView(item)} className={action+" text-bl-muted hover:text-bl-blue"}><Eye size={17}/></button>
      {canPrintCard(item)?<Link href={cardHref(item)} title="ဝန်ထမ်းကတ် ပုံနှိပ်ရန်" aria-label={item.fullName+" ဝန်ထမ်းကတ် ပုံနှိပ်ရန်"} className={action+" text-bl-warning"}><ContactRound size={18}/></Link>:<button type="button" disabled title="အသုံးပြုနိုင်ပြီး ID မှန်ကန်သော ဝန်ထမ်းအတွက်သာ ကတ်ပုံနှိပ်နိုင်ပါသည်။" aria-label="ဝန်ထမ်းကတ် ပုံနှိပ်၍မရပါ" className={action+" text-bl-muted"}><ContactRound size={18}/></button>}
      <button type="button" disabled={busy} title="ပြင်ဆင်ရန်" aria-label={item.fullName+" ပြင်ဆင်ရန်"} onClick={()=>openEdit(item)} className={action+" text-bl-blue"}><Pencil size={17}/></button>
      <button type="button" disabled={busy||deleteUncertain||!canDeleteStaff(item)} title={canDeleteStaff(item)?"ဖျက်သိမ်းရန်":"ကာကွယ်ထားသော ဝန်ထမ်း"} aria-label={item.fullName+" ဖျက်သိမ်းရန်"} onClick={()=>openDelete(item)} className={action+" text-bl-danger hover:bg-bl-danger/10"}><Trash2 size={17}/></button>
    </div>;
  }

  const statusBadge=(item:Staff)=><span className={"inline-flex w-fit items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium "+statusColor(statusOf(item))}><span aria-hidden="true" className="size-1.5 rounded-full bg-current"/>{statusLabel(statusOf(item))}</span>;
  const roleBadge=(item:Staff)=><span className={"inline-flex w-fit rounded-lg px-2 py-1 text-xs font-medium "+getRoleColor(roleOf(item))}>{roleLabel(roleOf(item))}</span>;

  function profile(item:Staff) {
    return <button type="button" onClick={()=>openView(item)} className="flex min-w-0 items-center gap-3 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-bl-blue">
      <StaffAvatar key={item.id+":"+(item.imageUrl??"")} name={item.fullName} imageUrl={item.imageUrl} size={46} className="ring-1 ring-bl-border"/>
      <span className="min-w-0"><span className="block max-w-64 truncate text-sm font-semibold text-bl-ink" title={item.fullName}>{item.fullName}</span><span className="mt-1 block max-w-64 truncate text-xs text-bl-muted" title={item.email}>{item.email||"—"}</span></span>
    </button>;
  }

  const info=(title:string,rows:[string,string|number|null|undefined][])=><section className="space-y-2">
    <h3 className="font-semibold text-sm">{title}</h3>
    <dl className="divide-y divide-bl-border rounded-xl bl-field px-3">
      {rows.map(([label,value])=><div key={label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-3 py-3 text-sm">
        <dt className="break-words text-xs text-bl-muted">{label}</dt>
        <dd className="min-w-0 whitespace-pre-wrap break-words text-right text-xs font-medium">{value==null||value===""?"—":value}</dd>
      </div>)}
    </dl>
  </section>;

  const empty=<div className="flex flex-col items-center gap-3 px-3 py-12 text-center">
    <span className="grid size-14 place-items-center rounded-2xl bl-selected text-bl-blue"><Users size={26}/></span>
    <p className="text-sm text-bl-muted">ဝန်ထမ်းစာရင်း မတွေ့ပါ။</p>
    {staff.length>0?<button type="button" className={button+" bl-field text-bl-blue"} onClick={resetFilters}>ရှာဖွေမှု ပြန်သတ်မှတ်ရန်</button>:<Link href="/dashboard/staff/create" className={button+" bl-action"}><UserPlus size={17}/> ဝန်ထမ်းအသစ် ထည့်ရန်</Link>}
  </div>;

  return <div lang="my" className="mx-auto flex w-full min-w-0 max-w-[1840px] flex-col gap-4 text-bl-ink sm:gap-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0"><h1 className="text-[clamp(1.5rem,2.6vw,2.5rem)] font-bold leading-relaxed tracking-tight">ဝန်ထမ်း စီမံခန့်ခွဲမှု</h1><p className="mt-1 text-sm text-bl-muted">ဝန်ထမ်း {count(staff.length)} ဦး · {count(activeCount)} ဦး အသုံးပြုနိုင်</p></div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy} onClick={refresh} className={button+" bl-field hover:bg-bl-accent"}><RefreshCw size={17} className={busy?"motion-safe:animate-spin":""}/> {busy?"လုပ်ဆောင်နေသည်…":"ပြန်လည်ရယူရန်"}</button>
        <Link href="/dashboard/staff/cards" className={button+" bl-field text-bl-blue hover:bg-bl-accent"}><ContactRound size={19}/> ဝန်ထမ်းကတ်</Link>
        <Link href="/dashboard/staff/create" className={button+" bl-action hover:brightness-95"}><UserPlus size={19}/> ဝန်ထမ်းအသစ်</Link>
      </div>
    </header>
    {error&&<div role="alert" className="flex items-start justify-between gap-2 rounded-xl border border-bl-border bg-bl-danger/10 p-3 text-sm text-bl-danger"><span className="min-w-0 whitespace-pre-wrap break-words">{error}</span><button type="button" onClick={()=>setError("")} aria-label="အမှားစာ ပိတ်ရန်" className="grid size-8 shrink-0 place-items-center rounded-lg hover:bg-bl-danger/10"><X size={17}/></button></div>}
    {success&&<div role="status" className="flex items-center justify-between gap-2 rounded-xl border border-bl-border bg-bl-success/10 p-3 text-sm text-bl-success"><span className="min-w-0 break-words">{success}</span><button type="button" onClick={()=>setSuccess("")} aria-label="အသိပေးစာ ပိတ်ရန်" className="grid size-8 shrink-0 place-items-center rounded-lg hover:bg-bl-success/10"><X size={17}/></button></div>}
    {deleteUncertain&&<div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-bl-border bg-bl-warning/10 p-3 text-sm text-bl-warning"><p>ဖျက်သိမ်းမှု အခြေအနေ မသေချာသေးပါ။ စာရင်းကို ပြန်လည်ရယူပြီး စစ်ဆေးပါ။</p><button type="button" disabled={busy} onClick={refresh} className={button+" bl-field"}><RefreshCw size={16}/> ပြန်စစ်ရန်</button></div>}

    <section aria-label="ဝန်ထမ်း အနှစ်ချုပ်" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {summaries.map((item)=><div key={item.label} className={panel+" relative isolate flex items-center gap-4 overflow-hidden sm:block"}>
        <div aria-hidden="true" className={"pointer-events-none absolute -right-14 -top-16 -z-10 size-40 rounded-full blur-2xl "+item.background}/>
        <span className={"grid size-11 shrink-0 place-items-center rounded-xl bl-selected "+item.color}><item.icon size={21}/></span>
        <div className="min-w-0 flex-1 sm:mt-3"><p className="text-xs font-medium leading-relaxed text-bl-muted sm:text-sm">{item.label}</p><p className={"mt-1 text-[clamp(1.6rem,3vw,2.5rem)] font-bold tabular-nums "+item.color}>{count(item.value)} <span className="text-xs font-normal text-bl-muted">ဦး</span></p></div>
      </div>)}
    </section>

    <section className={panel} aria-label="ဝန်ထမ်းစာရင်း">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><Users size={20} className="text-bl-blue"/><h2 className="font-semibold">ဝန်ထမ်းစာရင်း</h2></div><span className="rounded-lg bl-selected px-3 py-1.5 text-xs tabular-nums">{count(filtered.length)} / {count(staff.length)} ဦး</span></div>
      <div className="mb-4 flex min-w-0 flex-wrap items-center gap-2">
        <label className="relative min-w-[140px] flex-1 basis-52"><Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-bl-muted"/><input type="search" value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}} placeholder="အမည်၊ ID၊ ဖုန်း ရှာရန်" aria-label="ဝန်ထမ်း ရှာဖွေရန်" className={control+" w-full pl-10"}/></label>
        <select value={role} aria-label="ရာထူးအလိုက် စစ်ထုတ်ရန်" onChange={e=>{setRole(e.target.value);setPage(1);}} className={control+" max-w-full flex-1 sm:flex-none"}><option value="ALL">ရာထူးအားလုံး</option>{roles.map(r=><option key={r} value={r}>{roleLabel(r)}</option>)}</select>
        <select value={status} aria-label="အခြေအနေအလိုက် စစ်ထုတ်ရန်" onChange={e=>{setStatus(e.target.value);setPage(1);}} className={control+" max-w-full flex-1 sm:flex-none"}><option value="ALL">အခြေအနေအားလုံး</option><option value="ACTIVE">အသုံးပြုနိုင်</option><option value="INACTIVE">ပိတ်ထား</option><option value="UNKNOWN">မသိရှိရ</option></select>
        <select value={pageSize} aria-label="တစ်မျက်နှာတွင် ဖော်ပြမည့် ဝန်ထမ်းအရေအတွက်" onChange={e=>{setPageSize(Number(e.target.value));setPage(1);}} className={control}>{[15,30,50].map(n=><option key={n} value={n}>{n} ဦး</option>)}</select>
        {(query||role!=="ALL"||status!=="ALL")&&<button type="button" onClick={resetFilters} className={button+" bl-field text-bl-blue"}>ပြန်သတ်မှတ်ရန်</button>}
      </div>

      {/* Wide displays keep a compact table; phones and small tablets use cards. */}
      <div className="hidden min-w-0 overflow-x-auto lg:block">
        <table className="w-full min-w-[850px] text-left text-sm">
          <thead className="border-y border-bl-border bg-bl-accent/35 text-xs text-bl-muted"><tr>{["စဉ်","ဝန်ထမ်း","ဝန်ထမ်း ID","ဖုန်း","ရာထူး","ဌာနခွဲ","အခြေအနေ","လုပ်ဆောင်ရန်"].map(label=><th key={label} scope="col" className="whitespace-nowrap px-2 py-3 font-medium">{label}</th>)}</tr></thead>
          <tbody className="divide-y divide-bl-border">
            {visibleStaff.map((item,i)=><tr key={item.id} className="transition-colors hover:bg-bl-accent/20"><td className="px-2 py-3 text-xs tabular-nums text-bl-muted">{start+i+1}</td><td className="px-2 py-3">{profile(item)}</td><td className="px-2 py-3"><span className="rounded-lg bl-selected px-2 py-1 font-mono text-xs text-bl-blue">{item.staffId??"—"}</span></td><td className="whitespace-nowrap px-2 py-3 text-xs tabular-nums">{item.phone||"—"}</td><td className="px-2 py-3">{roleBadge(item)}</td><td className="max-w-32 break-words px-2 py-3 text-xs text-bl-muted">{item.branch||"—"}</td><td className="px-2 py-3">{statusBadge(item)}</td><td className="px-2 py-3">{rowActions(item)}</td></tr>)}
            {!visibleStaff.length&&<tr><td colSpan={8}>{empty}</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:hidden">
        {visibleStaff.map(item=><article key={item.id} className="min-w-0 rounded-xl bl-panel p-3">
          <div className="flex flex-wrap items-start justify-between gap-2">{profile(item)}{statusBadge(item)}</div>
          <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-y border-bl-border py-3 text-xs"><div className="min-w-0"><p className="text-bl-muted">ဝန်ထမ်း ID</p><p className="mt-1 break-words font-mono text-bl-blue">{item.staffId??"—"}</p></div><div className="min-w-0"><p className="text-bl-muted">ရာထူး</p><div className="mt-1">{roleBadge(item)}</div></div><div className="min-w-0"><p className="text-bl-muted">ဖုန်းနံပါတ်</p><p className="mt-1 break-words">{item.phone||"—"}</p></div><div className="min-w-0"><p className="text-bl-muted">ဌာနခွဲ</p><p className="mt-1 break-words">{item.branch||"—"}</p></div></div>
          <div className="mt-3">{rowActions(item)}</div>
        </article>)}
        {!visibleStaff.length&&<div className="sm:col-span-2">{empty}</div>}
      </div>

      <footer className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-bl-border pt-3 text-xs text-bl-muted">
        <span>{filtered.length?count(start+1):"0"} – {count(Math.min(start+pageSize,filtered.length))} / {count(filtered.length)} ဦး</span>
        <div className="flex items-center gap-2"><button type="button" disabled={currentPage<=1} onClick={()=>setPage(currentPage-1)} aria-label="ယခင်စာမျက်နှာ" className={action}><ChevronLeft size={18}/></button><span className="min-w-16 text-center font-semibold tabular-nums text-bl-ink">{currentPage} / {totalPages}</span><button type="button" disabled={currentPage>=totalPages} onClick={()=>setPage(currentPage+1)} aria-label="နောက်စာမျက်နှာ" className={action}><ChevronRight size={18}/></button></div>
      </footer>
    </section>

    {editing&&<StaffForm key={editing.id} staff={editing} onSave={saveStaff} onClose={()=>{if(!pendingRef.current)setEditing(null);}}/>}
    {deleting&&<DeleteStaffDialog key={deleting.id} staff={deleting} busy={deleteBusy} error={deleteError} uncertain={deleteUncertain} onClose={closeDelete} onConfirm={handleDeleteStaff}/>}

    <dialog ref={detailRef} aria-label="ဝန်ထမ်းအသေးစိတ်" onCancel={event=>{event.preventDefault();closeView();}} className="fixed inset-0 m-auto max-h-[90dvh] w-[94vw] max-w-2xl overflow-y-auto rounded-2xl border border-bl-border bg-bl-surface p-0 text-bl-ink shadow-bl-glass backdrop:bg-black/50 backdrop:backdrop-blur-sm">
      {viewing&&<>
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-bl-border bg-bl-surface px-4 py-3"><h2 className="flex items-center gap-2 font-semibold"><Users size={19} className="text-bl-blue"/> ဝန်ထမ်းအသေးစိတ်</h2><button type="button" onClick={closeView} aria-label="အသေးစိတ် ပိတ်ရန်" className={action}><X size={19}/></button></header>
        <div className="space-y-4 p-4">
          <section className="relative isolate overflow-hidden rounded-2xl bl-selected p-5">
            <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 -z-10 size-48 rounded-full bg-bl-blue/20 blur-3xl"/>
            <div className="flex flex-wrap items-center gap-4">
              <StaffAvatar key={viewing.id+":"+(viewing.imageUrl??"")} name={viewing.fullName} imageUrl={viewing.imageUrl} size={96} className="ring-4 ring-bl-border"/>
              <div className="min-w-0 flex-1"><h3 className="break-words text-xl font-bold">{viewing.fullName}</h3><p className="mt-1 break-words text-sm text-bl-muted">{viewing.email||"—"}</p><div className="mt-3 flex flex-wrap gap-2"><span className="rounded-lg bl-field px-2 py-1 font-mono text-xs text-bl-blue">ID: {viewing.staffId??"—"}</span>{roleBadge(viewing)}{statusBadge(viewing)}</div></div>
            </div>
          </section>
          <div className="grid items-start gap-4 sm:grid-cols-2">
            {info("ကိုယ်ရေးအချက်အလက်",[["အမည်",viewing.fullName],["အီးမေးလ်",viewing.email],["ဖုန်းနံပါတ်",viewing.phone],["မှတ်ပုံတင်",viewing.nrc],["မွေးသက္ကရာဇ်",viewing.dateOfBirth],["နေရပ်လိပ်စာ",viewing.address]])}
            {info("အလုပ်အကိုင် အချက်အလက်",[["ဝန်ထမ်း ID",viewing.staffId],["ဆိုင်ကုဒ်",viewing.shopCode],["ရာထူး",roleLabel(roleOf(viewing))],["ဌာနခွဲ",viewing.branch],["အခြေအနေ",statusLabel(statusOf(viewing))],["စတင်သည့်ရက်",viewing.startDate],["လစာ",viewing.salary==null?"—":money(viewing.salary)]])}
          </div>
          {info("အရေးပေါ် ဆက်သွယ်ရန်နှင့် မှတ်ချက်",[["ဆက်သွယ်ရန်အမည်",viewing.emergencyContact],["အရေးပေါ်ဖုန်း",viewing.emergencyPhone],["မှတ်ချက်",viewing.note]])}
        </div>
        <footer className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-bl-border bg-bl-surface px-4 py-3">
          <button type="button" onClick={closeView} className={button+" bl-field"}>ပိတ်ရန်</button>
          {canPrintCard(viewing)&&<Link href={cardHref(viewing)} onClick={closeView} className={button+" bl-field text-bl-warning"}><ContactRound size={17}/> ဝန်ထမ်းကတ်</Link>}
          <button type="button" disabled={busy||deleteUncertain||!canDeleteStaff(viewing)} onClick={()=>{const selected=viewing;closeView();openDelete(selected);}} className={button+" bl-field text-bl-danger"}><Trash2 size={17}/> ဖျက်သိမ်းရန်</button>
          <button type="button" disabled={busy} onClick={()=>{const selected=viewing;closeView();openEdit(selected);}} className={button+" bl-action"}><Pencil size={17}/> ပြင်ဆင်ရန်</button>
        </footer>
      </>}
    </dialog>
  </div>;
}
