"use client";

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
} from "lucide-react";

import {
    type POSProduct,
    type SaleUnit,
    formatMoney,
    moneyToMinor,
    moneyFromMinor,
} from "@/lib/pos/types";

import {
    isVissUnit,
    MIN_KYATTHA,
    validStockQuantity,
} from "@/lib/pos/sale-weight";

export type ProductSaleSelection = {
    saleUnit: SaleUnit;
    saleQuantity: number;
    customLineTotal?: number;
};

type Props = {
    product: POSProduct;
    availableStock: number;
    initialQuantity?: number;
    initialPrice?: number; // Legacy effective unit price for existing edits
    initialCustomLineTotal?: number;
    initialSaleUnit?: SaleUnit;
    onClose: () => void;
    onConfirm: (
        quantity: number,
        selection: ProductSaleSelection
    ) => void;
};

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
    const isViss = isVissUnit(product.unit);
    const originalMinor = moneyToMinor(product.price);
    const [mode, setMode] = useState<"viss" | "kyattha">(() => {
        if (!isViss) return "viss";
        if (initialQuantity !== undefined && !Number.isInteger(initialQuantity)) return "kyattha";
        if (initialSaleUnit) return initialSaleUnit === "kyattha" ? "kyattha" : "viss";
        return initialQuantity !== undefined ? "viss" : "kyattha";
    });
    const byKyattha = isViss && mode === "kyattha";
    const minimum = byKyattha ? MIN_KYATTHA : 1;
    const maximum = Math.max(0, Math.floor(availableStock * (byKyattha ? 100 : 1) + 0.000001));
    const unitLabel = byKyattha ? "ကျပ်သား" : isViss ? "ပိဿာ" : product.unit || "Unit";
    const initialStockQty = initialQuantity ?? (byKyattha ? MIN_KYATTHA / 100 : 1);
    const [quantity, setQuantity] = useState(String(byKyattha
        ? Math.round(initialStockQty * 100) : initialStockQty));
    const [amount, setAmount] = useState(() => {
        const initialTotal = initialCustomLineTotal ?? moneyFromMinor(Math.round(
            moneyToMinor(initialPrice ?? product.price) * initialStockQty
        ));
        return String(byKyattha ? initialTotal : moneyFromMinor(moneyToMinor(initialTotal / initialStockQty)));
    });
    const [priceEdited, setPriceEdited] = useState(() => initialCustomLineTotal !== undefined ||
        (initialPrice !== undefined && moneyToMinor(initialPrice) !== originalMinor));
    const quantityNumber = Number(quantity);
    const actualQuantity = byKyattha ? quantityNumber / 100 : quantityNumber;
    const validQuantity = quantity.trim() !== "" && Number.isSafeInteger(quantityNumber) &&
        quantityNumber >= minimum && quantityNumber <= maximum && validStockQuantity(actualQuantity);
    const amountNumber = Number(amount);
    const amountMinor = moneyToMinor(amountNumber);
    const validAmount = amount.trim() !== "" && Number.isFinite(amountNumber) && amountNumber > 0 &&
        Number.isSafeInteger(amountMinor) && Math.abs(moneyFromMinor(amountMinor) - amountNumber) < 0.000001;
    const originalRaw = originalMinor * quantityNumber;
    const originalTotalMinor = validQuantity && Number.isSafeInteger(originalRaw)
        ? Math.round(originalRaw / (byKyattha ? 100 : 1)) : NaN;
    const totalMinor = validQuantity && validAmount
        ? (byKyattha ? amountMinor : amountMinor * quantityNumber) : 0;
    const total = moneyFromMinor(totalMinor);
    const difference = moneyFromMinor(totalMinor - originalTotalMinor);
    const canConfirm = product.available && validQuantity && validAmount &&
        Number.isSafeInteger(originalTotalMinor) && originalTotalMinor >= 0 &&
        Number.isSafeInteger(totalMinor) && totalMinor > 0;
    const quickQuantities = byKyattha ? [5, 10, 15, 20, 25, 50, 75, 100] : [1, 2, 3, 5, 10, 15, 20, 50];
    function updateQuantity(value: string) {
        setQuantity(value);
        // A manually entered Kyattha total stays fixed until edited or reset.
        if (byKyattha && !priceEdited) {
            const q = Number(value);
            setAmount(value.trim() && Number.isFinite(q)
                ? String(moneyFromMinor(Math.round(originalMinor * q / 100))) : "");
        }
    }
    function switchMode(next: "viss" | "kyattha") {
        if (next === mode || !isViss) return;
        const q = next === "kyattha" ? MIN_KYATTHA : 1;
        if (availableStock < q / (next === "kyattha" ? 100 : 1)) return;
        setMode(next);
        setQuantity(String(q));
        setPriceEdited(false);
        setAmount(String(moneyFromMinor(Math.round(originalMinor * (next === "kyattha" ? q / 100 : 1)))));
    }
    function changeQuantity(delta: number) {
        if (maximum < minimum) return;
        const current = Number.isSafeInteger(quantityNumber) ? quantityNumber : minimum;
        updateQuantity(String(Math.min(maximum, Math.max(minimum, current + delta))));
    }
    function resetPrice() {
        setPriceEdited(false);
        setAmount(byKyattha && !validQuantity ? "" : String(moneyFromMinor(byKyattha ? originalTotalMinor : originalMinor)));
    }
    function handleConfirm() {
        if (!canConfirm) return;
        onConfirm(actualQuantity, {
            saleUnit: byKyattha ? "kyattha" : "stock",
            saleQuantity: quantityNumber,
            customLineTotal: totalMinor !== originalTotalMinor ? total : undefined,
        });
    }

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
  `;

    const touchButton = "flex min-h-14 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 active:scale-95 disabled:opacity-30 dark:text-blue-400";
    const pane = "min-w-0 space-y-3 rounded-xl bg-neutral-50 p-3 ring-1 ring-neutral-200/70 dark:bg-white/5 dark:ring-white/10 sm:p-4";

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-black/60 p-2 backdrop-blur-sm sm:p-4">
            <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="sale-dialog-title"
                className="flex max-h-[calc(100dvh-1rem)] w-full max-w-[960px] min-w-0 flex-col overflow-hidden rounded-2xl bg-white text-neutral-900 ring-1 ring-blue-500/30 shadow-[0_0_26px_rgba(59,130,246,0.35)] dark:bg-neutral-950 dark:text-neutral-100 sm:max-h-[calc(100dvh-2rem)]"
                onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}
            >
                <header className="flex shrink-0 items-center gap-3 border-b border-neutral-200/70 p-3 dark:border-white/10 sm:px-5">
                    <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-blue-500/5 sm:size-16">
                        {product.image ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img src={product.image} alt="" className="h-full w-full object-contain" />
                        ) : <Package size={30} className="text-blue-500/60" />}
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="text-xs text-neutral-500">{initialQuantity !== undefined ? "Edit Product Sale" : "Product Sale"}</p>
                        <h2 id="sale-dialog-title" className="truncate text-base font-bold" title={product.name}>{product.name}</h2>
                        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                            <span className="text-neutral-500">{product.sku || "—"}</span>
                            <span className="font-semibold text-blue-600 dark:text-blue-400">{formatMoney(product.price)} / {product.unit || "Unit"}</span>
                            <span className={maximum >= minimum ? "text-emerald-600 dark:text-emerald-400" : "text-red-500"}>လက်ကျန်: {formatMoney(availableStock)} {product.unit}</span>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Close dialog" className={`${touchButton} size-14 shrink-0`}><X size={22} /></button>
                </header>

                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4">
                    {isViss && <div className="mb-3 grid grid-cols-2 gap-2 rounded-xl bg-neutral-100 p-1 dark:bg-white/5">
                        {(["viss", "kyattha"] as const).map((value) => <button key={value} type="button" aria-pressed={mode === value} disabled={availableStock < (value === "kyattha" ? MIN_KYATTHA / 100 : 1)} onClick={() => switchMode(value)} className={`min-h-12 rounded-lg font-semibold disabled:opacity-30 ${mode === value ? "bg-blue-600 text-white" : "text-neutral-600 dark:text-neutral-300"}`}>{value === "viss" ? "ပိဿာ" : "ကျပ်သား"}</button>)}
                    </div>}
                    <div className="grid items-start gap-3 md:grid-cols-2 sm:gap-4">
                        <section className={pane}>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <label htmlFor="sale-quantity" className="text-sm font-semibold">ရောင်းချမည့် အရေအတွက်</label>
                                <span className="rounded-md bg-blue-500/10 px-2 py-1 text-xs font-semibold text-blue-600 dark:text-blue-400">{unitLabel}</span>
                            </div>
                            <div className="flex gap-2">
                                <button type="button" aria-label="Decrease quantity" disabled={maximum < minimum || quantityNumber <= minimum} onClick={() => changeQuantity(-minimum)} className={`${touchButton} size-14 shrink-0`}><Minus size={23} /></button>
                                <input id="sale-quantity" type="number" inputMode="numeric" min={minimum} max={maximum} step={1} value={quantity} onChange={(event) => updateQuantity(event.target.value)} className={`${inputClass} text-center`} />
                                <button type="button" aria-label="Increase quantity" disabled={maximum < minimum || quantityNumber >= maximum} onClick={() => changeQuantity(minimum)} className={`${touchButton} size-14 shrink-0`}><Plus size={23} /></button>
                            </div>
                            <div className="grid grid-cols-4 gap-2">
                                {quickQuantities.map((value) => (
                                    <button key={value} type="button" aria-pressed={quantityNumber === value} disabled={value > maximum || value < minimum} onClick={() => updateQuantity(String(value))} className={`min-h-14 rounded-lg text-base font-semibold tabular-nums touch-manipulation active:scale-95 disabled:opacity-25 ${quantityNumber === value ? "bg-blue-600 text-white shadow-[0_0_12px_rgba(59,130,246,0.35)]" : "bg-white ring-1 ring-neutral-200 dark:bg-white/5 dark:ring-white/10"}`}>
                                        {value}
                                    </button>
                                ))}
                            </div>
                            <p className="text-xs text-neutral-500">အနည်းဆုံး {minimum} {unitLabel} · အများဆုံး {formatMoney(maximum)} {unitLabel}</p>
                            {!validQuantity && <p role="alert" className="flex items-center gap-2 text-xs text-red-500"><AlertCircle size={16} className="shrink-0" />{quantityNumber > maximum ? "ပစ္စည်းလက်ကျန် မလုံလောက်ပါ။" : `အနည်းဆုံး ${minimum} ${unitLabel} နှင့် မှန်ကန်သော အရေအတွက် ထည့်ပါ။`}</p>}
                        </section>
                        <section className={pane}>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <label htmlFor="selling-amount" className="flex items-center gap-2 text-sm font-semibold"><Pencil size={16} className="text-blue-500" />{byKyattha ? "စုစုပေါင်းရောင်းဈေး" : "တစ်ယူနစ်ရောင်းဈေး"}</label>
                                <button type="button" onClick={resetPrice} className={`${touchButton} gap-1.5 px-3 text-xs font-semibold`}><RotateCcw size={14} />မူလဈေး</button>
                            </div>
                            <div className="relative">
                                <input id="selling-amount" type="number" inputMode="decimal" min="0.01" step="0.01" value={amount} onChange={(event) => { setAmount(event.target.value); setPriceEdited(true); }} className={`${inputClass} pr-16 text-right [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none`} />
                                <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-neutral-500">ကျပ်</span>
                            </div>
                            <div className="flex justify-between gap-2 text-xs"><span className="text-neutral-500">မူလရောင်းဈေး / {product.unit || "Unit"}</span><span className="font-semibold">{formatMoney(product.price)} ကျပ်</span></div>
                            {validQuantity && <div className="flex justify-between gap-2 text-xs"><span className="text-neutral-500">မူလဈေးဖြင့် ရောင်းရငွေ</span><span>{formatMoney(moneyFromMinor(originalTotalMinor))} ကျပ်</span></div>}
                            {validQuantity && validAmount && Number.isFinite(difference) && difference !== 0 && <div className="flex justify-between gap-2 text-xs"><span className="text-neutral-500">ဈေးနှုန်းကွာခြားချက်</span><span className={difference > 0 ? "font-semibold text-emerald-600" : "font-semibold text-red-500"}>{difference > 0 ? "+" : ""}{formatMoney(difference)} ကျပ်</span></div>}
                            {byKyattha && priceEdited && <p className="text-xs text-neutral-500">အရေအတွက် ပြောင်းလဲသော်လည်း စိတ်ကြိုက်စုစုပေါင်းဈေး မပြောင်းပါ။ မူလဈေးကို နှိပ်၍ ပြန်တွက်နိုင်ပါသည်။</p>}
                            {!validAmount && <p role="alert" className="text-xs text-red-500">မှန်ကန်သော ရောင်းဈေး ထည့်ပါ။</p>}
                            <div className="space-y-2 rounded-xl bg-blue-500/5 p-3 dark:bg-blue-500/10">
                                <div className="flex justify-between gap-2 text-xs"><span className="text-neutral-500">အရေအတွက်</span><span className="font-semibold">{validQuantity ? formatMoney(quantityNumber) : "0"} {unitLabel}</span></div>
                                <div className="border-t border-blue-500/15 pt-2"><p className="text-xs text-neutral-500">စုစုပေါင်း ရောင်းရငွေ</p><p aria-live="polite" className="mt-1 break-all text-right text-3xl font-bold tabular-nums text-blue-600 dark:text-blue-400">{formatMoney(total)} <span className="text-base">ကျပ်</span></p></div>
                            </div>
                        </section>


                    </div>


                </div>

                <footer className="grid shrink-0 grid-cols-[1fr_2fr] gap-2 border-t border-neutral-200/70 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-white/10 dark:bg-neutral-950 sm:px-4">
                    <button type="button" onClick={onClose} className="min-h-14 touch-manipulation rounded-xl bg-neutral-100 px-2 text-sm font-semibold dark:bg-white/10">ပယ်ဖျက်မည်</button>
                    <button type="button" disabled={!canConfirm} onClick={handleConfirm} className="flex min-h-14 touch-manipulation items-center justify-center gap-2 rounded-xl bg-blue-600 px-2 text-sm font-semibold text-white shadow-[0_0_20px_rgba(59,130,246,0.25)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none">
                        {initialQuantity !== undefined ? <CheckCircle2 size={20} /> : <ShoppingCart size={20} />}
                        {initialQuantity !== undefined ? "ပြင်ဆင်မှု သိမ်းမည်" : "Cart ထဲသို့ ထည့်မည်"}
                    </button>
                </footer>
            </section>
        </div>
    );
}
