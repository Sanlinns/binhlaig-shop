
"use client";
import { useShopCurrency } from "@/components/currency/CurrencyProvider";

import {
  useEffect,
  useState,
  useRef,
} from "react";

import Link from "next/link";

import {
  ShoppingBag,
  CalendarDays,
  Wallet,
  Clock,
  Plus,
  Truck,
  Search,
  RefreshCw,
  Eye,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  LayoutDashboard,
  ClipboardList,
  Package,
  Layers,
  Boxes,
  X,
  CreditCard,
  Filter,
  ArrowUpRight,
  AlertCircle,
} from "lucide-react";

import {
  api,
  pageResult,
  PurchaseError,
} from "@/lib/purchases/client";

import type {
  Purchase,
  PurchaseSummary,
  PurchasePayment,
  PaymentMethod,
  PurchasePaymentRequest,
} from "@/lib/purchases/types";

import {
  money,
  readMoney,
  shopDate,
} from "@/lib/purchases/calculations";

import {
  Heading,
  ErrorBox,
  panel,
  input,
  primary,
  button,
} from "./ui";

/* ========================================
   CONFIGURATION
======================================== */

const PAGE_SIZE = 15;

const PURCHASE_STATUSES = [
  "DRAFT",
  "CONFIRMED",
  "CANCELLED",
  "PARTIALLY_RETURNED",
  "RETURNED",
] as const;

const PAYMENT_STATUSES = [
  "UNPAID",
  "PARTIAL",
  "PAID",
] as const;

type DashboardTab =
  | "overview"
  | "history"
  | "payments";

type DashboardSummary = PurchaseSummary & {
  currency?: string;
  timezone?: string;
  fromDate?: string;
  toDate?: string;
};

type Filters = {
  search: string;
  status: string;
  paymentStatus: string;
  fromDate: string;
  toDate: string;
};

const EMPTY_FILTERS: Filters = {
  search: "",
  status: "",
  paymentStatus: "",
  fromDate: "",
  toDate: "",
};

/* ========================================
   HELPERS
======================================== */

function readAmount(
  value: unknown
): number | null {
  if (
    typeof value === "string" &&
    /^\d+(?:\.\d+)?$/.test(value.trim())
  ) {
    value = Number(value);
  }

  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0
  )
    ? value
    : null;
}

function displayAmount(
  value: unknown,
  currency: string
): string {
  const amount = readAmount(value);

  return amount === null
    ? "—"
    : money(amount, currency);
}

function displayQuantity(
  value: unknown
): string {
  const amount = readAmount(value);

  if (amount === null) return "—";

  return new Intl.NumberFormat(
    "en-US",
    {
      maximumFractionDigits: 3,
    }
  ).format(amount);
}

function errorMessage(
  error: unknown
): string {
  return error instanceof Error
    ? error.message
    : "အချက်အလက် ရယူ၍ မရပါ။";
}

function validDate(value: unknown): value is string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const date = new Date(
    `${value}T00:00:00Z`
  );

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function validPurchase(
  value: unknown
): value is Purchase {
  if (!value || typeof value !== "object") {
    return false;
  }

  const purchase =
    value as Partial<Purchase>;

  return (
    Number.isSafeInteger(purchase.id) &&
    Number(purchase.id) > 0
  );
}

/* ========================================
   STATUS BADGE
======================================== */

function statusStyle(
  status?: string | null
) {
  switch (status) {
    case "CONFIRMED":
    case "PAID":
      return `
        bg-emerald-500/10
        text-emerald-600
        dark:text-emerald-400
      `;

    case "DRAFT":
    case "PARTIAL":
    case "PARTIALLY_RETURNED":
      return `
        bg-amber-500/10
        text-amber-600
        dark:text-amber-400
      `;

    case "CANCELLED":
    case "RETURNED":
    case "UNPAID":
      return `
        bg-red-500/10
        text-red-600
        dark:text-red-400
      `;

    default:
      return `
        bg-neutral-500/10
        text-neutral-500
      `;
  }
}

function StatusBadge({
  status,
}: {
  status?: string | null;
}) {
  return (
    <span
      className={`
        inline-flex whitespace-nowrap
        rounded-md px-2 py-1
        text-[10px] font-semibold
        ${statusStyle(status)}
      `}
    >
      {status || "UNKNOWN"}
    </span>
  );
}

/* ========================================
   LOADING
======================================== */

function Loading({
  label = "Loading...",
}: {
  label?: string;
}) {
  return (
    <div
      role="status"
      className="
        flex min-h-36 flex-col
        items-center justify-center gap-3
      "
    >
      <Loader2
        className="
          size-7 animate-spin
          text-blue-600
        "
      />

      <p className="text-xs text-neutral-500">
        {label}
      </p>
    </div>
  );
}

/* ========================================
   PURCHASE DETAIL & PAYMENT DIALOG
======================================== */

