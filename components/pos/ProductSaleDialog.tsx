"use client";

import { isMoneyEditingValue } from "@/lib/currency/money";
import { useMoneyFormatter } from "@/components/currency/CurrencyProvider";
import { useState } from "react";

import {
  X,
  Package,
  ShoppingCart,
  RotateCcw,
  Minus,
  Plus,
  AlertCircle,
  CheckCircle2,
  Pencil,
  LockKeyhole,
} from "lucide-react";

import {
  type POSProduct,
  type SaleUnit,

  moneyToMinor,
  moneyFromMinor,
  getQuantityPolicy,
} from "@/lib/pos/types";

import {
  isVissUnit,
  isPyiUnit,
  MIN_KYATTHA,
  KYATTHA_STEP,
  KYATTHA_PER_VISS,
  QUANTITY_SCALE,
  QUICK_QUANTITIES,
  QUICK_PYI_QUANTITIES,
  QUICK_CUP_QUANTITIES,
  PYI_STEP,
  validCupConversion,
  validateSaleSelection,
  toStockQuantity,
  toQuantityMinor,
  fromQuantityMinor,
  toRiceCups,
  calculateStockPrice,
  formatQuantity,
  getSaleUnitLabel,
} from "@/lib/pos/sale-weight";

/* ========================================
   TYPES
======================================== */

export type ProductSaleSelection = {
  saleUnit: SaleUnit;

  saleQuantity: number;

  customLineTotal?: number;
};

type Props = {
  product: POSProduct;

  availableStock: number;

  initialQuantity?: number;

  initialPrice?: number;

  initialCustomLineTotal?: number;

  initialSaleUnit?: SaleUnit;

  onClose: () => void;

  onConfirm: (
    quantity: number,
    selection: ProductSaleSelection
  ) => void;
};

/* ========================================
   QUICK QUANTITY LABEL
======================================== */

function quickQuantityLabel(
  quantity: number,
  isPyi: boolean,
  mode: SaleUnit
) {
  if (mode === "cup") {
    return `${quantity} ဘူး`;
  }

  if (isPyi && mode === "stock") {
    switch (quantity) {
      case 0.125:
        return "⅛ ပြည်";

      case 0.25:
        return "¼ ပြည်";

      case 0.5:
        return "ပြည်ဝက်";

      case 0.75:
        return "¾ ပြည်";

      case 1.5:
        return "၁ ပြည်ခွဲ";

      default:
        return formatQuantity(quantity);
    }
  }

  return formatQuantity(quantity);
}

/* ========================================
   PRODUCT SALE DIALOG
======================================== */

