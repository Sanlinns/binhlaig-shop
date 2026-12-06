"use client";

import { useEffect, useRef } from "react";

import {
  Trash2,
  AlertTriangle,
  Loader2,
  X,
} from "lucide-react";

import type { SalesReceipt } from "@/lib/sales/types";

import { formatMoney } from "@/lib/sales/utils";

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
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (receipt && !dialog.open) {
      dialog.showModal();
    }

    if (!receipt && dialog.open) {
      dialog.close();
    }
  }, [receipt]);

  return (
    <dialog
      ref={dialogRef}
      onCancel={(event) => {
        event.preventDefault();

        if (!deleting) {
          onClose();
        }
      }}
      className="
        fixed inset-0 m-auto
        w-[92vw] max-w-sm
        rounded-2xl bg-white p-0
        text-neutral-900 shadow-2xl
        backdrop:bg-black/50
        backdrop:backdrop-blur-sm
        dark:bg-neutral-900
        dark:text-neutral-100
      "
    >
      {receipt && (
        <div className="space-y-4 p-4">

          {/* Header */}

          <div className="flex items-center gap-3">
            <div
              className="
                flex size-10 shrink-0
                items-center justify-center
                rounded-xl bg-red-500/10
                text-red-500
              "
            >
              <Trash2 size={20} />
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold">
                အရောင်းစာရင်း ဖျက်ရန်
              </h2>

              <p className="mt-1 font-mono text-xs text-neutral-500">
                {receipt.receiptNo}
              </p>
            </div>

            <button
              type="button"
              aria-label="Close"
              disabled={deleting}
              onClick={onClose}
              className="
                rounded-md p-1.5
                text-neutral-400
                hover:bg-neutral-500/10
                disabled:opacity-40
              "
            >
              <X size={16} />
            </button>
          </div>

          {/* Receipt Summary */}

          <div
            className="
              space-y-2 rounded-xl
              bg-neutral-500/[0.06]
              p-3 text-xs
            "
          >
            <div className="flex justify-between gap-3">
              <span className="text-neutral-500">
                ဘောင်ချာနံပါတ်
              </span>

              <span className="font-medium">
                {receipt.receiptNo}
              </span>
            </div>

            <div className="flex justify-between gap-3">
              <span className="text-neutral-500">
                ပစ္စည်းအမျိုးအစား
              </span>

              <span className="tabular-nums">
                {receipt.items?.length ?? 0}
              </span>
            </div>

            <div className="flex justify-between gap-3">
              <span className="text-neutral-500">
                ရောင်းရငွေ
              </span>

              <span className="font-semibold text-red-500">
                {formatMoney(receipt.grandTotal)} ကျပ်
              </span>
            </div>
          </div>

          {/* Warning */}

          <div
            className="
              flex items-start gap-2
              rounded-lg bg-amber-500/10
              p-3 text-xs leading-relaxed
              text-amber-700
              dark:text-amber-400
            "
          >
            <AlertTriangle
              size={16}
              className="mt-0.5 shrink-0"
            />

            <p>
              အရောင်းစာရင်း ပယ်ဖျက်ပြီးပါက
              ရောင်းချထားသော ပစ္စည်းများကို
              Stock ထဲသို့ ပြန်ထည့်မည်။
              ရောင်းရငွေစာရင်းမှလည်း
              နုတ်ယူမည်။ ဖောက်သည်အား
              ငွေပြန်အမ်းရန် လိုအပ်ပါက
              သီးခြားဆောင်ရွက်ပေးပါ။
            </p>
          </div>

          {/* Error */}

          {error && (
            <div
              role="alert"
              className="
                rounded-lg bg-red-500/10
                p-3 text-xs text-red-500
              "
            >
              {error}
            </div>
          )}

          {/* Actions */}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={deleting}
              onClick={onClose}
              className="
                h-9 rounded-lg
                bg-neutral-500/10 px-3
                text-xs font-medium
                hover:bg-neutral-500/20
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
                gap-2 rounded-lg
                bg-red-600 px-4
                text-xs font-semibold text-white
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
          </div>
        </div>
      )}
    </dialog>
  );
}