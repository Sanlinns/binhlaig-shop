
"use client";
import { useMoneyFormatter } from "@/components/currency/CurrencyProvider";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Trash2,
  X,
  Loader2,
  AlertTriangle,
  Package,
  RefreshCw,
} from "lucide-react";

import type {
  ProductRow,
} from "./products-table";

type Props = {
  product: ProductRow;
  onClose: () => void;
  onDeleted: (id: string) => void;
  onRefresh: () => void;
};



export default function DeleteProductDialog({
  product,
  onClose,
  onDeleted,
  onRefresh,
}: Props) {
  const { formatMoney } = useMoneyFormatter();

  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const savingRef = useRef(false);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const [uncertain, setUncertain] =
    useState(false);

  const [acknowledged, setAcknowledged] =
    useState(false);

  const hasStock = product.stock > 0;

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (!dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  function close() {
    if (savingRef.current) return;

    onClose();
  }

  async function deleteProduct() {
    if (
      savingRef.current ||
      uncertain ||
      (hasStock && !acknowledged)
    ) {
      return;
    }

    savingRef.current = true;

    setBusy(true);
    setError("");

    let deleted = false;

    try {
      const response = await fetch(
        `/api/products/${encodeURIComponent(product.id)}`,
        {
          method: "DELETE",
          credentials: "same-origin",
          cache: "no-store",
        }
      );

      const data = await response
        .json()
        .catch(() => null);

      if (
        !response.ok ||
        data?.ok !== true ||
        data?.code !== "PRODUCT_DELETED" ||
        String(data?.productId) !== product.id
      ) {
        const unknown =
          response.status >= 500 ||
          response.ok ||
          data?.uncertain === true;

        setUncertain(unknown);

        throw new Error(
          data?.message ||
            `HTTP ${response.status}`
        );
      }

      deleted = true;

    } catch (err) {
      if (err instanceof TypeError) {
        setUncertain(true);
      }

      setError(
        err instanceof Error
          ? err.message
          : "Product ဖျက်သိမ်း၍ မရပါ။"
      );

    } finally {
      savingRef.current = false;

      setBusy(false);
    }

    if (deleted) {
      onDeleted(product.id);
      onClose();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="delete-product-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      className="
        fixed inset-0 m-auto
        w-[calc(100%-24px)]
        max-w-md
        max-h-[calc(100dvh-24px)]
        overflow-y-auto
        rounded-2xl border-0
        bg-white p-0
        text-neutral-950
        shadow-2xl
        backdrop:bg-black/60
        dark:bg-neutral-900
        dark:text-neutral-100
      "
    >
      <header
        className="
          flex items-center gap-3
          border-b border-neutral-200
          p-4 dark:border-white/10
        "
      >
        <div
          className="
            grid size-12 shrink-0
            place-items-center
            rounded-xl
            bg-red-500/10
            text-red-500
          "
        >
          <Trash2 size={24} />
        </div>

        <div className="min-w-0 flex-1">
          <h2
            id="delete-product-title"
            className="font-semibold"
          >
            Delete Product
          </h2>

          <p className="mt-1 text-xs text-neutral-500">
            ကုန်ပစ္စည်း ဖျက်သိမ်းရန်
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={close}
          aria-label="Close dialog"
          className="
            grid size-10
            place-items-center
            rounded-lg
            bg-neutral-100
            disabled:opacity-50
            dark:bg-white/10
          "
        >
          <X size={20} />
        </button>
      </header>

      <section className="space-y-4 p-4">

        <div
          className="
            flex items-center gap-3
            rounded-xl
            bg-neutral-100 p-3
            dark:bg-white/5
          "
        >
          <Package
            size={32}
            className="shrink-0 text-blue-500"
          />

          <div className="min-w-0 flex-1">
            <p className="break-words font-semibold">
              {product.name}
            </p>

            <p className="mt-1 text-xs text-neutral-500">
              SKU: {product.code}
            </p>
          </div>
        </div>

        <div className="space-y-3 text-sm">
          <div className="flex justify-between gap-2">
            <span className="text-neutral-500">
              ရောင်းဈေး
            </span>

            <strong>
              {formatMoney(product.price)}
            </strong>
          </div>

          <div className="flex justify-between gap-2">
            <span className="text-neutral-500">
              လက်ရှိ Stock
            </span>

            <strong>
              {new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 }).format(product.stock)}
              {" "}
              {product.unit}
            </strong>
          </div>
        </div>

        {hasStock && (
          <div
            className="
              space-y-3 rounded-xl
              bg-amber-500/10 p-3
              text-amber-700
              dark:text-amber-300
            "
          >
            <div className="flex items-start gap-2">
              <AlertTriangle
                size={19}
                className="shrink-0"
              />

              <p className="text-xs leading-relaxed">
                လက်ကျန်ပစ္စည်း ရှိနေသေးပါသည်။
                ဖျက်သိမ်းခြင်းကြောင့် ပစ္စည်းကို
                ပုံမှန် Product List တွင်
                အသုံးပြုနိုင်တော့မည် မဟုတ်ပါ။
              </p>
            </div>

            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={acknowledged}
                disabled={busy || uncertain}
                onChange={(event) =>
                  setAcknowledged(event.target.checked)
                }
                className="mt-0.5 size-5 accent-red-600"
              />

              <span className="text-xs">
                လက်ကျန် Stock ကို စစ်ဆေးပြီး
                ဖျက်သိမ်းရန် သဘောတူပါသည်။
              </span>
            </label>
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="
              rounded-lg bg-red-500/10
              p-3 text-sm text-red-600
              dark:text-red-300
            "
          >
            {error}
          </p>
        )}

        {uncertain && (
          <p className="text-xs text-amber-600">
            ဖျက်သိမ်းမှု အခြေအနေကို
            အတည်မပြုနိုင်သေးပါ။
            Product List ကို ပြန်လည်စစ်ဆေးပါ။
          </p>
        )}

      </section>

      <footer
        className="
          grid grid-cols-2 gap-3
          border-t border-neutral-200
          p-4 dark:border-white/10
        "
      >
        <button
          type="button"
          disabled={busy}
          onClick={close}
          className="
            min-h-12 rounded-xl
            bg-neutral-100
            text-sm font-medium
            disabled:opacity-40
            dark:bg-white/10
          "
        >
          ပယ်ဖျက်မည်
        </button>

        {uncertain ? (
          <button
            type="button"
            onClick={() => {
              onRefresh();
              onClose();
            }}
            className="
              flex min-h-12 items-center
              justify-center gap-2
              rounded-xl bg-blue-600
              text-xs font-semibold text-white
            "
          >
            <RefreshCw size={17} />
            စာရင်းပြန်စစ်မည်
          </button>
        ) : (
          <button
            type="button"
            disabled={
              busy ||
              (hasStock && !acknowledged)
            }
            onClick={() => {
              void deleteProduct();
            }}
            className="
              flex min-h-12 items-center
              justify-center gap-2
              rounded-xl bg-red-600
              text-sm font-semibold
              text-white
              hover:bg-red-700
              disabled:opacity-40
            "
          >
            {busy ? (
              <Loader2
                size={18}
                className="animate-spin"
              />
            ) : (
              <Trash2 size={18} />
            )}

            {busy
              ? "Deleting..."
              : "ဖျက်သိမ်းမည်"}
          </button>
        )}
      </footer>
    </dialog>
  );
}
