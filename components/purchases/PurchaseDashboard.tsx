
"use client";
import { useShopCurrency } from "@/components/currency/CurrencyProvider";

import {
  useEffect,
  useState,
  useRef,
} from "react";

import DeleteDraftDialog from "./DeleteDraftDialog";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import PurchaseHorizonChart from "./PurchaseHorizonChart";

import {
  ShoppingBag,
  Wallet,
  Plus,
  Search,
  RefreshCw,
  Eye,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  X,
  CreditCard,
  Filter,
  CalendarDays,
  MoreHorizontal,
} from "lucide-react";

import {
  api,
  pageResult,
  PurchaseError,
} from "@/lib/purchases/client";

import type {
  Purchase,
  Supplier,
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
  ErrorBox,
  panel,
  input,
  primary,
  button,
} from "./ui";

/* ========================================
   CONFIGURATION
======================================== */

const PAGE_SIZE = 10;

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
  supplierId: string;
  status: string;
  paymentStatus: string;
  fromDate: string;
  toDate: string;
};

const EMPTY_FILTERS: Filters = {
  search: "",
  supplierId: "",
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

function statusLabel(status?: string | null): string {
  switch (status) {
    case "DRAFT": return "မူကြမ်း";
    case "CONFIRMED": return "အတည်ပြုပြီး";
    case "CANCELLED": return "ပယ်ဖျက်ပြီး";
    case "PARTIALLY_RETURNED": return "တစ်စိတ်တစ်ပိုင်း ပြန်အပ်ပြီး";
    case "RETURNED": return "ပြန်အပ်ပြီး";
    case "UNPAID": return "မပေးချေရသေး";
    case "PARTIAL": return "တစ်စိတ်တစ်ပိုင်း";
    case "PAID": return "ပေးချေပြီး";
    case "CASH": return "ငွေသား";
    case "MOBILE_PAY": return "မိုဘိုင်းငွေပေးချေမှု";
    case "BANK_TRANSFER": return "ဘဏ်ငွေလွှဲ";
    default: return "မသိရသေး";
  }
}

function currencyLabel(code: string): string {
  return code === "MMK" ? "ကျပ်" : code === "THB" ? "ဘတ်" : code === "JPY" ? "ယန်း" : code;
}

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
      {statusLabel(status)}
    </span>
  );
}

/* ========================================
   LOADING
======================================== */

function Loading({
  label = "ရယူနေပါသည်…",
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
            "ဝယ်ယူမှုအသေးစိတ် အချက်အလက် မမှန်ပါ။"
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
          "ငွေပေးချေမှု ရလဒ်ကို အတည်မပြုနိုင်ပါ။",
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
        "ငွေပေးချေမှု အောင်မြင်ပါသည်။ ငွေပေးချေမှုမှတ်တမ်းကို စစ်ဆေးပါ။"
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
          ? `${errorMessage(err)} မူလတောင်းဆိုမှုနံပါတ်ဖြင့်သာ ပြန်စမ်းပါ။`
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
              ဝယ်ယူမှုအသေးစိတ်
            </h2>

            <p className="text-xs text-neutral-500">
              {purchase?.purchaseNo ||
                `ဝယ်ယူစာရင်း #${purchaseId}`}
            </p>
          </div>

          <button
            type="button"
            aria-label="အသေးစိတ်ပိတ်ရန်"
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
            <Loading label="ဝယ်ယူစာရင်း ရယူနေပါသည်…" />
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
              ပြန်စမ်းရန်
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
                      ပေးသွင်းသူ
                    </p>

                    <p className="mt-1 font-medium">
                      {purchase.supplierNameSnapshot ||
                        "—"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-neutral-500">
                      ဝယ်ယူရက်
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
                    ဝယ်ယူပစ္စည်းများ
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
                              `ပစ္စည်း #${item.productId}`}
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
                            တစ်ယူနစ်ဝယ်ဈေး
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
                            ပစ္စည်းစုစုပေါင်း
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
                        ဝယ်ယူပစ္စည်း မရှိပါ။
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
                        ပေးသွင်းသူအား ငွေပေးချေမှု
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
                            ကျန်ငွေအပြည့်ပေးချေရန်
                          </button>

                          <label className="block space-y-1">
                            <span className="text-xs text-neutral-500">
                              ငွေပေးချေမှုနည်းလမ်း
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
                                ငွေသား
                              </option>

                              <option value="MOBILE_PAY">
                                မိုဘိုင်းငွေပေးချေမှု
                              </option>

                              <option value="BANK_TRANSFER">
                                ဘဏ်ငွေလွှဲ
                              </option>
                            </select>
                          </label>

                          <label className="block space-y-1">
                            <span className="text-xs text-neutral-500">
                              ငွေပေးချေရက်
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
                              ငွေပေးချေမှုရည်ညွှန်းနံပါတ်
                            </span>

                            <input
                              value={reference}
                              className={input}
                              maxLength={100}
                              placeholder="ရည်ညွှန်းနံပါတ်"
                              onChange={(event) =>
                                setReference(
                                  event.target.value
                                )
                              }
                            />
                          </label>

                          <label className="block space-y-1">
                            <span className="text-xs text-neutral-500">
                              မှတ်ချက်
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
                              ငွေပေးချေမှု အခြေအနေ မသေချာပါ။
                              တောင်းဆိုမှုအသစ် မပြုလုပ်ပါနှင့်။
                            </p>

                            <p className="break-all">
                              တောင်းဆိုမှုနံပါတ်:{" "}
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
                            ? "သိမ်းဆည်းနေပါသည်…"
                            : uncertain
                              ? "မူလငွေပေးချေမှု ပြန်စမ်းရန်"
                              : "ငွေပေးချေမည်"}
                        </button>
                      </form>
                    ) : (
                      <p className="rounded-lg bg-neutral-500/5 p-3 text-xs text-neutral-500">
                        {outstanding === 0
                          ? "ပေးရန်ကျန်ငွေ မရှိပါ။"
                          : "ဤဝယ်ယူမှုအတွက် ငွေပေးချေ၍ မရသေးပါ။"}
                      </p>
                    )}
                  </section>

                  {/* PAYMENT HISTORY */}

                  <section className={panel}>
                    <h3 className="font-semibold">
                      ငွေပေးချေမှုမှတ်တမ်း
                    </h3>

                    <div className="mt-3 space-y-2">
                      {payments.map((payment, index) => (
                        <div
                          key={payment.id ?? index}
                          className="rounded-lg bg-neutral-500/5 p-3"
                        >
                          <div className="flex justify-between gap-2">
                            <span className="text-xs font-medium">
                              {statusLabel(payment.paymentMethod)}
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
                              ရည်ညွှန်းနံပါတ်: {payment.paymentReference}
                            </p>
                          )}
                        </div>
                      ))}

                      {!payments.length && (
                        <p className="py-5 text-center text-xs text-neutral-500">
                          ငွေပေးချေမှုမှတ်တမ်း မရှိသေးပါ။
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
            ပိတ်ရန်
          </button>
        </footer>
      </div>
    </dialog>
  );
}