function PurchaseDialog({
  purchaseId,
  timezone,
  onClose,
  onUpdated,
}: {
  purchaseId: number;
  timezone: string;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const shopCurrency = useShopCurrency();
  const [purchase, setPurchase] =
    useState<Purchase | null>(null);

  const [payments, setPayments] =
    useState<PurchasePayment[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [paymentError, setPaymentError] =
    useState("");

  const [busy, setBusy] =
    useState(false);

  const [uncertain, setUncertain] =
    useState(false);

  const [reload, setReload] =
    useState(0);

  const [amount, setAmount] =
    useState("");

  const [method, setMethod] =
    useState<PaymentMethod>("CASH");

  const [paymentDate, setPaymentDate] =
    useState(() => shopDate(timezone));

  const [reference, setReference] =
    useState("");

  const [note, setNote] =
    useState("");

  const [paymentSuccess, setPaymentSuccess] =
    useState("");

  const savingRef = useRef(false);

  const requestRef =
    useRef<PurchasePaymentRequest | null>(
      null
    );

  const dialogRef =
    useRef<HTMLDialogElement>(null);

  /* ======================================
     NATIVE MODAL
  ====================================== */

  useEffect(() => {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  /* ======================================
     LOAD PURCHASE DETAIL
  ====================================== */

  useEffect(() => {
    let live = true;

    setLoading(true);
    setError("");

    Promise.all([
      api<unknown>(
        `purchases/${purchaseId}`
      ),

      api<unknown>(
        `purchases/${purchaseId}/payments`
      ),
    ])
      .then(([detail, history]) => {
        if (!live) return;

        if (
          !validPurchase(detail) ||
          detail.id !== purchaseId ||
          !Array.isArray(history)
        ) {
          throw new Error(
            "Purchase Detail API response မမှန်ပါ။"
          );
        }

        setPurchase(detail);

        setPayments(
          history as PurchasePayment[]
        );
      })

      .catch((err) => {
        if (!live) return;

        setPurchase(null);
        setPayments([]);
        setError(errorMessage(err));
      })

      .finally(() => {
        if (live) setLoading(false);
      });

    return () => {
      live = false;
    };
  }, [purchaseId, reload]);

  /* ======================================
     PREVENT ACCIDENTAL EXIT
  ====================================== */

  useEffect(() => {
    if (!busy && !uncertain) return;

    const warn = (
      event: BeforeUnloadEvent
    ) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener(
      "beforeunload",
      warn
    );

    return () => {
      window.removeEventListener(
        "beforeunload",
        warn
      );
    };
  }, [busy, uncertain]);

  const outstanding =
    readAmount(
      purchase?.outstandingAmount
    );

  const paymentAmount =
    readMoney(amount);

  const currency =
    purchase?.currency || shopCurrency.currencyCode;

  const canPay =
    purchase !== null &&
    [
      "CONFIRMED",
      "PARTIALLY_RETURNED",
    ].includes(purchase.status) &&
    outstanding !== null &&
    outstanding > 0;

  const validPayment =
    canPay &&
    paymentAmount !== null &&
    paymentAmount > 0 &&
    outstanding !== null &&
    paymentAmount <= outstanding &&
    validDate(paymentDate) &&
    paymentDate <= shopDate(timezone);

  /* ======================================
     SUBMIT PAYMENT

     Retry uses the exact original payload.
  ====================================== */

  async function savePayment() {
    if (savingRef.current) return;

    let payload = requestRef.current;

    if (!payload) {
      if (
        !validPayment ||
        paymentAmount === null
      ) {
        setPaymentError(
          "ပေးချေမည့်ငွေ ပမာဏနှင့် ရက်စွဲကို စစ်ဆေးပါ။"
        );

        return;
      }

      payload = {
        requestId: crypto.randomUUID(),

        paymentMethod: method,

        amount: paymentAmount,

        paymentDate,

        paymentReference:
          reference.trim() || null,

        note: note.trim() || null,
      };

      requestRef.current = payload;
    }

    savingRef.current = true;

    setBusy(true);
    setPaymentError("");
    setPaymentSuccess("");

    const wasUncertain = uncertain;

    try {
      const result = await api<unknown>(
        `purchases/${purchaseId}/payments`,
        payload
      );

      if (
        !result ||
        typeof result !== "object" ||
        Array.isArray(result)
      ) {
        throw new PurchaseError(
          "Payment response ကို အတည်မပြုနိုင်ပါ။",
          true,
          502
        );
      }

      requestRef.current = null;

      setUncertain(false);

      setAmount("");
      setReference("");
      setNote("");

      setPaymentSuccess(
        "Payment Request အောင်မြင်ပါသည်။ Payment History ကို စစ်ဆေးပါ။"
      );

      setReload((value) => value + 1);

      onUpdated();

    } catch (err) {
      const unknownResult =
        wasUncertain ||
        !(err instanceof PurchaseError) ||
        err.uncertain;

      setUncertain(unknownResult);

      if (!unknownResult) {
        requestRef.current = null;
      }

      setPaymentError(
        unknownResult
          ? `${errorMessage(err)} မူလ Request ID ဖြင့်သာ Retry လုပ်ပါ။`
          : errorMessage(err)
      );

    } finally {
      savingRef.current = false;

      setBusy(false);
    }
  }

  /* ======================================
     DETAIL DIALOG UI
  ====================================== */

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="purchase-detail-title"
      onCancel={(event) => {
        event.preventDefault();

        if (!busy && !uncertain) {
          onClose();
        }
      }}
      className="
        fixed inset-0 m-auto
        w-[calc(100%-24px)]
        max-w-5xl
        max-h-[92dvh]
        overflow-hidden rounded-2xl
        bg-white text-neutral-950
        shadow-2xl
        backdrop:bg-black/60
        dark:bg-neutral-950
        dark:text-white
      "
    >
      <div className="flex max-h-[92dvh] flex-col">

        {/* HEADER */}

        <header
          className="
            flex shrink-0 items-center
            justify-between gap-3
            border-b border-neutral-200
            p-4 dark:border-white/10
          "
        >
          <div className="min-w-0">
            <h2
              id="purchase-detail-title"
              className="text-lg font-bold"
            >
              Purchase Detail
            </h2>

            <p className="text-xs text-neutral-500">
              {purchase?.purchaseNo ||
                `Purchase #${purchaseId}`}
            </p>
          </div>

          <button
            type="button"
            aria-label="Close detail"
            disabled={busy || uncertain}
            onClick={onClose}
            className={button}
          >
            <X size={18} />
          </button>
        </header>

        {/* SCROLLABLE BODY */}

        <div
          className="
            min-h-0 flex-1
            space-y-4 overflow-y-auto
            overscroll-contain p-3 sm:p-4
          "
        >
          <ErrorBox message={error} />

          {loading && (
            <Loading label="Loading purchase..." />
          )}

          {!loading && error && (
            <button
              type="button"
              className={button}
              onClick={() =>
                setReload((value) => value + 1)
              }
            >
              <RefreshCw size={16} />
              Retry
            </button>
          )}

          {!loading && purchase && (
            <>
              {/* PURCHASE INFORMATION */}

              <section className={panel}>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    status={purchase.status}
                  />

                  <StatusBadge
                    status={purchase.paymentStatus}
                  />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-xs text-neutral-500">
                      Supplier
                    </p>

                    <p className="mt-1 font-medium">
                      {purchase.supplierNameSnapshot ||
                        "—"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-neutral-500">
                      Purchase Date
                    </p>

                    <p className="mt-1">
                      {purchase.purchaseDate || "—"}
                    </p>
                  </div>
                </div>
              </section>

              {/* AMOUNT CARDS */}

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {[
                  {
                    label: "စုစုပေါင်း",
                    value: purchase.grandTotal,
                    color: "text-blue-600 dark:text-blue-400",
                  },
                  {
                    label: "ပေးချေပြီး",
                    value: purchase.paidAmount,
                    color: "text-emerald-600 dark:text-emerald-400",
                  },
                  {
                    label: "ပေးရန်ကျန်",
                    value: purchase.outstandingAmount,
                    color: "text-amber-600 dark:text-amber-400",
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className={panel}
                  >
                    <p className="text-xs text-neutral-500">
                      {item.label}
                    </p>

                    <p
                      className={`
                        mt-2 break-words
                        text-lg font-bold
                        tabular-nums
                        ${item.color}
                      `}
                    >
                      {displayAmount(
                        item.value,
                        currency
                      )}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">

                {/* PURCHASE ITEMS */}

                <section className={`${panel} min-w-0`}>
                  <h3 className="font-semibold">
                    Purchase Items
                  </h3>

                  <div className="mt-3 divide-y divide-neutral-200 dark:divide-white/10">
                    {(Array.isArray(purchase.items)
                      ? purchase.items
                      : []
                    ).map((item, index) => (
                      <div
                        key={item.id ?? index}
                        className="space-y-2 py-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <p className="min-w-0 break-words text-sm font-medium">
                            {item.productNameSnapshot ||
                              `Product #${item.productId}`}
                          </p>

                          <span className="shrink-0 text-xs text-neutral-500">
                            {displayQuantity(
                              item.purchaseQuantity ??
                                item.quantity
                            )}{" "}
                            {item.purchaseUnit}
                          </span>
                        </div>

                        <div className="flex justify-between gap-2 text-xs">
                          <span className="text-neutral-500">
                            Unit Cost
                          </span>

                          <span>
                            {displayAmount(
                              item.unitCost,
                              currency
                            )}
                          </span>
                        </div>

                        <div className="flex justify-between gap-2 text-xs">
                          <span className="text-neutral-500">
                            Line Total
                          </span>

                          <span className="font-semibold text-blue-600 dark:text-blue-400">
                            {displayAmount(
                              item.lineTotal ??
                                item.lineSubtotal ??
                                item.totalPrice,
                              currency
                            )}
                          </span>
                        </div>
                      </div>
                    ))}

                    {!purchase.items?.length && (
                      <p className="py-6 text-center text-xs text-neutral-500">
                        Purchase items မရှိပါ။
                      </p>
                    )}
                  </div>
                </section>

                <div className="min-w-0 space-y-4">

                  {/* PAYMENT FORM */}

                  <section className={panel}>
                    <div className="mb-4 flex items-center gap-2">
                      <Wallet
                        size={19}
                        className="text-blue-600"
                      />

                      <h3 className="font-semibold">
                        Supplier Payment
                      </h3>
                    </div>

                    <ErrorBox
                      message={paymentError}
                    />

                    {paymentSuccess && (
                      <p
                        role="status"
                        className="mb-3 rounded-lg bg-emerald-500/10 p-3 text-xs text-emerald-600 dark:text-emerald-400"
                      >
                        {paymentSuccess}
                      </p>
                    )}

                    {(canPay || uncertain) ? (
                      <form
                        className="space-y-3"
                        onSubmit={(event) => {
                          event.preventDefault();
                          void savePayment();
                        }}
                      >
                        <fieldset
                          disabled={busy || uncertain}
                          className="min-w-0 space-y-3"
                        >
                          <label className="block space-y-1">
                            <span className="text-xs text-neutral-500">
                              ပေးချေမည့်ငွေ
                            </span>

                            <input
                              type="number"
                              inputMode="decimal"
                              min="0.01"
                              step="0.01"
                              value={amount}
                              className={`${input} text-right tabular-nums`}
                              onChange={(event) =>
                                setAmount(event.target.value)
                              }
                              required
                            />
                          </label>

                          <button
                            type="button"
                            className={`${button} w-full`}
                            onClick={() =>
                              setAmount(
                                outstanding === null
                                  ? ""
                                  : String(outstanding)
                              )
                            }
                          >
                            Pay Full Balance
                          </button>

                          <label className="block space-y-1">
                            <span className="text-xs text-neutral-500">
                              Payment Method
                            </span>

                            <select
                              className={input}
                              value={method}
                              onChange={(event) =>
                                setMethod(
                                  event.target.value as PaymentMethod
                                )
                              }
                            >
                              <option value="CASH">
                                Cash
                              </option>

                              <option value="MOBILE_PAY">
                                Mobile Payment
                              </option>

                              <option value="BANK_TRANSFER">
                                Bank Transfer
                              </option>
                            </select>
                          </label>

                          <label className="block space-y-1">
                            <span className="text-xs text-neutral-500">
                              Payment Date
                            </span>

                            <input
                              type="date"
                              required
                              max={shopDate(timezone)}
                              value={paymentDate}
                              className={input}
                              onChange={(event) =>
                                setPaymentDate(
                                  event.target.value
                                )
                              }
                            />
                          </label>

                          <label className="block space-y-1">
                            <span className="text-xs text-neutral-500">
                              Payment Reference
                            </span>

                            <input
                              value={reference}
                              className={input}
                              maxLength={100}
                              placeholder="Reference No."
                              onChange={(event) =>
                                setReference(
                                  event.target.value
                                )
                              }
                            />
                          </label>

                          <label className="block space-y-1">
                            <span className="text-xs text-neutral-500">
                              Note
                            </span>

                            <textarea
                              value={note}
                              maxLength={500}
                              className={`${input} min-h-16 resize-y`}
                              onChange={(event) =>
                                setNote(
                                  event.target.value
                                )
                              }
                            />
                          </label>
                        </fieldset>

                        {uncertain && (
                          <div
                            role="alert"
                            className="space-y-2 rounded-lg bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300"
                          >
                            <p>
                              Payment အခြေအနေ မသေချာပါ။
                              Request အသစ် မပြုလုပ်ပါနှင့်။
                            </p>

                            <p className="break-all">
                              Request ID:{" "}
                              {requestRef.current?.requestId}
                            </p>
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={
                            busy ||
                            (!uncertain &&
                              !validPayment)
                          }
                          className={`${primary} w-full`}
                        >
                          {busy ? (
                            <Loader2
                              size={17}
                              className="animate-spin"
                            />
                          ) : (
                            <CreditCard size={17} />
                          )}

                          {busy
                            ? "Saving..."
                            : uncertain
                              ? "Retry Original Payment"
                              : "ငွေပေးချေမည်"}
                        </button>
                      </form>
                    ) : (
                      <p className="rounded-lg bg-neutral-500/5 p-3 text-xs text-neutral-500">
                        {outstanding === 0
                          ? "ပေးရန်ကျန်ငွေ မရှိပါ။"
                          : "ဤ Purchase အတွက် ငွေပေးချေမှု ပြုလုပ်၍ မရသေးပါ။"}
                      </p>
                    )}
                  </section>

                  {/* PAYMENT HISTORY */}

                  <section className={panel}>
                    <h3 className="font-semibold">
                      Payment History
                    </h3>

                    <div className="mt-3 space-y-2">
                      {payments.map((payment, index) => (
                        <div
                          key={payment.id ?? index}
                          className="rounded-lg bg-neutral-500/5 p-3"
                        >
                          <div className="flex justify-between gap-2">
                            <span className="text-xs font-medium">
                              {payment.paymentMethod}
                            </span>

                            <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                              {displayAmount(
                                payment.amount,
                                currency
                              )}
                            </span>
                          </div>

                          <p className="mt-1 text-xs text-neutral-500">
                            {payment.paymentDate || "—"}
                          </p>

                          {payment.paymentReference && (
                            <p className="mt-1 break-all text-xs text-neutral-500">
                              Ref: {payment.paymentReference}
                            </p>
                          )}
                        </div>
                      ))}

                      {!payments.length && (
                        <p className="py-5 text-center text-xs text-neutral-500">
                          Payment History မရှိသေးပါ။
                        </p>
                      )}
                    </div>
                  </section>

                </div>
              </div>
            </>
          )}
        </div>

        {/* FIXED FOOTER */}

        <footer className="flex shrink-0 justify-end gap-2 border-t border-neutral-200 p-3 dark:border-white/10">
          <button
            type="button"
            disabled={busy || uncertain}
            className={button}
            onClick={onClose}
          >
            Close
          </button>
        </footer>
      </div>
    </dialog>
  );
}

/* ========================================
   MAIN PURCHASE DASHBOARD
======================================== */

type CancelDraftBody = { requestId: string; version: number; reason: string };

function CancelDraftDialog({ row, close }: {
  row: Purchase;
  close: (cancelled: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const lock = useRef(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<CancelDraftBody | null>(null);
  const [problem, setProblem] = useState("");
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  async function submit() {
    if (lock.current || blocked || !reason.trim() || row.status !== "DRAFT") return;
    lock.current = true;
    setBusy(true);
    setProblem("");
    let body = pending;
    let sent = false;
    try {
      const path = "purchases/" + row.id;
      const current = await api<Purchase>(path);
      if (current.id !== row.id || current.purchaseNo !== row.purchaseNo) {
        setBlocked(true);
        setProblem("ဝယ်ယူစာရင်း မကိုက်ညီပါ။ ပိတ်ပြီး ပြန်စစ်ပါ။");
        return;
      }
      if (current.status === "CANCELLED") {
        close(true);
        return;
      }
      const version = current.version;
      if (current.status !== "DRAFT" || typeof version !== "number" ||
          !Number.isSafeInteger(version) || version < 0 ||
          (row.version != null && row.version !== version) ||
          (body && body.version !== version) ||
          current.grandTotal !== row.grandTotal || current.currency !== row.currency ||
          current.purchaseDate !== row.purchaseDate) {
        setBlocked(true);
        setProblem("စာရင်းပြောင်းလဲသွားပါပြီ။ မပယ်ဖျက်ရသေးပါ။ ပိတ်ပြီး ပြန်စစ်ပါ။");
        return;
      }
      body ??= { requestId: crypto.randomUUID(), version, reason: reason.trim() };
      sent = true;
      const result = await api<Purchase>(path + "/cancel", body);
      if (result?.id !== row.id || result.purchaseNo !== row.purchaseNo || result.status !== "CANCELLED") {
        throw new Error("Unconfirmed cancellation");
      }
      close(true);
    } catch (err) {
      if (body && (pending || (sent && (!(err instanceof PurchaseError) ||
          err.uncertain || !err.status || err.status >= 500 || [408,429].includes(err.status))))) {
        setPending(body);
        setProblem("ပယ်ဖျက်ပြီးကြောင်း အတည်မပြုနိုင်သေးပါ။ ပြန်စစ်လျှင် မူလမူကြမ်း ဖြစ်နေသေးမှသာ မူလ Request ID ဖြင့် ထပ်ပို့ပါမည်။");
      } else {
        if (err instanceof PurchaseError && err.status === 409) setBlocked(true);
        setProblem(errorMessage(err));
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="cancel-purchase-title"
      onCancel={event => { event.preventDefault(); if (!lock.current) close(false); }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[min(92vw,440px)] overflow-auto rounded-3xl bg-white p-6 text-sm leading-7 text-neutral-900 shadow-2xl backdrop:bg-black/50 dark:bg-neutral-900 dark:text-neutral-100">
      <h2 id="cancel-purchase-title" className="text-lg font-semibold">ဝယ်ယူမူကြမ်း ပယ်ဖျက်မလား။</h2>
      <div className="my-4 rounded-xl bg-neutral-500/10 p-3">
        <strong>{row.purchaseNo}</strong> · {row.purchaseDate}
        <p>{row.supplierNameSnapshot || "—"}</p>
        <b>{displayAmount(row.grandTotal, row.currency)}</b>
      </div>
      <p>ပယ်ဖျက်ပြီးရင် ဒီမူကြမ်းကို အတည်ပြုလို့ မရတော့ပါ။ CANCELLED အဖြစ် မှတ်တမ်းကျန်ပြီး ကုန်လက်ကျန် မပြောင်းပါ။</p>
      <label className="my-4 block">ပယ်ဖျက်ရသည့် အကြောင်းရင်း
        <textarea className={input + " mt-1 min-h-24 w-full"} rows={3} required maxLength={500}
          placeholder="ဥပမာ - ဝယ်ယူစာရင်း နှစ်ကြိမ်ထည့်မိသည်"
          value={reason} disabled={busy || !!pending || blocked}
          onChange={event => setReason(event.target.value)} />
      </label>
      <ErrorBox message={problem} />
      {pending && <p className="break-all text-xs">Request ID · {pending.requestId}</p>}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button className={button} type="button" disabled={busy} onClick={() => close(false)}>ပိတ်ရန်</button>
        <button type="button" disabled={busy || !reason.trim() || blocked}
          className="min-h-11 rounded-xl bg-red-600 px-4 text-white hover:bg-red-700 disabled:opacity-40"
          onClick={() => void submit()}>
          {busy ? "စစ်ဆေးနေသည်…" : pending ? "ပြန်စစ်၍ ပယ်ဖျက်ရန်" : "ပယ်ဖျက်မည်"}
        </button>
      </div>
    </dialog>
  );
}

export default function PurchaseDashboard() {
  const [cancelRow, setCancelRow] = useState<Purchase | null>(null);
  const [cancelNotice, setCancelNotice] = useState("");
  const shopCurrency = useShopCurrency();
  const [tab, setTab] =
    useState<DashboardTab>("overview");

  const [filters, setFilters] =
    useState<Filters>({
      ...EMPTY_FILTERS,
    });

  const [query, setQuery] =
    useState("");

  const [page, setPage] =
    useState(0);

  const [pages, setPages] =
    useState(0);

  const [totalElements, setTotalElements] =
    useState(0);

  const [reload, setReload] =
    useState(0);

  const [rows, setRows] =
    useState<Purchase[]>([]);

  const [summary, setSummary] =
    useState<DashboardSummary | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [summaryLoading, setSummaryLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [summaryError, setSummaryError] =
    useState("");

  const [selectedId, setSelectedId] =
    useState<number | null>(null);

  const [updatedAt, setUpdatedAt] =
    useState<number | null>(null);

  const [filterError, setFilterError] =
    useState("");

  const historyRef =
    useRef<HTMLElement>(null);

  const currency =
    summary?.currency || shopCurrency.currencyCode;

  const timezone =
    summary?.timezone || shopCurrency.timezone;

  /* ======================================
     LOAD DASHBOARD SUMMARY
  ====================================== */

  useEffect(() => {
    let live = true;

    setSummaryLoading(true);
    setSummaryError("");

    api<DashboardSummary>(
      "purchases/summary"
    )

      .then((data) => {
        if (!live) return;

        if (
          !data ||
          typeof data !== "object" ||
          Array.isArray(data)
        ) {
          throw new Error(
            "Purchase Summary API response မမှန်ပါ။"
          );
        }

        setSummary(data);
        setUpdatedAt(Date.now());
      })

      .catch((err) => {
        if (!live) return;

        setSummary(null);
        setUpdatedAt(null);
        setSummaryError(
          errorMessage(err)
        );
      })

      .finally(() => {
        if (live) {
          setSummaryLoading(false);
        }
      });

    return () => {
      live = false;
    };
  }, [reload]);

  /* ======================================
     LOAD PURCHASE HISTORY
  ====================================== */

  useEffect(() => {
    let live = true;

    if (
      (filters.fromDate &&
        !validDate(filters.fromDate)) ||
      (filters.toDate &&
        !validDate(filters.toDate)) ||
      (
        filters.fromDate &&
        filters.toDate &&
        filters.fromDate > filters.toDate
      )
    ) {
      setFilterError(
        "From Date နှင့် To Date ကို စစ်ဆေးပါ။"
      );

      setRows([]);
      setPages(0);
      setTotalElements(0);
      setLoading(false);

      return;
    }

    setFilterError("");
    setLoading(true);
    setError("");

    const params = new URLSearchParams({
      page: String(page),
      size: String(PAGE_SIZE),
    });

    if (filters.search) {
      params.set(
        "search",
        filters.search
      );
    }

    if (filters.status) {
      params.set(
        "status",
        filters.status
      );
    }

    if (filters.paymentStatus) {
      params.set(
        "paymentStatus",
        filters.paymentStatus
      );
    }

    if (filters.fromDate) {
      params.set(
        "fromDate",
        filters.fromDate
      );
    }

    if (filters.toDate) {
      params.set(
        "toDate",
        filters.toDate
      );
    }

    api<unknown>(
      `purchases?${params.toString()}`
    )

      .then(pageResult<Purchase>)

      .then((data) => {
        if (!live) return;

        if (
          data.content.some(
            (item) => !validPurchase(item)
          )
        ) {
          throw new Error(
            "Purchase List API response မမှန်ပါ။"
          );
        }

        if (
          data.totalPages > 0 &&
          page >= data.totalPages
        ) {
          setPage(data.totalPages - 1);
          return;
        }

        setRows(data.content);
        setPages(data.totalPages);
        setTotalElements(data.totalElements);
      })

      .catch((err) => {
        if (!live) return;

        setRows([]);
        setPages(0);
        setTotalElements(0);

        setError(errorMessage(err));
      })

      .finally(() => {
        if (live) {
          setLoading(false);
        }
      });

    return () => {
      live = false;
    };
  }, [page, filters, reload]);

  /* ======================================
     FILTER CONTROLS
  ====================================== */

  function updateFilter(
    key: keyof Filters,
    value: string
  ) {
    setPage(0);

    setFilters((current) => ({
      ...current,
      [key]: value,
    }));
  }

  function resetFilters() {
    setQuery("");
    setPage(0);

    setFilters({
      ...EMPTY_FILTERS,
    });
  }

  function changeTab(next: DashboardTab) {
    setTab(next);
    setPage(0);
    setQuery("");

    setFilters({
      ...EMPTY_FILTERS,

      ...(next === "payments"
        ? {
            status: "CONFIRMED",
            paymentStatus: "UNPAID",
          }
        : {}),
    });
  }

  function selectDate(date: string) {
    if (!validDate(date)) return;

    setTab("history");
    setPage(0);
    setQuery("");

    setFilters({
      ...EMPTY_FILTERS,

      fromDate: date,
      toDate: date,
    });

    requestAnimationFrame(() => {
      historyRef.current?.scrollIntoView({
        behavior: "auto",
        block: "start",
      });
    });
  }

  /* ======================================
     SUMMARY CARDS
  ====================================== */

  const metrics = [
    {
      label: "ယနေ့ ဝယ်ယူငွေ",

      subtitle: "Today Purchase",

      value: summary?.todayPurchaseTotal,

      Icon: ShoppingBag,

      color:
        "text-blue-600 dark:text-blue-400",

      bg: "bg-blue-500/10",
    },
    {
      label: "ယခုလ ဝယ်ယူငွေ",

      subtitle: "Monthly Purchase",

      value: summary?.monthPurchaseTotal,

      Icon: CalendarDays,

      color:
        "text-cyan-600 dark:text-cyan-400",

      bg: "bg-cyan-500/10",
    },
    {
      label: "ပေးချေပြီးငွေ",

      subtitle: "Period Payments",

      value: summary?.paidAmount,

      Icon: Wallet,

      color:
        "text-emerald-600 dark:text-emerald-400",

      bg: "bg-emerald-500/10",
    },
    {
      label: "ပေးရန်ကျန်ငွေ",

      subtitle: "Outstanding Balance",

      value: summary?.outstandingAmount,

      Icon: Clock,

      color:
        "text-amber-600 dark:text-amber-400",

      bg: "bg-amber-500/10",
    },
  ];

  /* ======================================
     WEEKLY CHART

     Do not aggregate different currencies.
     Duplicate dates indicate that the proxy
     may have stripped currency information.
  ====================================== */

  const rawSeries = Array.isArray(
    summary?.lastSevenDays
  )
    ? summary.lastSevenDays
    : [];

  const series = rawSeries.flatMap(
    (item) => {
      if (
        !item ||
        !validDate(item.date)
      ) {
        return [];
      }

      return [{
        date: item.date,
        total: readAmount(item.total),
      }];
    }
  ).sort(
    (a, b) =>
      a.date.localeCompare(b.date)
  );

  const uniqueDates =
    new Set(series.map(item => item.date));

  const chartValid =
    series.length === 7 &&
    uniqueDates.size === 7 &&
    series.every(item => item.total !== null);

  const chartWarning =
    !summaryLoading &&
    summary &&
    !chartValid
      ? "Weekly Purchase Data မပြည့်စုံပါ။ Currency နှင့် API Response ကို စစ်ဆေးပါ။"
      : "";

  const chartMax = Math.max(
    1,
    ...series.map(
      item => item.total ?? 0
    )
  );

  const selectedDate =
    filters.fromDate &&
    filters.fromDate === filters.toDate
      ? filters.fromDate
      : "";

  const isRefreshing =
    loading || summaryLoading;

  /* ======================================
     DASHBOARD UI
  ====================================== */

  return (
    <main
      className="
        mx-auto w-full min-w-0
        space-y-4 p-3
        text-neutral-950
        sm:p-4 lg:p-5
        dark:text-neutral-50
      "
    >

      {/* ==================================
          HEADER
      ================================== */}

      <Heading
        title="Purchase Management"
        description="Binhlaig Shop · ဝယ်ယူစာရင်း"
      >
        <button
          type="button"
          disabled={isRefreshing}
          aria-label="Refresh dashboard"
          className={button}
          onClick={() =>
            setReload(value => value + 1)
          }
        >
          <RefreshCw
            size={17}
            className={
              isRefreshing
                ? "animate-spin"
                : ""
            }
          />
          Refresh
        </button>

        <Link
          href="/dashboard/purchases/new"
          className={primary}
        >
          <Plus size={18} />
          New Purchase
        </Link>
      </Heading>

      {/* ==================================
          NAVIGATION
      ================================== */}

      <nav
        aria-label="Purchase navigation"
        className="flex flex-wrap gap-2"
      >
        {[
          {
            id: "overview",
            label: "Overview",
            Icon: LayoutDashboard,
          },
          {
            id: "history",
            label: "History",
            Icon: ClipboardList,
          },
          {
            id: "payments",
            label: "Supplier Payments",
            Icon: Wallet,
          },
        ].map((item) => {
          const Icon = item.Icon;

          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={tab === item.id}
              onClick={() =>
                changeTab(
                  item.id as DashboardTab
                )
              }
              className={
                tab === item.id
                  ? primary
                  : button
              }
            >
              <Icon size={16} />
              {item.label}
            </button>
          );
        })}

        <Link
          href="/dashboard/products"
          className={button}
        >
          <Package size={16} />
          Products
        </Link>

        <Link
          href="/dashboard/products/categories"
          className={button}
        >
          <Layers size={16} />
          Categories
        </Link>

        <Link
          href="/dashboard/products/masters"
          className={button}
        >
          <Boxes size={16} />
          Masters
        </Link>
      </nav>

      <ErrorBox message={summaryError} />

      <ErrorBox
        message={summary?.warning || ""}
      />

      {/* ==================================
          SUMMARY CARDS

          Four columns at tablet landscape.
      ================================== */}

      <section
        className="
          grid min-w-0
          grid-cols-2 gap-2
          lg:grid-cols-4 lg:gap-3
        "
      >
        {metrics.map((item) => {
          const Icon = item.Icon;

          return (
            <div
              key={item.label}
              className="
                min-w-0 rounded-xl
                bg-white p-3 shadow-sm
                ring-1 ring-black/5
                dark:bg-neutral-900
                dark:ring-white/10
              "
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-neutral-500">
                    {item.label}
                  </p>

                  <p className="mt-1 text-[10px] text-neutral-400">
                    {item.subtitle}
                  </p>
                </div>

                <div
                  className={`
                    grid size-9 shrink-0
                    place-items-center
                    rounded-lg
                    ${item.bg}
                    ${item.color}
                  `}
                >
                  <Icon size={18} />
                </div>
              </div>

              {summaryLoading ? (
                <div className="mt-3 h-7 w-3/4 animate-pulse rounded bg-neutral-500/10" />
              ) : (
                <p
                  className={`
                    mt-3 break-words
                    text-lg font-bold
                    tabular-nums
                    xl:text-xl
                    ${item.color}
                  `}
                >
                  {displayAmount(
                    item.value,
                    currency
                  )}
                </p>
              )}
            </div>
          );
        })}
      </section>

      {updatedAt !== null && (
        <p className="text-right text-[10px] text-neutral-500">
          Last updated:{" "}
          {new Date(updatedAt).toLocaleTimeString(
            "en-GB",
            {
              timeZone: timezone,
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            }
          )}
        </p>
      )}

      {/* ==================================
          WEEKLY CHART
      ================================== */}

      {tab === "overview" && (
        <section className={panel}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">
                နောက်ဆုံး ၇ ရက် ဝယ်ယူငွေ
              </h2>

              <p className="mt-1 text-xs text-neutral-500">
                Weekly Purchase Overview
              </p>
            </div>

            <CalendarDays
              size={20}
              className="text-blue-600"
            />
          </div>

          <ErrorBox message={chartWarning} />

          {summaryLoading ? (
            <Loading label="Loading chart..." />
          ) : chartValid ? (
            <>
              <div className="mt-5 flex h-48 min-w-0 items-end gap-2 sm:gap-4">
                {series.map((item) => {
                  const height =
                    (item.total ?? 0) /
                    chartMax * 100;

                  const active =
                    selectedDate === item.date;

                  return (
                    <button
                      key={item.date}
                      type="button"
                      title={`${item.date}: ${displayAmount(
                        item.total,
                        currency
                      )}`}
                      aria-label={`View purchases on ${item.date}`}
                      onClick={() =>
                        selectDate(item.date)
                      }
                      className="
                        group flex h-full
                        min-w-0 flex-1
                        flex-col items-center
                        justify-end gap-1
                        rounded-lg
                        focus-visible:outline-2
                        focus-visible:outline-blue-500
                      "
                    >
                      <span className="w-full truncate text-center text-[10px] font-semibold tabular-nums sm:text-xs">
                        {displayAmount(
                          item.total,
                          currency
                        )}
                      </span>

                      <div className="flex w-full flex-1 items-end">
                        <div
                          style={{
                            height: `${height}%`,
                            minHeight: 3,
                          }}
                          className={`
                            w-full rounded-t-md
                            bg-linear-to-t
                            transition-all duration-500
                            motion-reduce:transition-none
                            group-hover:opacity-75
                            ${
                              active
                                ? "from-emerald-600 to-emerald-400"
                                : "from-blue-700 to-blue-400"
                            }
                          `}
                        />
                      </div>

                      <span className="mt-1 text-[10px] text-neutral-500">
                        {item.date.slice(5)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="mt-3 text-center text-xs text-neutral-500">
                ရက်စွဲတစ်ခုကို နှိပ်ပြီး ဝယ်ယူစာရင်း ကြည့်နိုင်ပါသည်။
              </p>
            </>
          ) : (
            <p className="py-8 text-center text-xs text-neutral-500">
              Weekly data မရရှိသေးပါ။
            </p>
          )}
        </section>
      )}

      {/* ==================================
          SUPPLIER PAYMENT CONTROLS
      ================================== */}

      {tab === "payments" && (
        <section className={panel}>
          <div className="flex items-center gap-2">
            <Truck
              size={20}
              className="text-blue-600"
            />

            <h2 className="font-semibold">
              Supplier Payments
            </h2>
          </div>

          <p className="mt-2 text-xs text-neutral-500">
            ဝယ်ယူစာရင်းအလိုက် ပေးချေပြီးငွေနှင့် ပေးရန်ကျန်ငွေများကို စစ်ဆေးနိုင်ပါသည်။
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {PAYMENT_STATUSES.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() =>
                  updateFilter(
                    "paymentStatus",
                    status
                  )
                }
                className={
                  filters.paymentStatus === status
                    ? primary
                    : button
                }
              >
                {status}
              </button>
            ))}

            <button
              type="button"
              className={button}
              onClick={() => {
                setPage(0);

                setFilters(current => ({
                  ...current,
                  status: "",
                  paymentStatus: "",
                }));
              }}
            >
              All Payments
            </button>
          </div>
        </section>
      )}

      {/* ==================================
          PURCHASE HISTORY
      ================================== */}

      <section
        ref={historyRef}
        className={`${panel} min-w-0 scroll-mt-4`}
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold">
              {tab === "payments"
                ? "Purchase Payments"
                : "Purchase History"}
            </h2>

            <p className="mt-1 text-xs text-neutral-500">
              စာရင်းစုစုပေါင်း{" "}
              {totalElements.toLocaleString()} ခု
            </p>
          </div>

          <button
            type="button"
            className={button}
            onClick={resetFilters}
          >
            <Filter size={15} />
            Reset Filters
          </button>
        </div>

        {/* FILTERS */}

        <form
          className="grid min-w-0 grid-cols-2 gap-2 lg:grid-cols-4"
          onSubmit={(event) => {
            event.preventDefault();

            updateFilter(
              "search",
              query.trim()
            );
          }}
        >
          <div className="relative col-span-2 min-w-0">
            <Search
              size={17}
              className="
                absolute left-3 top-1/2
                -translate-y-1/2
                text-neutral-400
              "
            />

            <input
              aria-label="Search purchases"
              className={`${input} pl-10`}
              value={query}
              placeholder="Purchase No. / Supplier"
              onChange={(event) =>
                setQuery(event.target.value)
              }
            />
          </div>

          <select
            aria-label="Purchase status"
            className={`${input} dark:bg-neutral-900`}
            value={filters.status}
            onChange={(event) =>
              updateFilter(
                "status",
                event.target.value
              )
            }
          >
            <option value="">
              All Status
            </option>

            {PURCHASE_STATUSES.map(status => (
              <option
                key={status}
                value={status}
              >
                {status}
              </option>
            ))}
          </select>

          <select
            aria-label="Payment status"
            className={`${input} dark:bg-neutral-900`}
            value={filters.paymentStatus}
            onChange={(event) =>
              updateFilter(
                "paymentStatus",
                event.target.value
              )
            }
          >
            <option value="">
              All Payments
            </option>

            {PAYMENT_STATUSES.map(status => (
              <option
                key={status}
                value={status}
              >
                {status}
              </option>
            ))}
          </select>

          <label className="min-w-0 space-y-1">
            <span className="text-[10px] text-neutral-500">
              From Date
            </span>

            <input
              type="date"
              value={filters.fromDate}
              className={input}
              onChange={(event) =>
                updateFilter(
                  "fromDate",
                  event.target.value
                )
              }
            />
          </label>

          <label className="min-w-0 space-y-1">
            <span className="text-[10px] text-neutral-500">
              To Date
            </span>

            <input
              type="date"
              value={filters.toDate}
              className={input}
              onChange={(event) =>
                updateFilter(
                  "toDate",
                  event.target.value
                )
              }
            />
          </label>

          <div className="col-span-2 flex flex-wrap items-end gap-2">
            <button
              type="submit"
              className={`${primary} flex-1`}
            >
              <Search size={16} />
              Search
            </button>

            <button
              type="button"
              aria-label="Reload purchase history"
              disabled={loading}
              className={button}
              onClick={() =>
                setReload(value => value + 1)
              }
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </form>

        <div className="mt-3 space-y-2">
          <ErrorBox message={filterError} />
          {cancelNotice && <div role="status" className="flex items-center justify-between rounded-xl bg-emerald-500/10 px-4 py-2 text-sm">
            {cancelNotice}
            <button type="button" aria-label="ပိတ်ရန်" className="p-2" onClick={()=>setCancelNotice("")}><X size={16}/></button>
          </div>}

          <ErrorBox message={error} />
        </div>

        {/* =================================
            PURCHASE TABLE
        ================================= */}

        {loading ? (
          <Loading label="Loading purchases..." />
        ) : !rows.length ? (
          !error &&
          !filterError && (
            <div className="flex flex-col items-center gap-3 py-12">
              <ShoppingBag className="size-10 text-neutral-400" />

              <p className="text-sm text-neutral-500">
                ကိုက်ညီသော ဝယ်ယူစာရင်း မရှိပါ။
              </p>

              <Link
                href="/dashboard/purchases/new"
                className={primary}
              >
                <Plus size={17} />
                New Purchase
              </Link>
            </div>
          )
        ) : (
          <div className="mt-4 w-full overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="border-b border-neutral-200 text-neutral-500 dark:border-white/10">
                <tr>
                  <th className="px-2 py-3">
                    Purchase
                  </th>

                  <th className="px-2 py-3">
                    Supplier
                  </th>

                  <th className="px-2 py-3 text-right">
                    Total
                  </th>

                  <th className="px-2 py-3 text-right">
                    Paid
                  </th>

                  <th className="px-2 py-3 text-right">
                    Balance
                  </th>

                  <th className="px-2 py-3">
                    Status
                  </th>

                  <th className="px-2 py-3 text-center">
                    Action
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-neutral-100 dark:divide-white/5">
                {rows.map((purchase) => (
                  <tr
                    key={purchase.id}
                    className="hover:bg-neutral-500/5"
                  >
                    <td className="px-2 py-3">
                      <span className="font-semibold text-blue-600 dark:text-blue-400">
                        {purchase.purchaseNo ||
                          `#${purchase.id}`}
                      </span>

                      <p className="mt-1 whitespace-nowrap text-[10px] text-neutral-500">
                        {purchase.purchaseDate || "—"}
                      </p>
                    </td>

                    <td className="max-w-40 px-2 py-3">
                      <p className="break-words">
                        {purchase.supplierNameSnapshot ||
                          "—"}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-2 py-3 text-right font-semibold tabular-nums">
                      {displayAmount(
                        purchase.grandTotal,
                        purchase.currency
                      )}
                    </td>

                    <td className="whitespace-nowrap px-2 py-3 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                      {displayAmount(
                        purchase.paidAmount,
                        purchase.currency
                      )}
                    </td>

                    <td className="whitespace-nowrap px-2 py-3 text-right tabular-nums text-amber-600 dark:text-amber-400">
                      {displayAmount(
                        purchase.outstandingAmount,
                        purchase.currency
                      )}
                    </td>

                    <td className="space-y-1 px-2 py-3">
                      <div>
                        <StatusBadge
                          status={purchase.status}
                        />
                      </div>

                      <div>
                        <StatusBadge
                          status={purchase.paymentStatus}
                        />
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-2 py-3 text-center">
                      <button
                        type="button"
                        title="View Purchase"
                        aria-label={`View purchase ${purchase.id}`}
                        onClick={() =>
                          setSelectedId(purchase.id)
                        }
                        className="
                          inline-grid size-11
                          place-items-center
                          rounded-lg
                          bg-blue-500/10
                          text-blue-600
                          hover:bg-blue-500/20
                          dark:text-blue-400
                        "
                      >
                        {tab === "payments" ? (
                          <Wallet size={18} />
                        ) : (
                          <Eye size={18} />
                        )}
                      </button>
                      {purchase.status === "DRAFT" && (
                        <button type="button" title="မူကြမ်း ပယ်ဖျက်ရန်"
                          aria-label={purchase.purchaseNo + " မူကြမ်း ပယ်ဖျက်ရန်"}
                          disabled={loading || !!cancelRow}
                          onClick={() => { setCancelNotice(""); setCancelRow(purchase); }}
                          className="ml-2 inline-grid size-11 place-items-center rounded-lg bg-red-500/10 text-red-600 hover:bg-red-500/20 disabled:opacity-40 dark:text-red-400">
                          <Trash2 size={18} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* PAGINATION */}

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={loading || page === 0}
            onClick={() =>
              setPage(value => Math.max(0, value - 1))
            }
            className={button}
          >
            <ChevronLeft size={17} />

            <span className="hidden sm:inline">
              Previous
            </span>
          </button>

          <p className="text-xs tabular-nums text-neutral-500">
            Page {pages ? page + 1 : 0} / {pages}
          </p>

          <button
            type="button"
            disabled={
              loading ||
              page + 1 >= pages
            }
            onClick={() =>
              setPage(value => value + 1)
            }
            className={button}
          >
            <span className="hidden sm:inline">
              Next
            </span>

            <ChevronRight size={17} />
          </button>
        </div>
      </section>

      {cancelRow && <CancelDraftDialog row={cancelRow} close={cancelled => {
        if (cancelled) {
          setCancelNotice(cancelRow.purchaseNo + " ကို ပယ်ဖျက်ပြီးပါပြီ။");
          setRows(prev => prev.map(row => row.id === cancelRow.id ? {...row, status:"CANCELLED"} : row));
        }
        setCancelRow(null);
        setReload(value => value + 1);
      }} />}

      {/* PURCHASE DETAIL DIALOG */}

      {selectedId !== null && (
        <PurchaseDialog
          key={selectedId}
          purchaseId={selectedId}
          timezone={timezone}
          onClose={() =>
            setSelectedId(null)
          }
          onUpdated={() =>
            setReload(value => value + 1)
          }
        />
      )}
    </main>
  );
}

