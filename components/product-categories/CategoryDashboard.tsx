"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Layers, Plus, Search, RefreshCw, Pencil, Trash2, RotateCcw, ChevronLeft, ChevronRight, Loader2, AlertTriangle, CheckCircle2, X } from "lucide-react";

type Category = { id: number; code: string; name: string; description?: string | null; active: boolean; version?: number };
type Page = { content: Category[]; totalElements: number; totalPages: number };
type Editor = { kind: "create" | "edit"; category?: Category; code: string; name: string; description: string };
type Action = { category: Category; active: boolean };
const SIZE = 20;
const panel = "min-w-0 rounded-xl bg-linear-to-br from-blue-50/70 via-white to-neutral-100/20 p-4 shadow-sm ring-1 ring-black/5 dark:from-blue-950/40 dark:via-neutral-950 dark:to-neutral-800/20 dark:ring-white/10";
const field = "min-h-11 w-full min-w-0 rounded-lg border border-neutral-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-white/10 dark:bg-neutral-900";
const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-neutral-100 px-3 text-sm font-medium hover:bg-neutral-200 disabled:opacity-40 dark:bg-white/10 dark:hover:bg-white/15 touch-manipulation";
const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40 touch-manipulation";
class CategoryError extends Error {
  constructor(message: string, readonly status: number, readonly uncertain = false) { super(message); }
}
async function api(path = "", method = "GET", body?: unknown, signal?: AbortSignal): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`/api/product-categories${path}`, { method, credentials: "same-origin", cache: "no-store", signal, ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new CategoryError("API နှင့် ချိတ်ဆက်၍ မရပါ။", 0, method !== "GET");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null || data?.ok === false) {
    const message = typeof data?.message === "string" ? data.message : `Category API Error: HTTP ${response.status}`;
    const hint = response.status === 404 && method === "GET" ? " Spring Boot Category Endpoint နှင့် deploy version ကို စစ်ဆေးပါ။" : "";
    throw new CategoryError(message + hint, response.status, method !== "GET" && (response.status >= 500 || response.ok || data?.uncertain === true));
  }
  return data;
}
function readPage(value: unknown): Page {
  if (!value || typeof value !== "object") throw new Error("Category Page Response မမှန်ပါ။");
  const p = value as Partial<Page>;
  if (!Array.isArray(p.content) || !Number.isSafeInteger(p.totalPages) || !Number.isSafeInteger(p.totalElements) || Number(p.totalPages) < 0 || Number(p.totalElements) < 0 || p.content.some(c => !c || !Number.isSafeInteger(c.id) || c.id <= 0 || typeof c.code !== "string" || typeof c.name !== "string" || typeof c.active !== "boolean")) throw new Error("Category Page Response မမှန်ပါ။ Backend DTO ကို စစ်ဆေးပါ။");
  return p as Page;
}
function message(error: unknown) { return error instanceof Error ? error.message : "လုပ်ဆောင်ချက် မအောင်မြင်ပါ။"; }

