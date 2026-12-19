"use client";
import { formatShopDate } from "@/lib/currency/timezone";
import { useMoneyFormatter } from "@/components/currency/CurrencyProvider";



import {
  Eye,
  Printer,
  ReceiptText,
  Trash2,
} from "lucide-react";

import type { SalesReceipt } from "@/lib/sales/types";

import {
  getCashier,
  getPaymentLabel,
} from "@/lib/sales/utils";

interface Props {
  receipts: SalesReceipt[];
  onView: (receipt: SalesReceipt) => void;
  onPrint: (receipt: SalesReceipt) => void;
  onDelete: (receipt: SalesReceipt) => void;
  canDelete: boolean;
}

const th = `
  whitespace-nowrap px-3 py-2
  text-[11px] font-medium
  text-neutral-500
  dark:text-neutral-400
`;

const td = `
  whitespace-nowrap px-3 py-1.5
  text-xs
`;

export default function SalesTable({
  receipts,
  onView,
  onPrint,
  onDelete,
  canDelete,
}: Props) {
  const { config: currency, formatMoney } = useMoneyFormatter();
  const formatDate = (value: string) => formatShopDate(value, currency);

  return (
    <div className="w-full overflow-auto">
      <table className="w-full min-w-[760px] border-collapse">
        <thead className="sticky top-0 z-10">
          <tr className="bg-neutral-100 text-left dark:bg-neutral-800">
            <th className={th}>ဘောင်ချာနံပါတ်</th>

            <th className={th}>ရက်စွဲ / အချိန်</th>

            <th className={th}>ဝန်ထမ်း</th>

            <th className={th}>Payment</th>

            <th className={`${th} text-right`}>
              ပစ္စည်း
            </th>

            <th className={`${th} text-right`}>
              ရောင်းရငွေ
            </th>

            <th className={`${th} text-center`}>
              Status
            </th>

            <th className={`${th} text-right`}>
              Action
            </th>
          </tr>
        </thead>

        <tbody>
          {receipts.map((receipt) => (
            <tr
              key={receipt.id}
              className="
                border-b border-neutral-200/40
                transition-colors
                hover:bg-blue-500/[0.05]
                dark:border-neutral-800/60
                dark:hover:bg-blue-500/[0.06]
              "
            >
              {/* Receipt Number */}

              <td className={td}>
                <button
                  type="button"
                  onClick={() => onView(receipt)}
                  className="
                    font-mono text-[11px]
                    font-semibold text-blue-600
                    hover:underline
                    dark:text-blue-400
                  "
                >
                  {receipt.receiptNo}
                </button>
              </td>

              {/* Date */}

              <td className={`${td} text-neutral-500 dark:text-neutral-400`}>
                {formatDate(receipt.createdAt)}
              </td>

              {/* Cashier */}

              <td className={td}>
                {getCashier(receipt)}
              </td>

              {/* Payment */}

              <td className={td}>
                <span
                  className={`
                    inline-flex items-center gap-1.5
                    text-[11px] font-medium
                    ${receipt.paymentMethod === "CASH"
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-violet-600 dark:text-violet-400"
                    }
                  `}
                >
                  <span className="size-1.5 rounded-full bg-current" />

                  {getPaymentLabel(receipt.paymentMethod)}
                </span>
              </td>

              {/* Product Count */}

              <td className={`${td} text-right tabular-nums`}>
                {receipt.items?.length ?? 0}
              </td>

              {/* Total Amount */}

              <td
                className={`
                  ${td}
                  text-right font-semibold
                  tabular-nums
                `}
              >
                {formatMoney(receipt.grandTotal)}

                <span className="ml-1 text-[9px] font-normal text-neutral-400">

                </span>
              </td>

              {/* Status */}

              <td className={`${td} text-center`}>
                <span
                  className={`
                    rounded px-1.5 py-0.5
                    text-[9px] font-semibold
                    ${receipt.status === "COMPLETED"
                      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      : "bg-amber-500/10 text-amber-600"
                    }
                  `}
                >
                  {receipt.status === "COMPLETED"
                    ? "Paid"
                    : receipt.status}
                </span>
              </td>

              {/* Actions */}
              <td className={td}>
                <div className="flex justify-end gap-0.5">

                  {/* View */}

                  <button
                    type="button"
                    title="View receipt"
                    aria-label={`View ${receipt.receiptNo}`}
                    onClick={() => onView(receipt)}
                    className="
        flex size-7 items-center
        justify-center rounded-md
        text-blue-600
        hover:bg-blue-500/10
        dark:text-blue-400
      "
                  >
                    <Eye size={14} strokeWidth={1.8} />
                  </button>

                  {/* Print */}

                  <button
                    type="button"
                    title="Print receipt"
                    aria-label={`Print ${receipt.receiptNo}`}
                    onClick={() => onPrint(receipt)}
                    className="
        flex size-7 items-center
        justify-center rounded-md
        text-neutral-500
        hover:bg-neutral-500/10
        dark:text-neutral-400
      "
                  >
                    <Printer size={14} strokeWidth={1.8} />
                  </button>

                  {/* Delete */}

                  {canDelete && receipt.status === "COMPLETED" && (
                    <button
                      type="button"
                      title="Delete receipt"
                      aria-label={`Delete ${receipt.receiptNo}`}
                      onClick={() => onDelete(receipt)}
                      className="
          flex size-7 items-center
          justify-center rounded-md
          text-red-500
          transition-colors
          hover:bg-red-500/10
          hover:text-red-600
          dark:text-red-400
        "
                    >
                      <Trash2 size={14} strokeWidth={1.8} />
                    </button>
                  )}

                </div>
              </td>



            </tr>
          ))}

          {receipts.length === 0 && (
            <tr>
              <td colSpan={8}>
                <div
                  className="
                    flex min-h-48 flex-col
                    items-center justify-center
                    gap-2 text-neutral-400
                  "
                >
                  <ReceiptText
                    size={28}
                    strokeWidth={1.3}
                  />

                  <p className="text-xs">
                    အရောင်းစာရင်း မတွေ့ရှိပါ။
                  </p>
                </div>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}