"use client";

import { useEffect, useRef } from "react";

import {
  Trash2,
  X,
  Loader2,
  AlertTriangle,
} from "lucide-react";

import type { SalesReceipt } from "@/lib/sales/types";
import { useMoneyFormatter } from "@/components/currency/CurrencyProvider";

interface Props {
  receipt: SalesReceipt | null;
  deleting: boolean;
  error: string;
  onClose: () => void;
  onConfirm: () => void;
}

export default function DeleteReceiptDialog({
  receipt,
  deleting,
  error,
  onClose,
  onConfirm,
}: Props) {
  const { formatMoney } = useMoneyFormatter();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (receipt && !dialog.open) {
      dialog.showModal();
    } else if (!receipt && dialog.open) {
      dialog.close();
    }
  }, [receipt]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="delete-receipt-title"
      onCancel={(event) => {
        event.preventDefault();

        if (!deleting) {
          onClose();
        }
      }}
      className="
        fixed inset-0 m-auto
        w-[92vw] max-w-[380px]
        max-h-[90dvh] overflow-y-auto
        rounded-2xl border-0
        bg-white p-0
        text-neutral-900
        shadow-2xl
        backdrop:bg-black/50
        backdrop:backdrop-blur-sm
        dark:bg-neutral-900
        dark:text-neutral-100
      "
    >
      {receipt && (
        <div className="space-y-3 p-4">

          {/* Header */}

          <header className="flex items-center gap-2.5">
            <div
              className="
                flex size-9 shrink-0
                items-center justify-center
                rounded-xl bg-red-500/10
                text-red-500
              "
            >
              <Trash2 size={18} strokeWidth={1.8} />
            </div>

            <div className="min-w-0 flex-1">
              <h2
                id="delete-receipt-title"
                className="text-sm font-semibold"
              >
                အရောင်းစာရင်း ဖျက်ရန်
              </h2>

              <p className="mt-0.5 font-mono text-[11px] text-neutral-500">
                {receipt.receiptNo}
              </p>
            </div>

            <button
              type="button"
              aria-label="Close dialog"
              disabled={deleting}
              onClick={onClose}
              className="
                flex size-7 shrink-0
                items-center justify-center
                rounded-lg text-neutral-400
                hover:bg-neutral-500/10
                disabled:opacity-40
              "
            >
              <X size={16} />
            </button>
          </header>

          {/* Receipt Information */}

          <section
            className="
              space-y-2 rounded-xl
              bg-neutral-100/80 p-3
              text-xs
              dark:bg-neutral-800/60
            "
          >
            <div className="flex justify-between gap-2">
              <span className="text-neutral-500">
                ဘောင်ချာနံပါတ်
              </span>

              <span className="font-mono font-medium">
                {receipt.receiptNo}
              </span>
            </div>

            <div className="flex justify-between gap-2">
              <span className="text-neutral-500">
                ပစ္စည်းအမျိုးအစား
              </span>

              <span className="tabular-nums">
                {receipt.items?.length ?? 0}
              </span>
            </div>

            <div className="flex justify-between gap-2">
              <span className="text-neutral-500">
                ရောင်းရငွေ
              </span>

              <span className="font-semibold tabular-nums text-red-500">
                {formatMoney(receipt.grandTotal)}
              </span>
            </div>
          </section>

          {/* Warning */}

          <div
            className="
              flex items-start gap-2
              rounded-lg bg-amber-500/10
              p-2.5 text-[11px]
              leading-relaxed
              text-amber-700
              dark:text-amber-400
            "
          >
            <AlertTriangle
              size={15}
              className="mt-0.5 shrink-0"
            />

            <p>
              အရောင်းစာရင်း ပယ်ဖျက်ပါက
              ရောင်းချထားသော ပစ္စည်းများကို
              Stock ထဲ ပြန်ထည့်မည်ဖြစ်ပြီး
              ရောင်းရငွေစာရင်းမှ နုတ်ယူပါမည်။
              ငွေပြန်အမ်းရန် လိုအပ်ပါက
              သီးခြားဆောင်ရွက်ပေးပါ။
            </p>
          </div>

          {/* API Error */}

          {error && (
            <div
              role="alert"
              className="
                rounded-lg bg-red-500/10
                p-2.5 text-xs
                leading-relaxed
                text-red-600
                dark:text-red-400
              "
            >
              {error}
            </div>
          )}

          {/* Action Buttons */}

          <footer className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              autoFocus
              disabled={deleting}
              onClick={onClose}
              className="
                h-9 rounded-lg
                bg-neutral-500/10
                px-3 text-xs font-medium
                transition-colors
                hover:bg-neutral-500/20
                disabled:cursor-not-allowed
                disabled:opacity-40
              "
            >
              မဖျက်တော့ပါ
            </button>

            <button
              type="button"
              disabled={deleting}
              onClick={onConfirm}
              className="
                inline-flex h-9
                items-center justify-center
                gap-1.5 rounded-lg
                bg-red-600 px-3.5
                text-xs font-semibold
                text-white
                transition-colors
                hover:bg-red-700
                disabled:cursor-not-allowed
                disabled:opacity-50
              "
            >
              {deleting ? (
                <Loader2
                  size={14}
                  className="animate-spin"
                />
              ) : (
                <Trash2 size={14} />
              )}

              {deleting
                ? "ဖျက်နေပါသည်..."
                : "အတည်ပြုဖျက်မည်"}
            </button>
          </footer>
        </div>
      )}
    </dialog>
  );
}