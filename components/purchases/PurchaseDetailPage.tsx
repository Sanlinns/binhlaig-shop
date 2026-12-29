"use client";

import { SetStateAction, useEffect, useRef, useState, type FormEvent } from "react";
import OpeningCostDialog from "./OpeningCostDialog";
import Link from "next/link";
import {
  AlertTriangle, ArrowLeft, CheckCircle2, CreditCard, Loader2,
  Package, RefreshCw, Truck, XCircle,
} from "lucide-react";
import { api, PurchaseError } from "@/lib/purchases/client";
import { money, readMoney } from "@/lib/purchases/calculations";
import type {
  PurchaseStatus, PaymentStatus, PaymentMethod,
  ConfirmPurchaseRequest, PurchasePaymentRequest, CancelPurchaseRequest,
} from "@/lib/purchases/types";
import { Heading, ErrorBox, panel, input, button, primary } from "./ui";

type Props = { purchaseId: number };
type Row = Record<string, unknown>;
type Action = "confirm" | "payments" | "cancel";
type Detail = {
  id: number;
  shopId: number;
  purchaseNo: string;
  purchaseDate: string;
  currency: string;
  status: PurchaseStatus;
  paymentStatus: PaymentStatus;
  version: number;
  grandTotal: number;
  paidAmount: number;
  outstandingAmount: number;
  items: Row[];
  payments: Row[];
  raw: Row;
};
type Pending = Readonly<{
  purchaseId: number;
  shopId: number;
  purchaseNo: string;
  version: number;
} & (
  | { action: "confirm"; payload: Readonly<ConfirmPurchaseRequest> }
  | { action: "payments"; payload: Readonly<PurchasePaymentRequest> }
  | { action: "cancel"; payload: Readonly<CancelPurchaseRequest> }
)>;

const purchaseStatuses: PurchaseStatus[] = ["DRAFT", "CONFIRMED", "CANCELLED", "PARTIALLY_RETURNED", "RETURNED"];
const paymentStatuses: PaymentStatus[] = ["UNPAID", "PARTIAL", "PAID"];
const paymentMethods: PaymentMethod[] = ["CASH", "MOBILE_PAY", "BANK_TRANSFER"];
const statusLabels: Record<PurchaseStatus, string> = {
  DRAFT: "မူကြမ်း", CONFIRMED: "အတည်ပြုပြီး", CANCELLED: "ပယ်ဖျက်ပြီး",
  PARTIALLY_RETURNED: "တစ်စိတ်တစ်ပိုင်း ပြန်အပ်ပြီး", RETURNED: "ပြန်အပ်ပြီး",
};
const paymentStatusLabels: Record<PaymentStatus, string> = { UNPAID: "မပေးချေရသေး", PARTIAL: "တစ်စိတ်တစ်ပိုင်း ပေးချေပြီး", PAID: "အပြည့်ပေးချေပြီး" };
const methodLabels: Record<PaymentMethod, string> = {
  CASH: "ငွေသား", MOBILE_PAY: "မိုဘိုင်းငွေပေးချေမှု", BANK_TRANSFER: "ဘဏ်ငွေလွှဲ",
};
const actionLabels: Record<Action, string> = {
  confirm: "ဝယ်ယူမှု အတည်ပြုရန်", payments: "ပေးသွင်းသူအား ငွေပေးချေရန်", cancel: "ဝယ်ယူစာရင်း ပယ်ဖျက်ရန်",
};
const danger = `${button} !bg-red-500/10 !text-red-600 dark:!text-red-300 hover:!bg-red-500/20`;

