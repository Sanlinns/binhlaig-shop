"use client";
import { formatShopDate } from "@/lib/currency/timezone";
import { useShopCurrency } from "@/components/currency/CurrencyProvider";
import { resolveReceiptCurrency } from "@/lib/currency/config";
import { formatMoney as money } from "@/lib/currency/format";


import { useEffect, useRef } from "react";
import { Printer, X, ReceiptText } from "lucide-react";

import type { SalesReceipt } from "@/lib/sales/types";

import {
  formatQuantity,
  getCashier,
  getPaymentLabel,
} from "@/lib/sales/utils";

interface Props {
  receipt: SalesReceipt | null;
  onClose: () => void;
  printMode: boolean;
}

export default function ReceiptDetails({
  receipt,
  onClose,
  printMode,
}: Props) {
  const shopCurrency = useShopCurrency();
  const currency = resolveReceiptCurrency(receipt as unknown as Record<string, unknown>, shopCurrency);
  const formatMoney = (value: number) => money(value, currency);
  const formatDate = (value: string) => formatShopDate(value, currency);

  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (receipt && !dialog.open) {
      dialog.showModal();
    } else if (!receipt && dialog.open) {
      dialog.close();
    }

    if (receipt && printMode) {
      const timer = window.setTimeout(() => {
        window.print();
      }, 200);

      return () => window.clearTimeout(timer);
    }
  }, [receipt, printMode]);

  return (
    <dialog
      ref={dialogRef}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="
        fixed inset-0 m-auto
        max-h-[90dvh] w-[95vw] max-w-3xl
        overflow-y-auto rounded-3xl
        bg-white p-0 text-neutral-900
        shadow-2xl
        backdrop:bg-black/60
        backdrop:backdrop-blur-sm
        dark:bg-neutral-950 dark:text-neutral-100
      "
    >
      {receipt && (
        <>
          <style>{`
            @media print {
              @page {
                margin: 12mm;
              }

              body * {
                visibility: hidden !important;
              }

              #sales-print-area,
              #sales-print-area * {
                visibility: visible !important;
                color: black !important;
                background: white !important;
                box-shadow: none !important;
              }

              dialog[open] {
                position: absolute !important;
                inset: 0 !important;
                margin: 0 !important;
                padding: 0 !important;
                width: 100% !important;
                max-width: none !important;
                max-height: none !important;
                overflow: visible !important;
                border: none !important;
              }

              dialog::backdrop {
                background: transparent !important;
                backdrop-filter: none !important;
              }

              .sales-no-print {
                display: none !important;
              }

              #sales-print-area {
                width: 100% !important;
                padding: 0 !important;
                overflow: visible !important;
              }

              #sales-print-area tr {
                break-inside: avoid;
              }
            }
          `}</style>

          <div className="sales-no-print sticky top-0 z-10 flex items-center justify-between bg-white/90 p-5 backdrop-blur-xl dark:bg-neutral-950/90">
            <div className="flex items-center gap-3">
              <ReceiptText
                size={24}
                className="text-blue-500"
              />

              <div>
                <h2 className="font-semibold">
                  Receipt Details
                </h2>
                <p className="text-xs text-neutral-500">
                  {receipt.receiptNo}
                </p>
              </div>
            </div>

            <button
              type="button"
              aria-label="Close receipt"
              onClick={onClose}
              className="rounded-xl p-2 hover:bg-neutral-500/10"
            >
              <X size={21} />
            </button>
          </div>

          <div id="sales-print-area" className="space-y-5 p-5 sm:p-7">
            <div className="space-y-1 text-center">
              <h2 className="text-2xl font-bold">
                {receipt.shopName || "Binhlaig Shop"}
              </h2>

              <p className="text-xs text-neutral-500">
                {receipt.shopAddress}
              </p>

              <p className="text-sm font-semibold">
                SALES RECEIPT
              </p>

              <p className="font-mono text-sm">
                {receipt.receiptNo}
              </p>

              <p className="text-xs text-neutral-500">
                {formatDate(receipt.createdAt)}
              </p>
            </div>

            <div className="space-y-2 border-y border-dashed border-neutral-300 py-4 text-sm dark:border-neutral-700">
              <div className="flex justify-between gap-3">
                <span className="text-neutral-500">
                  ဝန်ထမ်း
                </span>
                <span>{getCashier(receipt)}</span>
              </div>

              <div className="flex justify-between gap-3">
                <span className="text-neutral-500">
                  ငွေပေးချေမှု
                </span>

                <span>
                  {getPaymentLabel(receipt.paymentMethod)}
                </span>
              </div>

              <div className="flex justify-between gap-3">
                <span className="text-neutral-500">
                  Status
                </span>

                <span className="font-medium">
                  {receipt.status}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto print:overflow-visible">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 text-xs text-neutral-500 dark:border-neutral-800">
                    <th className="py-3 text-left">
                      ပစ္စည်း
                    </th>
                    <th className="px-2 py-3 text-right">
                      အရေအတွက်
                    </th>
                    <th className="px-2 py-3 text-right">
                      တစ်ယူနစ်ဈေး
                    </th>
                    <th className="py-3 text-right">
                      စုစုပေါင်း
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {(receipt.items ?? []).map((item, index) => (
                    <tr
                      key={item.id ?? index}
                      className="border-b border-neutral-200/60 dark:border-neutral-800"
                    >
                      <td className="py-3">
                        <p className="font-medium">
                          {item.productName}
                        </p>

                        <p className="text-[10px] text-neutral-400">
                          {item.sku || item.barcode}
                        </p>
                      </td>

                      <td className="whitespace-nowrap px-2 py-3 text-right">
                        {formatQuantity(
                          item.saleQuantity ?? item.qty
                        )}

                        <span className="ml-1 text-xs text-neutral-500">
                          {item.saleUnit || ""}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-2 py-3 text-right tabular-nums">
                        {formatMoney(
                          item.effectiveUnitPrice ?? item.price
                        )}
                      </td>

                      <td className="whitespace-nowrap py-3 text-right font-semibold tabular-nums">
                        {formatMoney(item.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-neutral-500">
                  Subtotal
                </span>

                <span>
                  {formatMoney(receipt.subtotal)}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-neutral-500">
                  Tax
                </span>

                <span>
                  {formatMoney(receipt.taxAmount)}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-neutral-500">
                  Discount
                </span>

                <span>
                  {receipt.discountPercent || 0}%
                </span>
              </div>

              <div className="flex items-center justify-between border-y border-dashed border-neutral-300 py-4 dark:border-neutral-700">
                <span className="font-semibold">
                  စုစုပေါင်း
                </span>

                <span className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                  {formatMoney(receipt.grandTotal)}
                </span>
              </div>

              {receipt.paymentMethod === "CASH" && (
                <>
                  <div className="flex justify-between">
                    <span className="text-neutral-500">
                      ပေးငွေ
                    </span>

                    <span>
                      {formatMoney(receipt.cashGiven)}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-neutral-500">
                      ပြန်အမ်းငွေ
                    </span>

                    <span>
                      {formatMoney(receipt.changeAmount)}
                    </span>
                  </div>
                </>
              )}
            </div>

            <p className="pt-3 text-center text-xs text-neutral-400">
              Thank you for shopping with us.
            </p>
          </div>

          <div className="sales-no-print sticky bottom-0 flex justify-end gap-3 bg-white/90 p-5 backdrop-blur-xl dark:bg-neutral-950/90">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-neutral-500/10 px-5 py-3 text-sm font-medium"
            >
              Close
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Printer size={17} />
              Print Receipt
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}