/* ========================================
   MAIN PURCHASE DASHBOARD
======================================== */

export default function PurchaseDashboard() {
  const [deleteRow, setDeleteRow] = useState<Purchase | null>(null);
  const [deleteNotice, setDeleteNotice] = useState("");
  const shopCurrency = useShopCurrency();
  const [tab, setTab] =
    useState<DashboardTab>("history");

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

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [supplierError, setSupplierError] = useState("");
  const supplierRef = useRef<HTMLSelectElement>(null);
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
            "ဝယ်ယူမှုအနှစ်ချုပ် အချက်အလက် မမှန်ပါ။"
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

  useEffect(() => {
    let live = true;
    async function loadSuppliers() {
      try {
        const found: Supplier[] = [];
        for (let p = 0; p < 10; p++) {
          const response = await api<unknown>(`suppliers?page=${p}&size=100`);
          if (!live) return;
          const body = response && typeof response === "object" && "content" in response ? response.content : response;
          if (!Array.isArray(body)) throw new Error("ပစ္စည်းပေးသွင်းသူစာရင်း မမှန်ပါ။");
          found.push(...body.filter((x): x is Supplier => !!x && Number.isSafeInteger(x.id) && x.id > 0 && typeof x.name === "string"));
          const totalPages = response && typeof response === "object" && "totalPages" in response ? response.totalPages : null;
          if (typeof totalPages !== "number" || p + 1 >= totalPages) break;
          if (p === 9 && live) setSupplierError("ပထမ ပေးသွင်းသူ 1,000 ဦးကိုသာ ပြထားပါသည်။ အခြားသူများကို ရှာဖွေပါ။");
        }
        if (live) setSuppliers([...new Map(found.map(x => [x.id,x])).values()]);
      } catch { if (live) setSupplierError("ပေးသွင်းသူစာရင်း မရရှိပါ။ အမည်ဖြင့် ရှာဖွေပါ။"); }
    }
    setSupplierError("");
    void loadSuppliers();
    return () => { live = false; };
  }, [reload]);

  useEffect(() => {
    function navigate(event: Event) {
      const action = (event as CustomEvent<string>).detail;
      if (action === "refresh") setReload(v => v + 1);
      if (action === "history" || action === "payments") {
        setTab(action);
        setPage(0);
        setQuery("");
        setFilters({ ...EMPTY_FILTERS, ...(action === "payments" ? { status: "CONFIRMED", paymentStatus: "UNPAID" } : {}) });
      }
      if (action === "suppliers") {
        supplierRef.current?.scrollIntoView({block: "nearest"});
        supplierRef.current?.focus();
      }
    }
    window.addEventListener("binhlaig:purchase-navigation", navigate);
    return () => window.removeEventListener("binhlaig:purchase-navigation", navigate);
  }, []);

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
        "စတင်ရက်နှင့် ပြီးဆုံးရက်ကို စစ်ဆေးပါ။"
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

    if (filters.supplierId) params.set("supplierId", filters.supplierId);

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
            "ဝယ်ယူစာရင်း အချက်အလက် မမှန်ပါ။"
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

  useEffect(() => { window.dispatchEvent(new CustomEvent("binhlaig:purchase-tab", {detail: tab})); }, [tab]);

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

  const metrics = [
    { label: "ယခုလ ဝယ်ယူငွေ", subtitle: "ယခုလ ဝယ်ယူငွေ", value: summary?.monthPurchaseTotal },
    { label: "ယနေ့ ဝယ်ယူငွေ", subtitle: "ယနေ့ ဝယ်ယူငွေ", value: summary?.todayPurchaseTotal },
    { label: "ပေးချေပြီးငွေ", subtitle: "ပေးချေပြီးငွေ", value: summary?.paidAmount },
    { label: "ပေးရန်ကျန်ငွေ", subtitle: "ပေးရန်ကျန်ငွေ", value: summary?.outstandingAmount },
  ];

  // Preserve the original summary validation. Missing or duplicate days are
  // not converted to zero, and no payment series is fabricated.
  const rawSeries = Array.isArray(summary?.lastSevenDays) ? summary.lastSevenDays : [];
  const series = rawSeries.flatMap((item) => {
    if (!item || !validDate(item.date)) return [];
    const total = readAmount(item.total);
    return total === null ? [] : [{ date: item.date, total }];
  }).sort((a, b) => a.date.localeCompare(b.date));
  const chartValid = series.length === 7 && rawSeries.length === 7 &&
    new Set(series.map(item => item.date)).size === 7;
  const chartWarning = !summaryLoading && summary && !chartValid
    ? "အပတ်စဉ်ဝယ်ယူမှု အချက်အလက် မပြည့်စုံပါ။ ငွေကြေးနှင့် ဆာဗာအချက်အလက်ကို စစ်ဆေးပါ။"
    : "";
  const selectedDate = filters.fromDate && filters.fromDate === filters.toDate
    ? filters.fromDate : "";
  
  // Header month controls the history range; the financial metrics remain the shop's current summary.
  const currentMonth = updatedAt === null ? "" : shopDate(timezone).slice(0, 7);
  const selectedMonth = filters.fromDate ? filters.fromDate.slice(0, 7) : currentMonth;
  function chooseMonth(value: string) {
    if (!/^\d{4}-\d{2}$/.test(value)) return;
    const [year, month] = value.split("-").map(Number);
    if (year < 1000 || month < 1 || month > 12) return;
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    setPage(0);
    setFilters(prev => ({ ...prev, fromDate: value + "-01", toDate: value + "-" + String(lastDay).padStart(2, "0") }));
  }
  function ledgerNumber(value: unknown, code: string) {
    const amount = readAmount(value);
    return amount === null ? "—" : new Intl.NumberFormat("en-US", {minimumFractionDigits: code === "THB" ? 2 : 0, maximumFractionDigits: code === "THB" || !Number.isInteger(amount) ? 2 : 0}).format(amount);
  }
  // Deliberately scoped to visible records, not a fabricated shop-wide list.
  const outstandingRows = rows.filter(row =>
    ["CONFIRMED", "PARTIALLY_RETURNED"].includes(row.status) &&
    (readAmount(row.outstandingAmount) ?? 0) > 0
  );
  const reducedMotion = useReducedMotion();
  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <div lang="my" className="[--ph-ink:#101e37] [--ph-muted:#455775] [--ph-border:#a7bad8] [--ph-field:#e6efff] [--ph-hover:#cbdcf65c] [--ph-active:#c6dafb] [--ph-primary:#0649e8] [--ph-link:#0649dc] [--ph-card:#eff5ff] [--ph-amber:#a45b12] [--ph-green:#08774d] [--ph-line-start:#8e7bdb] dark:[--ph-ink:#f0f4fc] dark:[--ph-muted:#d2def0] dark:[--ph-border:#40536f] dark:[--ph-field:#142237] dark:[--ph-hover:#20375775] dark:[--ph-active:#203c61] dark:[--ph-link:#73b5ff] dark:[--ph-card:#142237] dark:[--ph-chart-grid:#263a54] dark:[--ph-amber:#f7bf61] dark:[--ph-green:#a1eab9] dark:[--ph-line-start:#baa0ff] relative mx-auto flex w-full min-w-0 max-w-[1840px] flex-col gap-0 text-[color:var(--ph-ink,#101e37)] tabular-nums [&_button]:touch-manipulation [&_a]:touch-manipulation [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-[color:var(--ph-link,#0649dc)] [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-[color:var(--ph-link,#0649dc)] [&_input:focus-visible]:outline-2 [&_input:focus-visible]:outline-[color:var(--ph-link,#0649dc)] [&_select:focus-visible]:outline-2 [&_select:focus-visible]:outline-[color:var(--ph-link,#0649dc)] [&_summary:focus-visible]:outline-2 [&_summary:focus-visible]:outline-[color:var(--ph-link,#0649dc)] [&_button:disabled]:cursor-not-allowed [&_button:disabled]:opacity-45 motion-reduce:[&_*]:transition-none">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 sm:pb-3">
        <h1 className="font-[Georgia,serif] text-[clamp(2rem,3.2vw,2.9rem)] leading-normal font-semibold tracking-tight">ဝယ်ယူစာရင်း</h1>
        <div className="flex flex-wrap items-center gap-3 sm:gap-5">
          <label className="flex min-h-11 items-center gap-2 font-[Georgia,serif] text-base" title="လအလိုက် ဝယ်ယူစာရင်း စစ်ထုတ်ရန်">
            <CalendarDays size={20} />
            <input aria-label="ဝယ်ယူစာရင်း လရွေးရန်" type="month" value={selectedMonth} onChange={e => chooseMonth(e.target.value)} className="min-w-0 cursor-pointer bg-transparent px-1 py-1 dark:[color-scheme:dark]" />
          </label>
          <span className="hidden h-7 w-px bg-[#a7bad8] sm:block dark:bg-[#40536f]"/>
          <Link href="/dashboard/purchases/new" className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#0750ed] px-4 font-medium text-white shadow-sm hover:bg-[#003ac5] dark:bg-linear-to-b dark:from-[#2378ff] dark:to-[#0750e8] dark:shadow-[0_4px_16px_#0750ed35] dark:hover:from-[#3987ff] active:scale-[.98]"><Plus size={19}/> ဝယ်ယူစာရင်းအသစ်</Link>
        </div>
      </div>

      <ErrorBox message={summaryError} />
      <ErrorBox message={summary?.warning || ""} />
      <section className="grid grid-cols-2 gap-y-4 border-y border-[color:var(--ph-border,#a7bad8)] py-5 sm:grid-cols-[1.15fr_repeat(3,minmax(0,1fr))] sm:gap-y-0" aria-label="ဝယ်ယူမှု ငွေစာရင်းအနှစ်ချုပ်">
        {metrics.map((item,index) => (
          <div key={item.subtitle} className="min-w-0 px-3 even:border-l border-[color:var(--ph-border,#a7bad8)] sm:px-[clamp(15px,2.8vw,44px)] sm:[&:not(:first-child)]:border-l">
            <p title={item.label} className="mb-2 text-[11px] font-semibold tracking-normal leading-relaxed sm:text-xs">{item.subtitle}</p>
            {summaryLoading ? <div className="h-10 w-[85%] rounded bg-blue-300/30 motion-safe:animate-pulse"/> :
              <p className={`font-[Georgia,serif] font-medium tracking-tight leading-none ${index === 0 ? "text-[clamp(1.65rem,3.15vw,3.1rem)]" : "text-[clamp(1.4rem,2.45vw,2.45rem)]"} ${index === 3 ? "text-[#a45b12] dark:text-[#f5a746]" : ""}`}>
                {ledgerNumber(item.value,currency)} <span className="inline-block text-[.51em] tracking-normal">{currencyLabel(currency)}</span>
              </p>}
          </div>
        ))}
      </section>

      <div className="flex flex-wrap items-center justify-between border-b border-[color:var(--ph-border,#a7bad8)] sm:gap-3">
        <nav className="flex items-stretch [&>button]:relative [&>button]:min-h-11 [&>button]:px-4 [&>button]:py-[9px] [&>button]:font-[Georgia,serif] [&>button]:text-base [&>button]:font-semibold" aria-label="ဝယ်ယူမှု အပိုင်းများ">
          {([
            { id: "overview", label: "အနှစ်ချုပ်" },
            { id: "history", label: "ဝယ်ယူမှတ်တမ်း" },
            { id: "payments", label: "ငွေပေးချေမှု" },
          ] as const).map(item => (
            <button key={item.id} type="button" aria-pressed={tab === item.id}
              onClick={() => changeTab(item.id)} className={tab === item.id ? "text-[color:var(--ph-link,#0649dc)]" : "text-[color:var(--ph-muted,#455775)] hover:text-[color:var(--ph-link,#0649dc)]"}>
              {item.label}
              {tab === item.id && <motion.span className="absolute -bottom-px inset-x-2 h-[3px] rounded-t-[3px] bg-[color:var(--ph-link,#0649dc)]"
                layoutId="purchase-ledger-active-tab"
                transition={reducedMotion ? { duration: 0 } : { type: "spring", stiffness: 450, damping: 35 }} />}
            </button>
          ))}
        </nav>
        <details className="relative z-20">
          <summary className="flex min-h-10 cursor-pointer list-none items-center gap-1 px-2 text-xs [&::-webkit-details-marker]:hidden"><MoreHorizontal size={20}/><span className="sr-only">ဝယ်ယူမှုဆိုင်ရာ စာရင်းများ</span></summary>
          <div className="absolute right-0 z-20 grid w-40 gap-2 rounded-lg border border-[#a7bad8] bg-[#eff5ff] p-3 text-sm shadow-lg dark:border-[#40536f] dark:bg-[#142237]">
            <Link href="/dashboard/products">ပစ္စည်းများ</Link><Link href="/dashboard/products/categories">အမျိုးအစားများ</Link><Link href="/dashboard/products/masters">အခြေခံစာရင်းများ</Link>
          </div>
        </details>
      </div>

      <div className="mt-7 grid grid-cols-1 items-start gap-[24px] min-[1100px]:grid-cols-[minmax(0,1.72fr)_minmax(0,1fr)]">
        <section ref={historyRef} className="flex min-w-0 scroll-mt-[18px] flex-col gap-3">
          {tab === "payments" && <div className="flex flex-wrap gap-1.5">
            {PAYMENT_STATUSES.map(status => (
              <button key={status} type="button" aria-pressed={filters.paymentStatus === status}
                className={filters.paymentStatus === status ? "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap transition active:scale-[.97] disabled:cursor-not-allowed disabled:opacity-45 border-[color:var(--ph-link,#0649dc)] bg-[color:var(--ph-active,#c6dafb)] text-[color:var(--ph-link,#0649dc)]" : "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap transition active:scale-[.97] disabled:cursor-not-allowed disabled:opacity-45 border-[color:var(--ph-border,#a7bad8)] bg-[color:var(--ph-field,#e6efff)] text-[color:var(--ph-ink,#101e37)] hover:bg-[color:var(--ph-active,#c6dafb)]"}
                onClick={() => updateFilter("paymentStatus", status)}>{statusLabel(status)}</button>
            ))}
            <button type="button" className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap transition active:scale-[.97] disabled:cursor-not-allowed disabled:opacity-45 border-[color:var(--ph-border,#a7bad8)] bg-[color:var(--ph-field,#e6efff)] text-[color:var(--ph-ink,#101e37)] hover:bg-[color:var(--ph-active,#c6dafb)]" onClick={() => {
              setPage(0);
              setFilters(current => ({ ...current, status: "", paymentStatus: "" }));
            }}>ငွေပေးချေမှုအားလုံး</button>
          </div>}

          <form className="flex flex-col gap-[7px]" onSubmit={event => {
            event.preventDefault();
            updateFilter("search", query.trim());
          }}>
            <div className="flex flex-wrap items-center gap-2 lg:gap-3">
              <h2 className="mr-auto font-[Georgia,serif] text-[clamp(1.15rem,1.65vw,1.55rem)] font-semibold tracking-tight">{tab === "payments" ? "ငွေပေးချေမှုမှတ်တမ်း" : "ဝယ်ယူမှုမှတ်တမ်း"}</h2>
              <div className="flex min-w-[155px] flex-1 items-center rounded-lg border border-[color:var(--ph-border,#a7bad8)] bg-white/20 px-2.5 focus-within:ring-1 focus-within:ring-blue-500 dark:bg-[#142237]/90">
                <button type="submit" aria-label="ဝယ်ယူစာရင်း ရှာရန်" className="grid size-8 shrink-0 place-items-center"><Search size={17}/></button>
                <input aria-label="ဝယ်ယူစာရင်း ရှာရန်" placeholder="စာရင်း၊ ပေးသွင်းသူ ရှာရန်…" value={query} onChange={e => setQuery(e.target.value)} className="min-h-9 w-full min-w-0 bg-transparent text-xs outline-none placeholder:text-slate-600 dark:placeholder:text-[#b8c9e1]"/>
              </div>
              <select ref={supplierRef} aria-label="ပေးသွင်းသူ ရွေးရန်" value={filters.supplierId} onChange={e => updateFilter("supplierId",e.target.value)} className="min-h-9 max-w-[165px] rounded-lg border border-[color:var(--ph-border,#a7bad8)] bg-white/20 px-2 text-xs dark:bg-[#142237]">
                <option value="">ပေးသွင်းသူအားလုံး</option>
                {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <label className="flex min-h-9 items-center gap-1 rounded-lg border border-[color:var(--ph-border,#a7bad8)] bg-white/20 px-2 text-xs dark:bg-[#142237]">
                <CalendarDays size={16}/><input type="date" aria-label="စတင်ရက်" title="စတင်ရက်" value={filters.fromDate} onChange={e => updateFilter("fromDate",e.target.value)} className="w-[105px] bg-transparent dark:[color-scheme:dark]"/>
                <span>–</span><input type="date" aria-label="ပြီးဆုံးရက်" title="ပြီးဆုံးရက်" value={filters.toDate} onChange={e => updateFilter("toDate",e.target.value)} className="w-[105px] bg-transparent dark:[color-scheme:dark]"/>
              </label>
            </div>
            {supplierError && <p className="text-xs text-amber-800 dark:text-amber-300">{supplierError}</p>}
            <details className="text-[color:var(--ph-muted,#455775)] [&>summary]:flex [&>summary]:min-h-8 [&>summary]:w-fit [&>summary]:cursor-pointer [&>summary]:list-none [&>summary]:items-center [&>summary]:gap-2 [&>summary]:rounded-lg [&>summary]:border [&>summary]:border-[color:var(--ph-border,#a7bad8)] [&>summary]:bg-[color:var(--ph-field,#e6efff)] [&>summary]:px-2.5 [&>summary]:text-xs [&>summary::-webkit-details-marker]:hidden [&>summary]:after:content-['+'] [&[open]>summary]:after:content-['−']">
              <summary><Filter size={15} /> စစ်ထုတ်ရန်{hasFilters ? " (အသုံးပြုထားသည်)" : ""}</summary>
              <div className="mt-2 grid grid-cols-2 gap-2 [&>label]:flex [&>label]:min-w-0 [&>label]:flex-col [&>label]:gap-1 [&>label]:text-[11px]">
                <label>ဝယ်ယူမှုအခြေအနေ
                  <select className="block min-h-11 w-full min-w-0 rounded-lg border border-[color:var(--ph-border,#a7bad8)] bg-[color:var(--ph-field,#e6efff)] px-2.5 py-2 text-xs text-[color:var(--ph-ink,#101e37)] placeholder:text-[color:var(--ph-muted,#455775)] dark:[color-scheme:dark] [&>option]:bg-[color:var(--ph-card,#eff5ff)] [&>option]:text-[color:var(--ph-ink,#101e37)]" value={filters.status}
                    onChange={event => updateFilter("status", event.target.value)}>
                    <option value="">အခြေအနေအားလုံး</option>
                    {PURCHASE_STATUSES.map(status => <option key={status} value={status}>{statusLabel(status)}</option>)}
                  </select>
                </label>
                <label>ငွေပေးချေမှုအခြေအနေ
                  <select className="block min-h-11 w-full min-w-0 rounded-lg border border-[color:var(--ph-border,#a7bad8)] bg-[color:var(--ph-field,#e6efff)] px-2.5 py-2 text-xs text-[color:var(--ph-ink,#101e37)] placeholder:text-[color:var(--ph-muted,#455775)] dark:[color-scheme:dark] [&>option]:bg-[color:var(--ph-card,#eff5ff)] [&>option]:text-[color:var(--ph-ink,#101e37)]" value={filters.paymentStatus}
                    onChange={event => updateFilter("paymentStatus", event.target.value)}>
                    <option value="">ငွေပေးချေမှုအားလုံး</option>
                    {PAYMENT_STATUSES.map(status => <option key={status} value={status}>{statusLabel(status)}</option>)}
                  </select>
                </label>

              </div>
            </details>
          </form>
          {hasFilters && <button type="button" onClick={resetFilters} className="w-fit text-xs font-medium text-blue-700 dark:text-blue-300"><X size={12} className="mr-1 inline"/>စစ်ထုတ်မှုရှင်းရန်</button>}
          {hasFilters && <p className="text-xs leading-normal text-[color:var(--ph-muted,#455775)] wrap-anywhere">
            {[filters.search, filters.status && statusLabel(filters.status), filters.paymentStatus && statusLabel(filters.paymentStatus), filters.fromDate && `မှ ${filters.fromDate}`,
              filters.toDate && `အထိ ${filters.toDate}`].filter(Boolean).join(" · ")}
          </p>}

          <ErrorBox message={filterError} />
          <ErrorBox message={error} />
          {deleteNotice && <div role="status" className="flex items-center justify-between gap-2 rounded-lg bg-emerald-500/10 px-3 py-2 text-[13px] text-[color:var(--ph-green,#08774d)] [&>button]:grid [&>button]:min-h-11 [&>button]:min-w-11 [&>button]:place-items-center">
            {deleteNotice}
            <button type="button" aria-label="ပိတ်ရန်" onClick={() => setDeleteNotice("")}><X size={16}/></button>
          </div>}

          {loading ? <Loading label="ဝယ်ယူစာရင်း ရယူနေပါသည်…" /> : (
              <div className="w-full min-w-0 overflow-x-auto focus-visible:outline-2 focus-visible:outline-[color:var(--ph-link,#0649dc)]" tabIndex={0} role="region" aria-label="ဝယ်ယူမှုမှတ်တမ်းဇယား">
                <table className="w-full min-w-[650px] border-collapse text-left text-[13px] sm:min-w-[640px] [&_th]:border-b [&_th]:border-[color:var(--ph-border,#a7bad8)] [&_th]:px-2 [&_th]:py-[11px] [&_th]:text-[11px] [&_th]:font-bold [&_th]:tracking-normal leading-relaxed [&_th]:whitespace-nowrap [&_th]:text-[color:var(--ph-muted,#455775)] [&_th]:uppercase [&_td]:border-b [&_td]:border-[color:var(--ph-border,#a7bad8)] [&_td]:px-2 [&_td]:py-[5px] [&_td]:align-middle [&_tr:hover_td]:bg-[color:var(--ph-hover,#cbdcf65c)]">
                  <thead><tr>
                    <th>စာရင်းနံပါတ်</th><th>ပေးသွင်းသူ</th>
                    <th className="text-right whitespace-nowrap">စုစုပေါင်း ({currencyLabel(currency)})</th>
                    <th className="text-right whitespace-nowrap">ပေးချေပြီး ({currencyLabel(currency)})</th>
                    <th className="text-right whitespace-nowrap">ပေးရန်ကျန် ({currencyLabel(currency)})</th>
                    <th>အခြေအနေ</th><th>လုပ်ဆောင်ရန်</th>
                  </tr></thead>
                  <tbody>
                    {!rows.length && <tr><td colSpan={7}>
                      {!error && !filterError && <div className="flex min-h-[255px] flex-col items-center justify-center gap-3 text-[color:var(--ph-muted,#455775)]">
                        <ShoppingBag size={28}/>
                        <p>ကိုက်ညီသော ဝယ်ယူစာရင်း မရှိပါ။</p>
                        <Link href="/dashboard/purchases/new" className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-[#0750ed] px-4 text-xs font-medium text-white"><Plus size={17}/> ဝယ်ယူစာရင်းအသစ်</Link>
                      </div>}
                    </td></tr>}

                    {rows.map(purchase => (
                      <tr key={purchase.id}>
                        <td>
                          <button type="button" className="min-h-[34px] text-left font-semibold wrap-anywhere text-[color:var(--ph-link,#0649dc)] hover:underline dark:text-[#f0f4fc] dark:hover:text-[#73b5ff]"
                            onClick={() => setSelectedId(purchase.id)}>
                            {purchase.purchaseNo || `#${purchase.id}`}
                          </button>
                          <span className="block text-[10px] leading-normal whitespace-nowrap text-[color:var(--ph-muted,#455775)]">{purchase.purchaseDate || "—"}</span>
                        </td>
                        <td className="max-w-40 wrap-anywhere">{purchase.supplierNameSnapshot || "—"}</td>
                        <td className="text-right whitespace-nowrap">{ledgerNumber(purchase.grandTotal, purchase.currency)}{purchase.currency !== currency ? " " + currencyLabel(purchase.currency) : ""}</td>
                        <td className="text-right whitespace-nowrap">{ledgerNumber(purchase.paidAmount, purchase.currency)}{purchase.currency !== currency ? " " + currencyLabel(purchase.currency) : ""}</td>
                        <td className="text-right whitespace-nowrap">
                          <span className={(readAmount(purchase.outstandingAmount) ?? 0) > 0 ? "font-semibold text-[color:var(--ph-amber,#a45b12)]" : ""}>
                            {ledgerNumber(purchase.outstandingAmount, purchase.currency)}{purchase.currency !== currency ? " " + currencyLabel(purchase.currency) : ""}
                          </span>
                        </td>
                        <td><div className="flex flex-col items-start gap-[3px]">
                          {purchase.status === "CONFIRMED" ?
                            <span className={`rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap ${purchase.paymentStatus === "PAID" ? "bg-[#d8efd0] text-[#205a32] dark:bg-[#204e3f] dark:text-[#d9f7e4]" : purchase.paymentStatus === "PARTIAL" ? "bg-[#c8ddfb] text-[#194786] dark:bg-[#24446c] dark:text-[#e2efff]" : "bg-[#f5e4bd] text-[#835011] dark:bg-[#5c482d] dark:text-[#ffe9ba]"}`}>{purchase.paymentStatus === "PAID" ? "ပေးချေပြီး" : purchase.paymentStatus === "PARTIAL" ? "တစ်စိတ်တစ်ပိုင်း" : "ပေးရန်ကျန်ငွေ"}</span>
                            : <StatusBadge status={purchase.status}/>}
                          {purchase.status !== "CONFIRMED" && <StatusBadge status={purchase.paymentStatus}/>}
                        </div></td>
                        <td><div className="flex justify-end gap-1">
                          <button type="button" className="inline-flex size-11 items-center justify-center rounded-lg text-[color:var(--ph-link,#0649dc)] transition hover:bg-[color:var(--ph-active,#c6dafb)] active:scale-[.97]"
                            title="ဝယ်ယူမှုကြည့်ရန်" aria-label={`ဝယ်ယူမှုကြည့်ရန် ${purchase.id}`}
                            onClick={() => setSelectedId(purchase.id)}>
                            {tab === "payments" ? <Wallet size={18}/> : <MoreHorizontal size={19}/>}
                          </button>
                          {purchase.status === "DRAFT" && (
                            <button type="button" className="inline-flex size-11 items-center justify-center rounded-lg text-red-600 transition hover:bg-red-500/10 active:scale-[.97] dark:text-red-300"
                              title="မူကြမ်း အပြီးဖျက်ရန်"
                              aria-label={purchase.purchaseNo + " မူကြမ်း အပြီးဖျက်ရန်"}
                              disabled={loading || !!deleteRow}
                              onClick={() => { setDeleteNotice(""); setDeleteRow(purchase); }}>
                              <Trash2 size={17}/>
                            </button>
                          )}
                        </div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" disabled={loading || page === 0} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap transition active:scale-[.97] disabled:cursor-not-allowed disabled:opacity-45 border-[color:var(--ph-border,#a7bad8)] bg-[color:var(--ph-field,#e6efff)] text-[color:var(--ph-ink,#101e37)] hover:bg-[color:var(--ph-active,#c6dafb)]"
              onClick={() => setPage(value => Math.max(0, value - 1))}><ChevronLeft size={17}/> ယခင်</button>
            <p className="text-xs leading-normal text-[color:var(--ph-muted,#455775)]">{pages ? `စာမျက်နှာ ${page + 1} / ${pages}` : "စာရင်းမရှိပါ"}</p>
            <button type="button" disabled={loading || page + 1 >= pages} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap transition active:scale-[.97] disabled:cursor-not-allowed disabled:opacity-45 border-[color:var(--ph-border,#a7bad8)] bg-[color:var(--ph-field,#e6efff)] text-[color:var(--ph-ink,#101e37)] hover:bg-[color:var(--ph-active,#c6dafb)]"
              onClick={() => setPage(value => value + 1)}>နောက်တစ်မျက်နှာ <ChevronRight size={17}/></button>
          </div>
        </section>

        <aside className="grid min-w-0 grid-cols-1 gap-[15px] border-t border-[color:var(--ph-border,#a7bad8)] pt-4 sm:grid-cols-2 min-[1100px]:flex min-[1100px]:flex-col min-[1100px]:border-t-0 min-[1100px]:border-l min-[1100px]:pt-0 min-[1100px]:pl-[22px]">
          <section className="flex min-w-0 flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-[Georgia,Times_New_Roman,serif] font-semibold tracking-tight text-[clamp(1.05rem,1.6vw,1.35rem)] leading-[1.3]">ဝယ်ယူငွေ အခြေအနေပြဇယား</h2>
                <p className="text-xs leading-normal text-[color:var(--ph-muted,#455775)]">နောက်ဆုံး 7 ရက် · {currencyLabel(currency)}</p>
              </div>
            </div>
            <ErrorBox message={chartWarning} />
            {summaryLoading ? <Loading label="ဇယား ရယူနေပါသည်…" /> :
              chartValid ? <PurchaseHorizonChart data={series} currency={currency}
                selectedDate={selectedDate} formatAmount={value => ledgerNumber(value, currency) + " " + currencyLabel(currency)}
                onSelectDate={selectDate} /> :
              <p className="text-xs leading-normal text-[color:var(--ph-muted,#455775)]">အပတ်စဉ် အချက်အလက် မရရှိသေးပါ။</p>}
          </section>
          <section className="flex min-w-0 flex-col gap-2.5 border-t border-[color:var(--ph-border,#a7bad8)] pt-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4 min-[1100px]:border-t min-[1100px]:border-l-0 min-[1100px]:pt-[15px] min-[1100px]:pl-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-[Georgia,Times_New_Roman,serif] font-semibold tracking-tight text-[clamp(1.05rem,1.6vw,1.35rem)] leading-[1.3]">ပေးသွင်းသူများသို့ ပေးရန်ကျန်ငွေ</h2>
                <p className="text-xs leading-normal text-[color:var(--ph-muted,#455775)]">လက်ရှိစာမျက်နှာရှိ ပေးရန်ကျန်ငွေ</p>
              </div>
            </div>
            {loading ? <Loading label="ပေးရန်ကျန်စာရင်း ရယူနေပါသည်…" /> :
              error || filterError ? <p className="text-xs leading-normal text-[color:var(--ph-muted,#455775)]">စာရင်းရယူ၍ မရသေးပါ။</p> :
              !outstandingRows.length ? <p className="text-xs leading-normal text-[color:var(--ph-muted,#455775)]">ဤစာမျက်နှာတွင် ပေးရန်ကျန်ငွေမရှိပါ။</p> :
              outstandingRows.map(row => (
                <button key={row.id} type="button" className="grid min-h-12 w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-[9px] border-b border-[color:var(--ph-border,#a7bad8)] px-[3px] py-[7px] text-left text-[13px] hover:bg-[color:var(--ph-hover,#cbdcf65c)]"
                  onClick={() => setSelectedId(row.id)}>
                  <span className="flex min-w-0 flex-col gap-0.5 wrap-anywhere">
                    <span>{row.supplierNameSnapshot || "—"}</span>
                    <span className="block text-[10px] leading-normal whitespace-nowrap text-[color:var(--ph-muted,#455775)]">{row.purchaseNo || `#${row.id}`}</span>
                  </span>
                  <span className="max-w-[145px] text-right font-semibold wrap-anywhere text-[color:var(--ph-amber,#a45b12)]">{displayAmount(row.outstandingAmount, row.currency)}</span>
                  <ChevronRight size={16} />
                </button>
              ))}
          </section>
        </aside>
      </div>

      {deleteRow && <DeleteDraftDialog row={deleteRow} close={deleted => {
        if (deleted) {
          setDeleteNotice(deleteRow.purchaseNo + " ကို အပြီးဖျက်လိုက်ပါပြီ။");
          setRows(prev => prev.filter(row => row.id !== deleteRow.id));
        }
        setDeleteRow(null);
        setReload(value => value + 1);
      }} />}

      {selectedId !== null && (
        <PurchaseDialog key={selectedId} purchaseId={selectedId} timezone={timezone}
          onClose={() => setSelectedId(null)} onUpdated={() => setReload(value => value + 1)} />
      )}
    </div>
  );
}