export default function CategoryDashboard() {
  const [data, setData] = useState<Page | null>(null);
  const [active, setActive] = useState(true);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState("");
  const [uncertain, setUncertain] = useState(false);
  const saving = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const modalOpen = editor !== null || action !== null;

  useEffect(() => {
    const controller = new AbortController();
    let live = true;
    setLoading(true); setError(""); setData(null);
    const params = new URLSearchParams({ page: String(page), size: String(SIZE), active: String(active), ...(query ? { search: query } : {}) });
    api(`?${params}`, "GET", undefined, controller.signal).then(readPage).then(result => {
      if (!live) return;
      if (page > 0 && page >= result.totalPages) { setPage(Math.max(0, result.totalPages - 1)); return; }
      setData(result);
    }).catch(err => { if (live && !controller.signal.aborted) setError(message(err)); }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; controller.abort(); };
  }, [active, query, page, reload]);

  useEffect(() => {
    const el = dialog.current;
    if (!modalOpen || !el) return;
    if (!el.open) el.showModal();
    return () => { if (el.open) el.close(); };
  }, [modalOpen]);
  useEffect(() => {
    if (!busy) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);
  function openEditor(category?: Category) {
    if (saving.current) return;
    setSuccess(""); setDialogError(""); setUncertain(false); setAction(null);
    setEditor({ kind: category ? "edit" : "create", category, code: category?.code ?? "", name: category?.name ?? "", description: category?.description ?? "" });
  }
  function openAction(category: Category) {
    if (saving.current) return;
    setSuccess(""); setDialogError(""); setUncertain(false); setEditor(null); setAction({ category, active: !category.active });
  }
  function close() { if (saving.current) return; setEditor(null); setAction(null); setDialogError(""); setUncertain(false); }
  function refresh() { setReload(n => n + 1); }
  function searchSubmit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setPage(0); setQuery(search.trim()); refresh(); }
  async function mutate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current || uncertain || (!editor && !action)) return;
    if (editor && (!editor.code.trim() || !editor.name.trim())) { setDialogError("Category Code နှင့် အမည် ဖြည့်ပါ။"); return; }
    saving.current = true; setBusy(true); setDialogError("");
    let completed = false;
    try {
      if (editor) {
        const payload = { code: editor.code.trim().toUpperCase(), name: editor.name.trim(), description: editor.description.trim() || null, ...(editor.kind === "create" ? { active: true } : { active: editor.category!.active, ...(editor.category?.version === undefined ? {} : { version: editor.category.version }) }) };
        const result = await api(editor.kind === "create" ? "" : `/${editor.category!.id}`, editor.kind === "create" ? "POST" : "PUT", payload);
        if (editor.kind === "create" && (!result || typeof result !== "object" || !("id" in result) || !Number.isSafeInteger(result.id) || Number(result.id) <= 0)) throw new CategoryError("Category အသစ်၏ response ကို အတည်မပြုနိုင်ပါ။", 502, true);
        setSuccess(editor.kind === "create" ? "Category အသစ် သိမ်းဆည်းပြီးပါပြီ။" : "Category ပြင်ဆင်ပြီးပါပြီ။");
        if (editor.kind === "create") { setActive(true); setSearch(""); setQuery(""); setPage(0); }
      } else if (action) {
        await api(`/${action.category.id}/availability`, "PATCH", { active: action.active });
        setSuccess(action.active ? "Category ပြန်ဖွင့်ပြီးပါပြီ။" : "Category ပိတ်ထားပြီးပါပြီ။");
      }
      completed = true; refresh();
    } catch (err) {
      const unknown = !(err instanceof CategoryError) || err.uncertain;
      setUncertain(unknown);
      setDialogError(message(err) + (unknown ? " ရလဒ် မသေချာပါ။ ထပ်မသိမ်းမီ စာရင်းပြန်စစ်ပါ။" : ""));
    } finally { saving.current = false; setBusy(false); }
    if (completed) close();
  }

  return <main className="mx-auto w-full min-w-0 space-y-3 p-3 text-neutral-950 sm:p-5 dark:text-neutral-50">
    <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3"><div className="grid size-12 shrink-0 place-items-center rounded-xl bg-blue-500/10 text-blue-600"><Layers size={24}/></div><div><p className="text-xs text-neutral-500">Binhlaig Shop / Product Management</p><h1 className="text-xl font-semibold">Product Categories</h1><p className="mt-1 text-xs text-neutral-500">ကုန်ပစ္စည်းအမျိုးအစား စီမံခန့်ခွဲမှု</p></div></div>
        <div className="flex flex-wrap gap-2"><Link href="/dashboard/products" className={button}><ArrowLeft size={17}/> Products</Link><button type="button" className={primary} disabled={loading || !!error} onClick={() => openEditor()}><Plus size={18}/> Create Category</button></div>
      </div>
    </section>
    {success && <div role="status" className="flex items-center gap-2 rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300"><CheckCircle2 size={19}/><span className="flex-1">{success}</span><button type="button" aria-label="Dismiss" onClick={() => setSuccess("")}><X size={16}/></button></div>}
    <section className={panel}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">အမျိုးအစားစာရင်း</h2><p className="text-xs text-neutral-500">{data ? `${data.totalElements} Categories` : "—"}</p></div><div className="flex gap-1 rounded-lg bg-neutral-100 p-1 dark:bg-white/5">{[true,false].map(v => <button key={String(v)} type="button" aria-pressed={active === v} onClick={() => {setActive(v);setPage(0);}} className={`min-h-10 rounded-md px-3 text-sm font-medium ${active === v ? "bg-blue-600 text-white" : "text-neutral-500"}`}>{v ? "Active" : "Inactive"}</button>)}</div></div>
      <form onSubmit={searchSubmit} className="mb-3 flex flex-wrap gap-2"><div className="relative min-w-[180px] flex-1"><Search size={17} className="absolute left-3 top-3.5 text-neutral-400"/><input className={`${field} pl-9`} maxLength={255} value={search} onChange={e=>setSearch(e.target.value)} placeholder="Category Name / Code" aria-label="Category search"/></div><button className={primary} type="submit">Search</button><button type="button" className={button} disabled={loading} onClick={refresh} aria-label="Refresh categories"><RefreshCw size={17}/></button></form>
      {error && <div role="alert" className="flex flex-wrap items-center gap-2 rounded-lg bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300"><AlertTriangle size={18}/><span className="min-w-0 flex-1">{error}</span><button className={button} type="button" onClick={refresh}>Retry</button></div>}
      {loading ? <div role="status" className="flex items-center justify-center gap-2 py-12 text-sm text-neutral-500"><Loader2 className="animate-spin" size={20}/> Loading Categories…</div> : data && <><div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm"><thead className="bg-blue-100/80 text-xs text-blue-900 dark:bg-blue-950/70 dark:text-blue-100"><tr><th className="p-3">Category</th><th className="p-3">Description</th><th className="p-3">Status</th><th className="p-3 text-right">Action</th></tr></thead><tbody>{data.content.map(c=><tr key={c.id} className="border-b border-neutral-100 hover:bg-blue-500/5 dark:border-white/5"><td className="p-3"><p className="font-semibold">{c.name}</p><span className="mt-1 inline-flex rounded-full bg-blue-500/10 px-2 py-0.5 text-xs font-medium text-blue-700 dark:text-blue-300">{c.code}</span></td><td className="max-w-xs break-words p-3 text-neutral-500">{c.description || "—"}</td><td className="p-3"><span className={`rounded-md px-2 py-1 text-xs ${c.active ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-neutral-500/10 text-neutral-500"}`}>{c.active ? "Active" : "Inactive"}</span></td><td className="p-3"><div className="flex justify-end gap-2"><button type="button" title="Edit category" aria-label={`${c.name} ပြင်ရန်`} onClick={()=>openEditor(c)} className="grid size-10 place-items-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-300"><Pencil size={16}/></button><button type="button" title={c.active ? "Deactivate" : "Reactivate"} aria-label={`${c.name} ${c.active ? "ပိတ်ရန်" : "ပြန်ဖွင့်ရန်"}`} onClick={()=>openAction(c)} className={`grid size-10 place-items-center rounded-lg ${c.active ? "bg-red-500/10 text-red-600" : "bg-emerald-500/10 text-emerald-600"}`}>{c.active ? <Trash2 size={16}/> : <RotateCcw size={16}/>}</button></div></td></tr>)}</tbody></table>{data.content.length===0 && <p className="py-12 text-center text-sm text-neutral-500">Category မတွေ့ပါ။</p>}</div><div className="mt-3 flex items-center justify-between gap-2 text-xs"><span>Page {data.totalPages ? page+1 : 0} / {data.totalPages}</span><div className="flex gap-2"><button type="button" className={button} disabled={page===0} aria-label="Previous page" onClick={()=>setPage(n=>Math.max(0,n-1))}><ChevronLeft size={18}/></button><button type="button" className={button} disabled={page+1>=data.totalPages} aria-label="Next page" onClick={()=>setPage(n=>n+1)}><ChevronRight size={18}/></button></div></div></>}
    </section>
    {modalOpen && <dialog ref={dialog} aria-labelledby="category-dialog-title" onCancel={e=>{e.preventDefault();if(!uncertain)close();}} className="fixed inset-0 m-auto max-h-[calc(100dvh-24px)] w-[calc(100%-24px)] max-w-xl overflow-y-auto rounded-2xl border-0 bg-white p-0 text-neutral-950 shadow-2xl backdrop:bg-black/60 dark:bg-neutral-900 dark:text-white" style={{width:"calc(100% - 24px)",maxHeight:"calc(100dvh - 24px)"}}>
      <form onSubmit={mutate}><header className="flex items-center gap-3 border-b border-neutral-200 p-4 dark:border-white/10"><div className="grid size-10 place-items-center rounded-lg bg-blue-500/10 text-blue-600"><Layers size={20}/></div><h2 id="category-dialog-title" className="flex-1 font-semibold">{editor ? editor.kind==="create" ? "Create Category" : "Edit Category" : action?.active ? "Reactivate Category" : "Deactivate Category"}</h2><button type="button" className={button} disabled={busy||uncertain} onClick={close} aria-label="Close"><X size={18}/></button></header>
      <div className="space-y-4 p-4">{editor && <fieldset disabled={busy||uncertain} className="m-0 min-w-0 space-y-3 border-0 p-0"><label className="block space-y-1 text-sm"><span>Category Code *</span><input className={field} required maxLength={64} readOnly={editor.kind==="edit"} value={editor.code} onChange={e=>setEditor(p=>p?{...p,code:e.target.value.toUpperCase()}:p)} placeholder="VEGETABLE"/></label><label className="block space-y-1 text-sm"><span>Category Name *</span><input className={field} required maxLength={120} value={editor.name} onChange={e=>setEditor(p=>p?{...p,name:e.target.value}:p)} placeholder="ဟင်းသီးဟင်းရွက်"/></label><label className="block space-y-1 text-sm"><span>Description (Optional)</span><textarea className={`${field} min-h-20 py-2`} maxLength={1000} value={editor.description} onChange={e=>setEditor(p=>p?{...p,description:e.target.value}:p)}/></label><p className="text-xs text-neutral-500">Product Name၊ Unit နှင့် Image ကို Product Master Page မှာ သတ်မှတ်ပါမည်။</p></fieldset>}{action && <div className="space-y-3"><p className="font-semibold">{action.category.name} ({action.category.code})</p><p className="text-sm text-neutral-500">{action.active ? "ဤအမျိုးအစားကို ပြန်အသုံးပြုနိုင်အောင် ဖွင့်မည်။" : "ဤအမျိုးအစားကို ပိတ်ထားမည်။ Product Master အသစ်များအတွက် အသုံးမပြုနိုင်တော့ပါ။ Backend က အသုံးပြုနေသော Master များရှိပါက ပိတ်ခြင်းကို ငြင်းပယ်နိုင်ပါသည်။"}</p></div>}{dialogError && <p role="alert" className="break-words rounded-lg bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300">{dialogError}</p>}</div>
      <footer className="flex flex-wrap justify-end gap-2 border-t border-neutral-200 p-4 dark:border-white/10">{uncertain ? <button type="button" className={primary} onClick={()=>{refresh();close();}}>စာရင်းပြန်စစ်မည်</button> : <><button type="button" className={button} disabled={busy} onClick={close}>Cancel</button><button type="submit" disabled={busy} className={action && !action.active ? `${primary} !bg-red-600 hover:!bg-red-700` : primary}>{busy && <Loader2 size={17} className="animate-spin"/>}{busy ? "Saving…" : editor ? "Save Category" : action?.active ? "Reactivate" : "Deactivate"}</button></>}</footer></form>
    </dialog>}
  </main>;
}