export default function ProductSaleDialog({
  product,
  availableStock,
  initialQuantity,
  initialPrice,
  initialCustomLineTotal,
  initialSaleUnit,
  onClose,
  onConfirm,
}: Props) {
  const { config: currency, formatMoney } = useMoneyFormatter();
  const policy = getQuantityPolicy(product);

  const isViss = isVissUnit(product.unit);

  const isPyi = isPyiUnit(product.unit);

  const fractionalPyi =
    isPyi &&
    policy.fractionalPyiEnabled === true;

  const cupsPerPyi = policy.cupsPerPyi;

  const cupEnabled =
    fractionalPyi &&
    validCupConversion(cupsPerPyi);

  const originalMinor =
    moneyToMinor(product.price);

  /* ======================================
     SALE MODE
  ====================================== */

  const [mode, setMode] =
    useState<SaleUnit>(() => {
      if (initialSaleUnit !== undefined) {
        return initialSaleUnit;
      }

      if (
        isViss &&
        initialQuantity !== undefined &&
        !Number.isInteger(initialQuantity)
      ) {
        return "kyattha";
      }

      if (
        isViss &&
        initialQuantity === undefined
      ) {
        return "kyattha";
      }

      return "stock";
    });

  const byKyattha =
    isViss && mode === "kyattha";

  const byCup =
    cupEnabled && mode === "cup";

  const byPyi =
    isPyi && mode === "stock";

  const fractionalStock =
    byPyi && fractionalPyi;

  const modeSupported =
    mode === "stock" ||
    byKyattha ||
    byCup;

  /* ======================================
     STOCK LIMIT
  ====================================== */

  const availableMinor =
    toQuantityMinor(availableStock);

  const safeAvailableMinor =
    Number.isSafeInteger(availableMinor) &&
    availableMinor >= 0
      ? availableMinor
      : 0;

  const quantityPerCupMinor =
    cupEnabled
      ? QUANTITY_SCALE / cupsPerPyi!
      : 0;

  function getMinimum(next: SaleUnit) {
    if (next === "kyattha") {
      return MIN_KYATTHA;
    }

    if (next === "cup") {
      return 1;
    }

    if (fractionalPyi) {
      return 1 / QUANTITY_SCALE;
    }

    return 1;
  }

  function getMaximum(next: SaleUnit) {
    if (next === "kyattha") {
      return Math.floor(
        safeAvailableMinor /
          (
            QUANTITY_SCALE /
            KYATTHA_PER_VISS
          )
      );
    }

    if (next === "cup") {
      return quantityPerCupMinor > 0
        ? Math.floor(
            safeAvailableMinor /
              quantityPerCupMinor
          )
        : 0;
    }

    if (fractionalPyi) {
      return fromQuantityMinor(
        safeAvailableMinor
      );
    }

    return Math.floor(
      safeAvailableMinor /
        QUANTITY_SCALE
    );
  }

  const minimum = getMinimum(mode);

  const maximum = getMaximum(mode);

  const quantityStep =
    byKyattha
      ? KYATTHA_STEP
      : fractionalStock
        ? PYI_STEP
        : 1;

  const unitLabel = getSaleUnitLabel(
    mode,
    product.unit
  );

  /* ======================================
     INITIAL QUANTITY
  ====================================== */

  const [quantity, setQuantity] =
    useState(() => {
      if (initialQuantity !== undefined) {
        if (mode === "kyattha") {
          return String(
            initialQuantity *
              KYATTHA_PER_VISS
          );
        }

        if (mode === "cup") {
          const cups = toRiceCups(
            initialQuantity,
            cupsPerPyi
          );

          return Number.isSafeInteger(cups)
            ? String(cups)
            : "";
        }

        return String(initialQuantity);
      }

      if (mode === "kyattha") {
        return String(MIN_KYATTHA);
      }

      if (mode === "cup") {
        return "1";
      }

      if (fractionalPyi) {
        return maximum >= 1
          ? "1"
          : maximum >= minimum
            ? String(maximum)
            : "";
      }

      return "1";
    });

  /* ======================================
     PRICE EDIT POLICY

     Preserve existing price editing UI.
     Pyi uses proportional original pricing.
  ====================================== */

  const priceEditable = !isPyi;

  const totalPriceMode = byKyattha;

  /* ======================================
     ORIGINAL QUANTITY
  ====================================== */

  const initialStockQty =
    initialQuantity ??
    toStockQuantity(
      Number(quantity),
      mode,
      cupsPerPyi
    );

  const [amount, setAmount] =
    useState(() => {
      if (!priceEditable) {
        return String(product.price);
      }

      const effectivePrice =
        initialPrice ?? product.price;

      const initialTotal =
        initialCustomLineTotal ??
        calculateStockPrice(
          effectivePrice,
          initialStockQty
        );

      if (totalPriceMode) {
        return Number.isFinite(initialTotal)
          ? String(initialTotal)
          : "";
      }

      if (
        initialCustomLineTotal !== undefined &&
        initialStockQty > 0
      ) {
        return String(
          moneyFromMinor(
            moneyToMinor(
              initialCustomLineTotal /
                initialStockQty
            )
          )
        );
      }

      return String(effectivePrice);
    });

  const [priceEdited, setPriceEdited] =
    useState(
      priceEditable &&
        (
          initialCustomLineTotal !== undefined ||
          (
            initialPrice !== undefined &&
            moneyToMinor(initialPrice) !==
              originalMinor
          )
        )
    );

  /* ======================================
     QUANTITY VALIDATION
  ====================================== */

  const quantityNumber = Number(quantity);

  const quantityFormatValid =
    /^\d+(?:\.\d{1,3})?$/.test(
      quantity.trim()
    );

  const actualQuantity = toStockQuantity(
    quantityNumber,
    mode,
    cupsPerPyi
  );

  const actualQuantityMinor =
    toQuantityMinor(actualQuantity);

  const validQuantity =
    modeSupported &&
    quantityFormatValid &&
    Number.isFinite(quantityNumber) &&
    quantityNumber >= minimum &&
    quantityNumber <= maximum &&
    Number.isSafeInteger(actualQuantityMinor) &&
    actualQuantityMinor <= safeAvailableMinor &&
    validateSaleSelection(
      {
        saleUnit: mode,

        saleQuantity: quantityNumber,

        stockQuantity: actualQuantity,
      },
      product.unit,
      policy
    );

  /* ======================================
     ORIGINAL LINE TOTAL
  ====================================== */

  const originalTotal =
    validQuantity
      ? calculateStockPrice(
          product.price,
          actualQuantity
        )
      : NaN;

  const originalTotalMinor =
    moneyToMinor(originalTotal);

  /* ======================================
     CUSTOM PRICE VALIDATION
  ====================================== */

  const amountNumber = Number(amount);

  const amountMinor =
    moneyToMinor(amountNumber);

  const validAmount =
    !priceEditable ||
    (
      /^\d+(?:\.\d{1,2})?$/.test(
        amount.trim()
      ) &&
      Number.isFinite(amountNumber) &&
      amountNumber > 0 &&
      Number.isSafeInteger(amountMinor) &&
      moneyFromMinor(amountMinor) ===
        amountNumber
    );

  /* ======================================
     ACTUAL LINE TOTAL
  ====================================== */

  let total = 0;

  if (validQuantity && validAmount) {
    if (!priceEditable || !priceEdited) {
      total = originalTotal;
    } else if (totalPriceMode) {
      total = moneyFromMinor(amountMinor);
    } else {
      total = calculateStockPrice(
        amountNumber,
        actualQuantity
      );
    }
  }

  const totalMinor =
    moneyToMinor(total);

  const difference =
    Number.isSafeInteger(totalMinor) &&
    Number.isSafeInteger(originalTotalMinor)
      ? moneyFromMinor(
          totalMinor -
            originalTotalMinor
        )
      : NaN;

  const validTotal =
    Number.isSafeInteger(totalMinor) &&
    totalMinor > 0;

  const canConfirm =
    product.available &&
    validQuantity &&
    validAmount &&
    validTotal &&
    Number.isSafeInteger(originalTotalMinor) &&
    originalTotalMinor >= 0;

  /* ======================================
     REMAINING STOCK
  ====================================== */

  const remainingStock =
    validQuantity
      ? fromQuantityMinor(
          safeAvailableMinor -
            actualQuantityMinor
        )
      : fromQuantityMinor(
          safeAvailableMinor
        );

  /* ======================================
     QUICK QUANTITIES
  ====================================== */

  const quickQuantities = byKyattha
    ? QUICK_QUANTITIES
    : byCup
      ? QUICK_CUP_QUANTITIES
      : fractionalStock
        ? QUICK_PYI_QUANTITIES
        : [1, 2, 3, 5, 10, 15, 20, 50];

  /* ======================================
     UPDATE QUANTITY
  ====================================== */

  function updateQuantity(value: string) {
    setQuantity(value);

    if (
      totalPriceMode &&
      !priceEdited
    ) {
      const q = Number(value);

      const stockQty = toStockQuantity(
        q,
        mode,
        cupsPerPyi
      );

      const nextTotal =
        calculateStockPrice(
          product.price,
          stockQty
        );

      setAmount(
        value.trim() &&
          Number.isFinite(nextTotal)
          ? String(nextTotal)
          : ""
      );
    }
  }

  /* ======================================
     SWITCH SALE UNIT
  ====================================== */

  function switchMode(next: SaleUnit) {
    if (next === mode) {
      return;
    }

    if (
      next === "kyattha" &&
      !isViss
    ) {
      return;
    }

    if (
      next === "cup" &&
      !cupEnabled
    ) {
      return;
    }

    const nextMinimum =
      getMinimum(next);

    const nextMaximum =
      getMaximum(next);

    if (nextMaximum < nextMinimum) {
      return;
    }

    let nextQuantity = "";

    if (validQuantity) {
      // Keep the original stock quantity
      // when switching units.

      if (next === "kyattha") {
        const kyattha =
          actualQuantityMinor /
          (
            QUANTITY_SCALE /
              KYATTHA_PER_VISS
          );

        if (
          Number.isSafeInteger(kyattha) &&
          kyattha >= nextMinimum &&
          kyattha <= nextMaximum
        ) {
          nextQuantity = String(kyattha);
        }
      } else if (next === "cup") {
        const cups = toRiceCups(
          actualQuantity,
          cupsPerPyi
        );

        if (
          Number.isSafeInteger(cups) &&
          cups >= nextMinimum &&
          cups <= nextMaximum
        ) {
          nextQuantity = String(cups);
        }
      } else {
        if (
          (
            fractionalPyi ||
            Number.isSafeInteger(
              actualQuantity
            )
          ) &&
          actualQuantity >= nextMinimum &&
          actualQuantity <= nextMaximum
        ) {
          nextQuantity =
            String(actualQuantity);
        }
      }
    }

    setMode(next);

    setQuantity(nextQuantity);

    setPriceEdited(false);

    if (next === "kyattha") {
      const nextTotal =
        calculateStockPrice(
          product.price,
          toStockQuantity(
            Number(nextQuantity),
            next
          )
        );

      setAmount(
        nextQuantity &&
          Number.isFinite(nextTotal)
          ? String(nextTotal)
          : ""
      );
    } else {
      setAmount(String(product.price));
    }
  }

  /* ======================================
     INCREMENT / DECREMENT
  ====================================== */

  function changeQuantity(delta: number) {
    if (maximum < minimum) {
      return;
    }

    if (!validQuantity) {
      const defaultQuantity =
        Math.min(
          maximum,
          fractionalStock
            ? PYI_STEP
            : minimum
        );

      updateQuantity(
        String(defaultQuantity)
      );

      return;
    }

    if (fractionalStock) {
      const currentMinor =
        toQuantityMinor(quantityNumber);

      const deltaMinor =
        Math.round(
          delta * QUANTITY_SCALE
        );

      const minimumMinor =
        toQuantityMinor(minimum);

      const maximumMinor =
        toQuantityMinor(maximum);

      const nextMinor = Math.min(
        maximumMinor,
        Math.max(
          minimumMinor,
          currentMinor + deltaMinor
        )
      );

      updateQuantity(
        String(
          fromQuantityMinor(nextMinor)
        )
      );

      return;
    }

    const nextQuantity = Math.min(
      maximum,
      Math.max(
        minimum,
        quantityNumber + delta
      )
    );

    updateQuantity(
      String(nextQuantity)
    );
  }

  /* ======================================
     RESET PRICE
  ====================================== */

  function resetPrice() {
    setPriceEdited(false);

    if (totalPriceMode) {
      setAmount(
        validQuantity &&
          Number.isFinite(originalTotal)
          ? String(originalTotal)
          : ""
      );

      return;
    }

    setAmount(
      String(product.price)
    );
  }

  /* ======================================
     CONFIRM PRODUCT SALE
  ====================================== */

  function handleConfirm() {
    if (!canConfirm) {
      return;
    }

    onConfirm(
      actualQuantity,
      {
        saleUnit: mode,

        saleQuantity: quantityNumber,

        customLineTotal:
          priceEditable &&
          totalMinor !== originalTotalMinor
            ? total
            : undefined,
      }
    );
  }

  /* ======================================
     DESIGN
  ====================================== */

  const inputClass = `
    h-14 w-full min-w-0
    rounded-xl
    border border-neutral-200
    bg-white px-4
    text-xl font-bold
    tabular-nums outline-none
    transition-all
    focus:border-blue-500
    focus:ring-2 focus:ring-blue-500/20
    dark:border-white/10
    dark:bg-neutral-900
    dark:text-white
    read-only:bg-neutral-100
    dark:read-only:bg-white/5
  `;

  const touchButton =
    "flex min-h-14 items-center " +
    "justify-center rounded-xl " +
    "bg-blue-500/10 text-blue-600 " +
    "active:scale-95 disabled:opacity-30 " +
    "dark:text-blue-400";

  const pane =
    "min-w-0 space-y-3 rounded-xl " +
    "bg-neutral-50 p-3 " +
    "ring-1 ring-neutral-200/70 " +
    "dark:bg-white/5 dark:ring-white/10 " +
    "sm:p-4";

  const modeOptions: {
    value: SaleUnit;
    label: string;
  }[] = isViss
    ? [
        {
          value: "stock",
          label: "ပိဿာ",
        },
        {
          value: "kyattha",
          label: "ကျပ်သား",
        },
      ]
    : cupEnabled
      ? [
          {
            value: "stock",
            label: "ပြည်",
          },
          {
            value: "cup",
            label: "နို့ဆီဘူး",
          },
        ]
      : [];

  /* ======================================
     RENDER
  ====================================== */

  return (
    <div
      className="
        fixed inset-0 z-50
        flex items-center justify-center
        overflow-hidden
        bg-black/60 p-2
        backdrop-blur-sm sm:p-4
      "
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="sale-dialog-title"
        className="
          flex max-h-[calc(100dvh-1rem)]
          w-full max-w-[960px] min-w-0
          flex-col overflow-hidden
          rounded-2xl bg-white
          text-neutral-900
          ring-1 ring-blue-500/30
          shadow-[0_0_26px_rgba(59,130,246,0.35)]
          dark:bg-neutral-950
          dark:text-neutral-100
          sm:max-h-[calc(100dvh-2rem)]
        "
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            onClose();
          }
        }}
      >
        {/* =================================
            HEADER
        ================================= */}

        <header
          className="
            flex shrink-0 items-center gap-3
            border-b border-neutral-200/70
            p-3 dark:border-white/10 sm:px-5
          "
        >
          <div
            className="
              flex size-14 shrink-0
              items-center justify-center
              overflow-hidden rounded-xl
              bg-blue-500/5 sm:size-16
            "
          >
            {product.image ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={product.image}
                alt=""
                className="
                  h-full w-full object-contain
                "
              />
            ) : (
              <Package
                size={30}
                className="text-blue-500/60"
              />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-xs text-neutral-500">
              {initialQuantity !== undefined
                ? "Edit Product Sale"
                : "Product Sale"}
            </p>

            <h2
              id="sale-dialog-title"
              className="truncate text-base font-bold"
              title={product.name}
            >
              {product.name}
            </h2>

            <div
              className="
                mt-1 flex flex-wrap
                gap-x-3 gap-y-1 text-xs
              "
            >
              <span className="text-neutral-500">
                {product.sku || "—"}
              </span>

              <span
                className="
                  font-semibold text-blue-600
                  dark:text-blue-400
                "
              >
                {formatMoney(product.price)}
                {" / "}
                {product.unit || "Unit"}
              </span>

              <span
                className={
                  maximum >= minimum
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-red-500"
                }
              >
                လက်ကျန်:{" "}
                {formatQuantity(availableStock)}
                {" "}
                {product.unit}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className={`${touchButton} size-14 shrink-0`}
          >
            <X size={22} />
          </button>
        </header>

        {/* =================================
            SCROLLABLE CONTENT
        ================================= */}

        <div
          className="
            min-h-0 flex-1
            overflow-y-auto
            overscroll-contain
            p-3 sm:p-4
          "
        >
          {/* Unit mode selector */}

          {modeOptions.length > 0 && (
            <div
              className="
                mb-3 grid grid-cols-2 gap-2
                rounded-xl bg-neutral-100 p-1
                dark:bg-white/5
              "
            >
              {modeOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={
                    mode === option.value
                  }
                  disabled={
                    getMaximum(option.value) <
                    getMinimum(option.value)
                  }
                  onClick={() =>
                    switchMode(option.value)
                  }
                  className={`
                    min-h-12 rounded-lg
                    font-semibold
                    disabled:opacity-30
                    ${
                      mode === option.value
                        ? "bg-blue-600 text-white"
                        : "text-neutral-600 dark:text-neutral-300"
                    }
                  `}
                >
                  {option.label}
                </button>
              ))}
            </div>
          )}

          {/* Backend capability message */}

          {isPyi && !fractionalPyi && (
            <div
              className="
                mb-3 flex items-start gap-2
                rounded-xl bg-amber-500/10 p-3
                text-xs text-amber-700
                dark:text-amber-300
              "
            >
              <AlertCircle
                size={17}
                className="shrink-0"
              />

              <p>
                လက်ရှိ Backend တွင် ပြည်ယူနစ်
                ဒသမအရောင်းစနစ် အတည်မပြုရသေးပါ။
                ပြည်အပြည့်ဖြင့်သာ ရောင်းချနိုင်ပါသည်။
              </p>
            </div>
          )}

          {!modeSupported && (
            <div
              role="alert"
              className="
                mb-3 rounded-xl bg-red-500/10
                p-3 text-sm text-red-500
              "
            >
              ရွေးချယ်ထားသော ရောင်းယူနစ်ကို
              လက်ရှိ Backend မှ မထောက်ပံ့ပါ။
              Cart ကို ပြန်လည်စစ်ဆေးပါ။
            </div>
          )}

          {/* =================================
              TWO COLUMN TABLET LAYOUT
          ================================= */}

          <div
            className="
              grid items-start gap-3
              sm:gap-4 md:grid-cols-2
            "
          >
            {/* =================================
                QUANTITY PANEL
            ================================= */}

            <section className={pane}>
              <div
                className="
                  flex flex-wrap items-center
                  justify-between gap-2
                "
              >
                <label
                  htmlFor="sale-quantity"
                  className="text-sm font-semibold"
                >
                  ရောင်းချမည့် အရေအတွက်
                </label>

                <span
                  className="
                    rounded-md bg-blue-500/10
                    px-2 py-1 text-xs font-semibold
                    text-blue-600 dark:text-blue-400
                  "
                >
                  {unitLabel}
                </span>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={
                    !modeSupported ||
                    maximum < minimum ||
                    (
                      validQuantity &&
                      quantityNumber <= minimum
                    )
                  }
                  onClick={() =>
                    changeQuantity(-quantityStep)
                  }
                  className={`${touchButton} size-14 shrink-0`}
                >
                  <Minus size={23} />
                </button>

                <input
                  id="sale-quantity"
                  type="number"
                  inputMode={
                    fractionalStock
                      ? "decimal"
                      : "numeric"
                  }
                  min={minimum}
                  max={maximum}
                  step={
                    fractionalStock
                      ? "0.001"
                      : 1
                  }
                  value={quantity}
                  disabled={!modeSupported}
                  onChange={(event) =>
                    updateQuantity(
                      event.target.value
                    )
                  }
                  className={`${inputClass} text-center`}
                />

                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={
                    !modeSupported ||
                    maximum < minimum ||
                    (
                      validQuantity &&
                      quantityNumber >= maximum
                    )
                  }
                  onClick={() =>
                    changeQuantity(quantityStep)
                  }
                  className={`${touchButton} size-14 shrink-0`}
                >
                  <Plus size={23} />
                </button>
              </div>

              {/* Quick quantity buttons */}

              <div className="grid grid-cols-4 gap-2">
                {quickQuantities.map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={
                      quantityNumber === value
                    }
                    disabled={
                      !modeSupported ||
                      value > maximum ||
                      value < minimum
                    }
                    onClick={() =>
                      updateQuantity(String(value))
                    }
                    className={`
                      min-h-14 rounded-lg
                      px-1 text-sm font-semibold
                      tabular-nums touch-manipulation
                      active:scale-95
                      disabled:opacity-25
                      ${
                        quantityNumber === value
                          ? "bg-blue-600 text-white shadow-[0_0_12px_rgba(59,130,246,0.35)]"
                          : "bg-white ring-1 ring-neutral-200 dark:bg-white/5 dark:ring-white/10"
                      }
                    `}
                  >
                    {quickQuantityLabel(
                      value,
                      isPyi,
                      mode
                    )}
                  </button>
                ))}
              </div>

              <p className="text-xs text-neutral-500">
                အနည်းဆုံး{" "}
                {formatQuantity(minimum)}
                {" "}
                {unitLabel}
                {" · "}
                အများဆုံး{" "}
                {formatQuantity(maximum)}
                {" "}
                {unitLabel}
              </p>

              {!validQuantity && (
                <p
                  role="alert"
                  className="
                    flex items-center gap-2
                    text-xs text-red-500
                  "
                >
                  <AlertCircle
                    size={16}
                    className="shrink-0"
                  />

                  {quantityNumber > maximum
                    ? "ပစ္စည်းလက်ကျန် မလုံလောက်ပါ။"
                    : "မှန်ကန်သော အရေအတွက် ထည့်ပါ။"}
                </p>
              )}

              {/* Rice conversion information */}

              {isPyi && (
                <div
                  className="
                    space-y-2 rounded-xl
                    bg-blue-500/5 p-3
                    text-xs
                    dark:bg-blue-500/10
                  "
                >
                  {cupEnabled && (
                    <div
                      className="
                        flex justify-between gap-2
                      "
                    >
                      <span className="text-neutral-500">
                        ယူနစ်ပြောင်းလဲမှု
                      </span>

                      <span className="font-semibold">
                        1 ပြည် = {cupsPerPyi} ဘူး
                      </span>
                    </div>
                  )}

                  <div
                    className="
                      flex justify-between gap-2
                    "
                  >
                    <span className="text-neutral-500">
                      Stock နုတ်ယူမှု
                    </span>

                    <span
                      className="
                        font-semibold text-blue-600
                        dark:text-blue-400
                      "
                    >
                      {validQuantity
                        ? formatQuantity(actualQuantity)
                        : "—"}
                      {" "}ပြည်
                    </span>
                  </div>

                  <div
                    className="
                      flex justify-between gap-2
                    "
                  >
                    <span className="text-neutral-500">
                      ရောင်းပြီးလက်ကျန်
                    </span>

                    <span
                      className="
                        font-semibold text-emerald-600
                        dark:text-emerald-400
                      "
                    >
                      {formatQuantity(remainingStock)}
                      {" "}ပြည်
                    </span>
                  </div>
                </div>
              )}
            </section>

            {/* =================================
                PRICE PANEL
            ================================= */}

            <section className={pane}>
              <div
                className="
                  flex flex-wrap items-center
                  justify-between gap-2
                "
              >
                <label
                  htmlFor="selling-amount"
                  className="
                    flex items-center gap-2
                    text-sm font-semibold
                  "
                >
                  {priceEditable ? (
                    <Pencil
                      size={16}
                      className="text-blue-500"
                    />
                  ) : (
                    <LockKeyhole
                      size={16}
                      className="text-blue-500"
                    />
                  )}

                  {totalPriceMode
                    ? "စုစုပေါင်းရောင်းဈေး"
                    : isPyi
                      ? "တစ်ပြည် ရောင်းဈေး"
                      : "တစ်ယူနစ်ရောင်းဈေး"}
                </label>

                {priceEditable && (
                  <button
                    type="button"
                    onClick={resetPrice}
                    className={`
                      ${touchButton}
                      gap-1.5 px-3
                      text-xs font-semibold
                    `}
                  >
                    <RotateCcw size={14} />

                    မူလဈေး
                  </button>
                )}
              </div>

              <div className="relative">
                <input
                  id="selling-amount"
                  type="text"
                  inputMode={currency.currencyDecimalDigits ? "decimal" : "numeric"}
                  readOnly={!priceEditable}
                  value={
                    priceEditable
                      ? amount
                      : String(product.price)
                  }
                  onChange={(event) => {
                    if (!priceEditable || !isMoneyEditingValue(event.target.value, currency)) {
                      return;
                    }

                    setAmount(
                      event.target.value
                    );

                    setPriceEdited(true);
                  }}
                  className={`
                    ${inputClass}
                    pr-16 text-right
                    [appearance:textfield]
                    [&::-webkit-inner-spin-button]:appearance-none
                  `}
                />

                <span
                  className="
                    pointer-events-none
                    absolute right-4 top-1/2
                    -translate-y-1/2
                    text-sm text-neutral-500
                  "
                >
                  {currency.currencySymbol}
                </span>
              </div>

              <div
                className="
                  flex justify-between gap-2 text-xs
                "
              >
                <span className="text-neutral-500">
                  မူလရောင်းဈေး /{" "}
                  {product.unit || "Unit"}
                </span>

                <span className="font-semibold">
                  {formatMoney(product.price)}

                </span>
              </div>

              {validQuantity &&
                Number.isFinite(originalTotal) && (
                  <div
                    className="
                      flex justify-between gap-2 text-xs
                    "
                  >
                    <span className="text-neutral-500">
                      မူလဈေးဖြင့် ရောင်းရငွေ
                    </span>

                    <span>
                      {formatMoney(originalTotal)}

                    </span>
                  </div>
                )}

              {validQuantity &&
                validAmount &&
                Number.isFinite(difference) &&
                difference !== 0 && (
                  <div
                    className="
                      flex justify-between gap-2 text-xs
                    "
                  >
                    <span className="text-neutral-500">
                      ဈေးနှုန်းကွာခြားချက်
                    </span>

                    <span
                      className={
                        difference > 0
                          ? "font-semibold text-emerald-600"
                          : "font-semibold text-red-500"
                      }
                    >
                      {difference > 0 ? "+" : ""}

                      {formatMoney(difference)}


                    </span>
                  </div>
                )}

              {byKyattha && priceEdited && (
                <p className="text-xs text-neutral-500">
                  အရေအတွက် ပြောင်းလဲသော်လည်း
                  စိတ်ကြိုက်စုစုပေါင်းဈေး မပြောင်းပါ။
                  မူလဈေးကို နှိပ်၍ ပြန်တွက်နိုင်ပါသည်။
                </p>
              )}

              {!priceEditable && (
                <p className="text-xs text-neutral-500">
                  ပြည်ယူနစ်ရောင်းချမှုကို မူလရောင်းဈေးဖြင့်
                  အလိုအလျောက် တွက်ချက်ပေးပါသည်။
                </p>
              )}

              {!validAmount && (
                <p
                  role="alert"
                  className="text-xs text-red-500"
                >
                  မှန်ကန်သော ရောင်းဈေး ထည့်ပါ။
                </p>
              )}

              {/* Total amount */}

              <div
                className="
                  space-y-2 rounded-xl
                  bg-blue-500/5 p-3
                  dark:bg-blue-500/10
                "
              >
                <div
                  className="
                    flex justify-between gap-2 text-xs
                  "
                >
                  <span className="text-neutral-500">
                    အရေအတွက်
                  </span>

                  <span className="font-semibold">
                    {validQuantity
                      ? formatQuantity(quantityNumber)
                      : "0"}

                    {" "}{unitLabel}
                  </span>
                </div>

                {byCup && validQuantity && (
                  <div
                    className="
                      flex justify-between gap-2 text-xs
                    "
                  >
                    <span className="text-neutral-500">
                      မူလ Stock ယူနစ်
                    </span>

                    <span className="font-semibold">
                      {formatQuantity(actualQuantity)}
                      {" "}ပြည်
                    </span>
                  </div>
                )}

                <div
                  className="
                    border-t border-blue-500/15 pt-2
                  "
                >
                  <p className="text-xs text-neutral-500">
                    စုစုပေါင်း ရောင်းရငွေ
                  </p>

                  <p
                    aria-live="polite"
                    className="
                      mt-1 break-all text-right
                      text-3xl font-bold tabular-nums
                      text-blue-600 dark:text-blue-400
                    "
                  >
                    {Number.isFinite(total)
                      ? formatMoney(total)
                      : "—"}

                    {" "}

                  </p>
                </div>
              </div>
            </section>
          </div>
        </div>

        {/* =================================
            FIXED FOOTER
        ================================= */}

        <footer
          className="
            grid shrink-0
            grid-cols-[1fr_2fr] gap-2
            border-t border-neutral-200/70
            bg-white p-3
            pb-[max(0.75rem,env(safe-area-inset-bottom))]
            dark:border-white/10
            dark:bg-neutral-950
            sm:px-4
          "
        >
          <button
            type="button"
            onClick={onClose}
            className="
              min-h-14 touch-manipulation
              rounded-xl bg-neutral-100
              px-2 text-sm font-semibold
              dark:bg-white/10
            "
          >
            ပယ်ဖျက်မည်
          </button>

          <button
            type="button"
            disabled={!canConfirm}
            onClick={handleConfirm}
            className="
              flex min-h-14 touch-manipulation
              items-center justify-center gap-2
              rounded-xl bg-blue-600 px-2
              text-sm font-semibold text-white
              shadow-[0_0_20px_rgba(59,130,246,0.25)]
              active:scale-[0.98]
              disabled:cursor-not-allowed
              disabled:opacity-40
              disabled:shadow-none
            "
          >
            {initialQuantity !== undefined ? (
              <CheckCircle2 size={20} />
            ) : (
              <ShoppingCart size={20} />
            )}

            {initialQuantity !== undefined
              ? "ပြင်ဆင်မှု သိမ်းမည်"
              : "Cart ထဲသို့ ထည့်မည်"}
          </button>
        </footer>
      </section>
    </div>
  );
}