function object(value: unknown): Row | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Row : null;
}
function text(value: unknown, fallback = "—"): string {
  return typeof value === "string" && value.trim() ? value : fallback;
}
function numberValue(value: unknown): number | null {
  if (typeof value !== "number" && !(typeof value === "string" && /^\d+(?:\.\d+)?$/.test(value.trim()))) return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n <= Number.MAX_SAFE_INTEGER ? n : null;
}
function integer(value: unknown): number | null {
  const n = numberValue(value);
  return n !== null && Number.isSafeInteger(n) ? n : null;
}
function amount(value: unknown): number | null {
  const n = numberValue(value);
  return n === null ? null : readMoney(String(n));
}
function rows(value: unknown): Row[] | null {
  if (!Array.isArray(value)) return null;
  const result: Row[] = [];
  for (const item of value) {
    const row = object(item);
    if (!row) return null;
    result.push(row);
  }
  return result;
}
function validDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value;
}
function decodeDetail(value: unknown, expectedId: number): Detail {
  const raw = object(value);
  if (!raw) throw new Error("ဝယ်ယူစာရင်း အသေးစိတ်အချက်အလက် မမှန်ပါ။");
  const id = integer(raw.id);
  const shopId = integer(raw.shopId);
  const purchaseNo = text(raw.purchaseNo, "");
  const purchaseDate = text(raw.purchaseDate, "");
  const currency = text(raw.currency, "");
  const status = raw.status as PurchaseStatus;
  const paymentStatus = raw.paymentStatus as PaymentStatus;
  const version = integer(raw.version);
  const grandTotal = amount(raw.grandTotal);
  const paidAmount = amount(raw.paidAmount);
  const outstandingAmount = amount(raw.outstandingAmount);
  const items = rows(raw.items);
  const payments = rows(raw.payments);
  if (id !== expectedId || shopId === null || shopId <= 0 || !purchaseNo || !validDate(purchaseDate) ||
      !/^[A-Z]{3}$/.test(currency) || !purchaseStatuses.includes(status) || !paymentStatuses.includes(paymentStatus) ||
      version === null || grandTotal === null || paidAmount === null || outstandingAmount === null ||
      items === null || payments === null || items.some(item => (integer(item.productId) ?? 0) <= 0)) {
    throw new Error("ဝယ်ယူစာရင်း အချက်အလက် မပြည့်စုံပါ။ စာရင်းနံပါတ်၊ ဆိုင်နံပါတ်၊ ဗားရှင်း၊ ငွေကြေး၊ စုစုပေါင်းငွေ၊ ပစ္စည်းနှင့် ငွေပေးချေမှုစာရင်းတို့ကို စစ်ဆေးပါ။");
  }
  return { id, shopId, purchaseNo, purchaseDate, currency, status, paymentStatus, version, grandTotal, paidAmount, outstandingAmount, items, payments, raw };
}
async function fetchDetail(id: number): Promise<Detail> {
  return decodeDetail(await api<unknown>(`purchases/${id}`), id);
}
function message(error: unknown): string {
  return error instanceof Error ? error.message : "လုပ်ဆောင်၍ မရပါ။";
}
function sameScope(detail: Detail, pending: Pending): boolean {
  return detail.id === pending.purchaseId && detail.shopId === pending.shopId && detail.purchaseNo === pending.purchaseNo;
}
function canPay(detail: Detail) {
  return ["CONFIRMED", "PARTIALLY_RETURNED", "RETURNED"].includes(detail.status) && detail.outstandingAmount > 0;
}
function validateMutationResult(result: Detail, pending: Pending) {
  if (!sameScope(result, pending) || result.version <= pending.version) throw new Error("လုပ်ဆောင်ချက်ရလဒ်ကို အတည်မပြုနိုင်ပါ။");
  if (pending.action === "confirm" && result.status !== "CONFIRMED") throw new Error("အတည်ပြုမှုရလဒ် မမှန်ပါ။");
  if (pending.action === "cancel" && result.status !== "CANCELLED") throw new Error("ပယ်ဖျက်မှုရလဒ် မမှန်ပါ။");
  const payment = pending.action === "payments" ? pending.payload : pending.action === "confirm" ? pending.payload.initialPayment : null;
  if (payment && !result.payments.some(row => row.requestId === pending.payload.requestId &&
      row.paymentMethod === payment.paymentMethod && amount(row.amount) === payment.amount)) {
    throw new Error("ငွေပေးချေမှုရလဒ်ကို မူလ တောင်းဆိုမှုနံပါတ်ဖြင့် အတည်မပြုနိုင်ပါ။");
  }
}
function displayMoney(value: unknown, currency: string): string {
  const n = amount(value);
  return n === null ? "—" : money(n, currency);
}
function displayDecimal(value: unknown, digits = 3): string {
  const n = numberValue(value);
  return n === null ? "—" : new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(n);
}
function Info({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0 space-y-1"><p className="text-xs text-neutral-500">{label}</p><p className="break-words text-sm font-medium">{value}</p></div>;
}
function Metric({ label, value, tone = "" }: { label: string; value: string; tone?: string }) {
  return <section className={`${panel} min-w-0 !p-3`}><p className="text-xs text-neutral-500">{label}</p><p className={`mt-2 break-words text-lg font-semibold tabular-nums ${tone}`}>{value}</p></section>;
}

// Keyed child resets local state if a different purchase route is opened.
export default function PurchaseDetailPage({ purchaseId }: Props) {
  return <PurchaseDetail key={purchaseId} purchaseId={purchaseId} />;
}

function PurchaseDetail({ purchaseId }: Props) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [reviewNeeded,setReviewNeeded] = useState(false);
  const [resolved,setResolved] = useState<number[]>([]);
  const [opening,setOpening] = useState(false);
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [initialPayment, setInitialPayment] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const pendingRef = useRef<Pending | null>(null);
  const savingRef = useRef(false);
  const aliveRef = useRef(true);

  const locked = busy || uncertain || opening;
  const ready = !!detail && !loading && !loadError && !locked;

  useEffect(() => {
    aliveRef.current = true;
    return () => { aliveRef.current = false; };
  }, []);

  useEffect(() => {
    let live = true;
    setLoading(true);
    setLoadError("");
    fetchDetail(purchaseId).then(result => {
      if (live) setDetail(result);
    }).catch(err => {
      if (live) setLoadError(message(err));
    }).finally(() => {
      if (live) setLoading(false);
    });
    return () => { live = false; };
  }, [purchaseId, reload]);

  useEffect(() => {
    if (!locked) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [locked]);

  function refresh() {
    if (savingRef.current || pendingRef.current) return;
    setLoading(true);
    setReload(v => v + 1);
  }
  function openAction(next: Action) {
    if (!ready || !detail || savingRef.current || pendingRef.current) return;
    if (next === "payments" ? !canPay(detail) : detail.status !== "DRAFT") return;
    setAction(next);
    setInitialPayment(false);
    setPaymentMethod("CASH");
    setPaymentAmount("");
    setReference("");
    setNote("");
    setReason("");
    setError("");
    setNotice("");
  }
  function closeAction() {
    if (locked || savingRef.current || pendingRef.current) return;
    setAction(null);
    setError("");
  }
  function buildRequest(): Pending {
    if (!detail || !action || !ready) throw new Error("ဝယ်ယူစာရင်းကို ပြန်ဖတ်ပြီးမှ ဆက်လုပ်ပါ။");
    if (!globalThis.crypto?.randomUUID) throw new Error("လုံခြုံသော ချိတ်ဆက်မှု (HTTPS / localhost) လိုအပ်ပါသည်။");
    const requestId = crypto.randomUUID();
    const scope = { purchaseId, shopId: detail.shopId, purchaseNo: detail.purchaseNo, version: detail.version };
    if (action === "cancel") {
      if (detail.status !== "DRAFT" || !reason.trim() || reason.trim().length > 500) throw new Error("မူကြမ်းဝယ်ယူစာရင်းနှင့် ပယ်ဖျက်ရသည့် အကြောင်းရင်း လိုအပ်ပါသည်။");
      return Object.freeze({ ...scope, action, payload: Object.freeze({ requestId, version: detail.version, reason: reason.trim() }) });
    }
    if (action === "confirm" && detail.status !== "DRAFT") throw new Error("မူကြမ်းဝယ်ယူစာရင်းကိုသာ အတည်ပြုနိုင်ပါသည်။");
    if (action === "confirm" && detail.items.length === 0) throw new Error("ဝယ်ယူထားသော ပစ္စည်းစာရင်း မရှိပါ။");
    if (action === "payments" && !canPay(detail)) throw new Error("ပေးချေရန် လက်ကျန်ငွေ မရှိပါ။");
    if (action === "confirm" && !initialPayment) {
      return Object.freeze({ ...scope, action, payload: Object.freeze({ requestId, version: detail.version, expectedGrandTotal: detail.grandTotal }) });
    }
    const paid = readMoney(paymentAmount);
    const limit = action === "confirm" ? detail.grandTotal : detail.outstandingAmount;
    if (paid === null || paid <= 0 || paid > limit) throw new Error("ပေးချေမည့်ငွေသည် သုညထက်ကြီးပြီး ပေးရန်ငွေထက် မကျော်ရပါ။");
    if (!paymentMethods.includes(paymentMethod) || reference.trim().length > 160 || note.trim().length > 2000) throw new Error("ငွေပေးချေမှု အချက်အလက် မှားနေပါသည်။");
    const payment = Object.freeze({ paymentMethod, amount: paid, paymentReference: reference.trim() || null, note: note.trim() || null });
    if (action === "confirm") {
      return Object.freeze({ ...scope, action, payload: Object.freeze({ requestId, version: detail.version, expectedGrandTotal: detail.grandTotal, initialPayment: payment }) });
    }
    // No browser-local paymentDate: Spring uses the shop's business date.
    return Object.freeze({ ...scope, action, payload: Object.freeze({ requestId, ...payment }) });
  }

  async function execute(pending: Pending, retry: boolean) {
    if (savingRef.current) return;
    savingRef.current = true;
    pendingRef.current = pending;
    setBusy(true);
    setError("");
    setNotice("");
    let submitted = false;
    try {
      // Check identity before submission, including on retry. Do not change the
      // original payload/version after an ambiguous request: Spring deduplicates it.
      const latest = await fetchDetail(pending.purchaseId);
      if (!sameScope(latest, pending)) throw new Error("ဆိုင် သို့မဟုတ် ဝယ်ယူစာရင်း ပြောင်းလဲနေပါသည်။ မူလဆိုင်ကို ပြန်ဝင်ပါ။");
      if (!retry && latest.version !== pending.version) throw new Error("ဝယ်ယူစာရင်း အချက်အလက် ပြောင်းလဲနေပါသည်။ ပြန်ဖတ်၍ စစ်ဆေးပါ။");
      if (!retry && (pending.action === "payments" ? !canPay(latest) : latest.status !== "DRAFT")) throw new Error("ဝယ်ယူစာရင်း အခြေအနေ ပြောင်းလဲနေပါသည်။");
      if (!retry && pending.action === "payments" && pending.payload.amount > latest.outstandingAmount) throw new Error("ပေးရန်ငွေ ပြောင်းလဲနေပါသည်။");
      if (!aliveRef.current) return;
      submitted = true;
      const raw = await api<unknown>(`purchases/${pending.purchaseId}/${pending.action}`, pending.payload);
      const result = decodeDetail(raw, pending.purchaseId);
      validateMutationResult(result, pending);
      if (!aliveRef.current) return;
      // A valid response proves this operation committed. Refresh separately;
      // a read failure must never trigger another mutation.
      pendingRef.current = null;
      setUncertain(false);
      setDetail(result);
      setAction(null);
      setNotice(`${actionLabels[pending.action]} အောင်မြင်ပါသည်။`);
      setLoading(true);
      setReload(v => v + 1);
    } catch (err) {
      if (!aliveRef.current) return;
      const ambiguous = retry || (submitted && (!(err instanceof PurchaseError) || err.uncertain || err.status === 0 || err.status === 408 || err.status === 429 || err.status >= 500));
      setUncertain(ambiguous);
      if (ambiguous) {
        setError(`${message(err)}\nရလဒ်ကို အတည်မပြုနိုင်သေးပါ။ မူလ တောင်းဆိုမှုနံပါတ်နှင့် မူလအချက်အလက်များဖြင့်သာ ပြန်ကြိုးစားပါ။`);
      } else {
        pendingRef.current = null;
        if (pending.action === "confirm" && ((err instanceof PurchaseError && err.code === "INVENTORY_COST_UNKNOWN") ||
            message(err).includes("Initialize reviewed opening inventory cost"))) {
          setAction(null);
          setReviewNeeded(true);
          setOpening(true);
          setError("");
          return;
        } else setError(message(err));
        setLoading(true);
        setReload(v => v + 1);
      }
    } finally {
      savingRef.current = false;
      if (aliveRef.current) setBusy(false);
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || savingRef.current || pendingRef.current) return;
    try { void execute(buildRequest(), false); }
    catch (err) { setError(message(err)); }
  }
  function retryRequest() {
    const pending = pendingRef.current;
    if (!pending || !uncertain || savingRef.current) return;
    void execute(pending, true);
  }

  const c = detail?.currency ?? "";
  const paymentFields = action === "payments" || (action === "confirm" && initialPayment);
  const paymentLimit = detail ? (action === "confirm" ? detail.grandTotal : detail.outstandingAmount) : 0;
  const actionAllowed = !!detail && (action === "payments" ? canPay(detail) : detail.status === "DRAFT");

  return (
    <main className="mx-auto w-full min-w-0 max-w-[1800px] space-y-3 p-3 sm:p-4 lg:p-5">
      <Heading title="ဝယ်ယူစာရင်း အသေးစိတ်" description={detail ? `${detail.purchaseNo} · ${detail.purchaseDate}` : `ဝယ်ယူစာရင်း #${purchaseId}`}>
        {locked ? <span className={`${button} opacity-50`} aria-disabled="true"><ArrowLeft size={17} /> ဝယ်ယူစာရင်း</span> : <Link href="/dashboard/purchases" className={button}><ArrowLeft size={17} /> ဝယ်ယူစာရင်း</Link>}
        <button type="button" className={button} disabled={locked || loading} onClick={refresh}><RefreshCw size={16} className={loading ? "animate-spin" : ""} /> ပြန်ဖတ်ရန်</button>
      </Heading>
      <ErrorBox message={loadError} />
      <ErrorBox message={error} />
      {detail?.status === "DRAFT" && detail.items.length > 0 && <>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-400/25 bg-indigo-500/5 p-3 text-sm">
          <p className="leading-7">{reviewNeeded ? "ဝယ်ယူမှု မအောင်မြင်သေးပါ။ မူလအရင်းစျေး စစ်ဆေးပြီး ပြန်အတည်ပြုပါ။" : "လက်ကျန်ရှိပြီး အရင်းစျေး မသတ်မှတ်ရသေးသော ပစ္စည်းအတွက်သာ"}</p>
          <button type="button" className={button} disabled={!ready || !!action}
            onClick={()=>setOpening(true)}>မူလအရင်းစျေး သတ်မှတ်ရန်</button>
        </div>
        {opening && <OpeningCostDialog purchaseId={purchaseId} shopId={detail.shopId}
          resolved={resolved} reviewNeeded={reviewNeeded}
          onResolved={id=>setResolved(prev=>prev.includes(id)?prev:[...prev,id])}
          version={detail.version} items={detail.items} currency={c}
          onClose={()=>{setOpening(false);refresh();}}
          onSaved={(msg: SetStateAction<string>)=>{setOpening(false);setReviewNeeded(false);setError("");setNotice(msg);refresh();}}/>}
      </>}
      {notice && <div role="status" className="flex items-start gap-2 rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300"><CheckCircle2 size={19} className="shrink-0" />{notice}</div>}
      {uncertain && pendingRef.current && (
        <section role="alert" className="space-y-3 rounded-xl bg-amber-500/10 p-4 text-amber-800 ring-1 ring-amber-500/30 dark:text-amber-200">
          <div className="flex items-center gap-2 font-semibold"><AlertTriangle size={20} /> လုပ်ဆောင်ချက် အခြေအနေ မသေချာပါ</div>
          <p className="text-sm">စာမျက်နှာကို ပြန်တင်ခြင်း သို့မဟုတ် ပိတ်ခြင်း၊ ဆိုင်ပြောင်းခြင်း၊ တောင်းဆိုမှုအသစ် ပြုလုပ်ခြင်း မလုပ်ပါနှင့်။</p>
          <p className="break-all font-mono text-xs">{actionLabels[pendingRef.current.action]} · {pendingRef.current.payload.requestId}</p>
          <button type="button" className={primary} disabled={busy} onClick={retryRequest}>{busy ? <Loader2 size={17} className="animate-spin" /> : <RefreshCw size={17} />} မူလ တောင်းဆိုမှုနံပါတ်ဖြင့် ပြန်ကြိုးစားရန်</button>
        </section>
      )}
      {loading && <div role="status" className="flex items-center gap-2 rounded-xl bg-blue-500/5 p-3 text-sm text-blue-600 dark:text-blue-400"><Loader2 size={18} className="animate-spin" /> ဝယ်ယူစာရင်း ဖတ်နေပါသည်...</div>}
      {!detail && !loading && <div className={panel}><p className="mb-3 text-sm text-neutral-500">ဝယ်ယူစာရင်း #{purchaseId} ကို ဖော်ပြ၍ မရသေးပါ။</p><button type="button" className={primary} onClick={refresh}>ပြန်ကြိုးစားရန်</button>{loadError && <Link href="/sign-in" className={`${button} ml-2`}>အကောင့်ဝင်ရန်</Link>}</div>}
      {detail && <>
        <section className={`${panel} space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2"><Package size={20} className="shrink-0 text-blue-500" /><h2 className="break-all text-base font-semibold">{detail.purchaseNo}</h2></div>
            <div className="flex flex-wrap gap-2 text-xs font-medium"><span className={`rounded-lg px-2.5 py-1.5 ${detail.status === "CONFIRMED" ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300" : detail.status === "DRAFT" ? "bg-amber-500/10 text-amber-700 dark:text-amber-300" : "bg-neutral-500/10"}`}>{statusLabels[detail.status]}</span><span className="rounded-lg bg-neutral-500/10 px-2.5 py-1.5">{paymentStatusLabels[detail.paymentStatus]}</span></div>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Info label="ပေးသွင်းသူ" value={text(detail.raw.supplierNameSnapshot, "မသတ်မှတ်ထားပါ")} />
            <Info label="ဝယ်ယူသည့်ရက်" value={detail.purchaseDate} />
            <Info label="ပြေစာနံပါတ်" value={text(detail.raw.invoiceNo)} />
            <Info label="ငွေကြေးအမျိုးအစား" value={c} />
          </div>
          {text(detail.raw.note, "") && <Info label="မှတ်ချက်" value={text(detail.raw.note)} />}
          {detail.status === "CANCELLED" && <Info label="ပယ်ဖျက်ရသည့် အကြောင်းရင်း" value={text(detail.raw.cancellationReason)} />}
        </section>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          <Metric label="စုစုပေါင်း ဝယ်ယူငွေ" value={money(detail.grandTotal, c)} tone="text-blue-600 dark:text-blue-400" />
          <Metric label="ပေးချေပြီးငွေ" value={money(detail.paidAmount, c)} tone="text-emerald-600 dark:text-emerald-400" />
          <Metric label="ပေးရန် ကျန်ငွေ" value={money(detail.outstandingAmount, c)} tone="text-amber-600 dark:text-amber-400" />
          <Metric label="ဝယ်ယူပစ္စည်းစာရင်း" value={`${detail.items.length} မျိုး`} />
        </div>
        <div className="grid min-w-0 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(310px,340px)] 2xl:grid-cols-[minmax(0,1fr)_400px]">
          <div className="min-w-0 space-y-3">
            <section className={`${panel} min-w-0 !p-0`}>
              <header className="flex items-center gap-2 p-3"><Package size={18} className="text-blue-500" /><h2 className="text-sm font-semibold">ဝယ်ယူပစ္စည်းစာရင်း</h2><span className="ml-auto text-xs text-neutral-500">{detail.items.length} ကြောင်း</span></header>
              <div className="overflow-x-auto overscroll-x-contain">
                <table className="w-full min-w-[660px] text-xs">
                  <thead className="bg-neutral-100 text-neutral-600 dark:bg-white/5 dark:text-neutral-400"><tr>{["ပစ္စည်းအမည်", "ဝယ်ယူပမာဏ", "လက်ကျန်သို့ဝင်မည့်ပမာဏ", "တစ်ယူနစ်အရင်း", "ဝယ်ယူငွေ", "ကုန်ကျစရိတ်ပါ အရင်း"].map((h, i) => <th key={h} className={`whitespace-nowrap px-3 py-3 font-medium ${i === 0 ? "text-left" : "text-right"}`}>{h}</th>)}</tr></thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-white/5">
                    {detail.items.map((item, i) => <tr key={`${text(String(item.id ?? i))}-${i}`} className="hover:bg-neutral-500/5">
                      <td className="min-w-[140px] px-3 py-3"><p className="font-semibold">{text(item.productNameSnapshot, `ပစ္စည်း #${String(item.productId)}`)}</p><p className="mt-1 break-all text-[10px] text-neutral-500">{text(item.skuSnapshot, "")}</p></td>
                      <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">{displayDecimal(item.purchaseQuantity ?? item.quantity)} {text(item.purchaseUnit, "")}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">{displayDecimal(item.stockQuantity)} {text(item.stockUnit, "")}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">{displayDecimal(item.unitCost, 8)}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-medium tabular-nums">{displayMoney(item.lineSubtotal ?? item.lineTotal ?? item.totalPrice, c)}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">{displayMoney(item.landedCost, c)}</td>
                    </tr>)}
                    {!detail.items.length && <tr><td colSpan={6} className="p-5 text-center text-neutral-500">ဝယ်ယူထားသော ပစ္စည်းစာရင်း မရှိပါ။</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
            <section className={`${panel} min-w-0 space-y-3`}>
              <header className="flex items-center gap-2"><CreditCard size={18} className="text-emerald-500" /><h2 className="text-sm font-semibold">ပေးသွင်းသူအား ငွေပေးချေမှုမှတ်တမ်း</h2><span className="ml-auto text-xs text-neutral-500">{detail.payments.length} ကြောင်း</span></header>
              {!detail.payments.length ? <p className="rounded-lg bg-neutral-500/5 p-4 text-center text-xs text-neutral-500">ပေးချေထားသော စာရင်း မရှိသေးပါ။</p> : <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-xs"><thead className="bg-neutral-500/5 text-neutral-500"><tr><th className="p-2 text-left">ရက်စွဲ</th><th className="p-2 text-left">ပေးချေမှုနည်းလမ်း</th><th className="p-2 text-left">ငွေလွှဲအမှတ် / မှတ်ချက်</th><th className="p-2 text-right">ငွေပမာဏ</th></tr></thead><tbody className="divide-y divide-neutral-100 dark:divide-white/5">{detail.payments.map((p, i) => <tr key={`${String(p.id ?? i)}-${i}`}><td className="whitespace-nowrap p-2">{text(p.paymentDate)}</td><td className="p-2">{methodLabels[p.paymentMethod as PaymentMethod] ?? text(p.paymentMethod)}</td><td className="max-w-60 break-words p-2">{text(p.paymentReference)}{text(p.note, "") && <p className="text-neutral-500">{text(p.note)}</p>}</td><td className="whitespace-nowrap p-2 text-right font-medium tabular-nums">{displayMoney(p.amount, c)}</td></tr>)}</tbody></table></div>}
            </section>
          </div>
          <aside className="min-w-0 space-y-3">
            <section className={`${panel} space-y-3`}>
              <div className="flex items-center gap-2"><Truck size={18} className="text-blue-500" /><h2 className="text-sm font-semibold">ဝယ်ယူငွေ အနှစ်ချုပ်</h2></div>
              <dl className="space-y-2 text-xs">{([["ပစ္စည်းတန်ဖိုးစုစုပေါင်း", detail.raw.subtotal], ["သယ်ယူပို့ဆောင်ခ", detail.raw.transportCost], ["လျှော့ဈေး", detail.raw.discountAmount], ["အခြားကုန်ကျစရိတ်", detail.raw.otherCost]] as const).map(([label, value]) => <div key={label} className="flex justify-between gap-2"><dt className="text-neutral-500">{label}</dt><dd className="text-right font-medium tabular-nums">{displayMoney(value, c)}</dd></div>)}</dl>
              <div className="border-t border-neutral-200 pt-3 dark:border-white/10"><p className="text-xs text-neutral-500">စုစုပေါင်း ကုန်ကျငွေ</p><p className="mt-1 break-words text-xl font-bold tabular-nums text-blue-600 dark:text-blue-400">{money(detail.grandTotal, c)}</p></div>
              {amount(detail.raw.returnedAmount) !== null && <Info label="ပြန်အပ်ပစ္စည်းတန်ဖိုး" value={displayMoney(detail.raw.returnedAmount, c)} />}
              {amount(detail.raw.refundedAmount) !== null && <Info label="ပြန်ရပြီးငွေ" value={displayMoney(detail.raw.refundedAmount, c)} />}
              {amount(detail.raw.refundDueAmount) !== null && <Info label="ပြန်ရရန်ကျန်ငွေ" value={displayMoney(detail.raw.refundDueAmount, c)} />}
              <div className="grid gap-2 border-t border-neutral-200 pt-3 dark:border-white/10">
                {detail.status === "DRAFT" && <><button type="button" className={primary} disabled={!ready || !!action || !detail.items.length} onClick={() => openAction("confirm")}><CheckCircle2 size={18} /> ဝယ်ယူမှု အတည်ပြုရန်</button><button type="button" className={danger} disabled={!ready || !!action} onClick={() => openAction("cancel")}><XCircle size={18} /> ဝယ်ယူစာရင်း ပယ်ဖျက်ရန်</button><p className="text-xs leading-relaxed text-neutral-500">အတည်ပြုပြီးမှ လက်ကျန်ပမာဏ တိုးပြီး ပျမ်းမျှအရင်းတန်ဖိုးကို ပြန်လည်တွက်ချက်မည်။</p></>}
                {canPay(detail) && <button type="button" className={primary} disabled={!ready || !!action} onClick={() => openAction("payments")}><CreditCard size={18} /> ပေးသွင်းသူအား ငွေပေးချေရန်</button>}
                {detail.status === "CONFIRMED" && <p className="rounded-lg bg-blue-500/5 p-2 text-xs text-neutral-500">ရောင်းဈေးမသတ်မှတ်ရသေးသော ပစ္စည်းများကို ကုန်ပစ္စည်းစီမံခန့်ခွဲမှု စာမျက်နှာတွင် စစ်ဆေးသတ်မှတ်ပါ။</p>}
              </div>
            </section>
            {action && <section className={`${panel} space-y-3`}>
              <h2 className="font-semibold">{actionLabels[action]}</h2>
              <form onSubmit={submit} className="space-y-3">
                {action === "confirm" && <><p className="text-sm leading-relaxed text-neutral-500">ဝယ်ယူမှုကို အတည်ပြုလျှင် ကုန်ဝင်စာရင်းနှင့် အရင်းတန်ဖိုးကို ဆာဗာတွင် တစ်ပြိုင်နက် သိမ်းဆည်းပါမည်။</p><label className="flex min-h-11 items-center gap-3 rounded-lg bg-neutral-500/5 p-3 text-sm"><input type="checkbox" checked={initialPayment} disabled={locked} onChange={e => { setInitialPayment(e.target.checked); setPaymentAmount(""); }} className="size-5 accent-blue-600" />အတည်ပြုစဉ် ငွေပေးချေမည်</label></>}
                {paymentFields && <>
                  <label className="block space-y-1"><span className="text-xs font-medium">ငွေပေးချေမှုနည်းလမ်း</span><select className={`${input} text-base`} disabled={locked} value={paymentMethod} onChange={e => setPaymentMethod(e.target.value as PaymentMethod)}>{paymentMethods.map(m => <option key={m} value={m}>{methodLabels[m]}</option>)}</select></label>
                  <label className="block space-y-1"><span className="text-xs font-medium">ပေးချေမည့်ငွေ ({c})</span><input className={`${input} text-base`} inputMode="decimal" value={paymentAmount} required disabled={locked} onChange={e => setPaymentAmount(e.target.value)} placeholder="0" maxLength={24} /></label>
                  <button type="button" className={`${button} w-full`} disabled={locked || paymentLimit <= 0} onClick={() => setPaymentAmount(String(paymentLimit))}>အပြည့်ပေးမည် · {money(paymentLimit, c)}</button>
                  <label className="block space-y-1"><span className="text-xs font-medium">ငွေလွှဲအမှတ် (မဖြည့်လည်းရ)</span><input className={`${input} text-base`} value={reference} disabled={locked} onChange={e => setReference(e.target.value)} maxLength={160} /></label>
                  <label className="block space-y-1"><span className="text-xs font-medium">ငွေပေးချေမှုမှတ်ချက် (မဖြည့်လည်းရ)</span><textarea className={`${input} min-h-20 resize-y text-base`} value={note} disabled={locked} onChange={e => setNote(e.target.value)} maxLength={2000} /></label>
                  <p className="text-xs text-neutral-500">ငွေပေးချေသည့်ရက်ကို ဆိုင်၏ လုပ်ငန်းရက်စွဲအတိုင်း ဆာဗာမှ သတ်မှတ်ပါမည်။</p>
                </>}
                {action === "cancel" && <><p className="text-sm text-red-600 dark:text-red-300">မူကြမ်းဝယ်ယူစာရင်းကို ပယ်ဖျက်မည်။ အတည်ပြုပြီးသော ဝယ်ယူစာရင်းကို ဤနည်းဖြင့် ပယ်ဖျက်၍ မရပါ။</p><label className="block space-y-1"><span className="text-xs font-medium">ပယ်ဖျက်ရသည့် အကြောင်းရင်း</span><textarea required className={`${input} min-h-24 resize-y text-base`} maxLength={500} disabled={locked} value={reason} onChange={e => setReason(e.target.value)} /></label></>}
                {!actionAllowed && <p role="alert" className="text-xs text-red-600 dark:text-red-300">ဝယ်ယူစာရင်း အခြေအနေ ပြောင်းလဲသွားပါသည်။ လုပ်ဆောင်ချက်ကို ပိတ်ပြီး ပြန်စစ်ပါ။</p>}
                <div className="grid grid-cols-[1fr_1.5fr] gap-2"><button type="button" className={button} disabled={locked} onClick={closeAction}>ပိတ်မည်</button><button type="submit" className={action === "cancel" ? danger : primary} disabled={!ready || !actionAllowed}>{busy ? <Loader2 size={17} className="animate-spin" /> : <CheckCircle2 size={17} />} {action === "cancel" ? "ပယ်ဖျက်မည်" : "အတည်ပြုမည်"}</button></div>
              </form>
            </section>}
          </aside>
        </div>
      </>}
    </main>
  );
}


