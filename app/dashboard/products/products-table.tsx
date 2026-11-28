"use client";

import { useRef, useState, useTransition } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable, DataTableColumnHeader } from "@/components/ui/data-table";

export type ProductRow = {
  id: string;
  name: string;
  code: string;
  category: string;
  unit: string;
  barcode?: string;
  price: number;
  stock: number;
};

export type ImportResult = { ok: boolean; message: string };

const lowStockLimit = 5;
const number = new Intl.NumberFormat("en", { maximumFractionDigits: 3 });

export default function ProductsTable({ rows, importAction }: {
  rows: ProductRow[];
  importAction?: (form: FormData) => Promise<ImportResult>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState<ProductRow | null>(null);
  const importDialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<ProductRow | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function openImport(product: ProductRow) {
    setSelected(product);
    setError("");
    importDialog.current?.showModal();
  }

  function saveImport(form: FormData) {
    if (pending || !importAction) return;
    startTransition(async () => {
      setError("");
      try {
        const result = await importAction(form);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        window.location.replace("/dashboard/products?imported=1");
      } catch {
        setError("ရလဒ်ကို မရရှိပါ။ ထပ်မသိမ်းခင် Spring ပစ္စည်းစာရင်းကို စစ်ပါ။");
      }
    });
  }

  const columns: ColumnDef<ProductRow>[] = [
    {
      accessorKey: "name",
      header: ({ column }) => <DataTableColumnHeader column={column} title="ပစ္စည်းအမည်" />,
      cell: ({ row: { original } }) => (
        <div className="grid justify-items-start gap-1">
          <span className="font-semibold text-neutral-950 dark:text-neutral-50">{original.name}</span>
          <span className="inline-flex rounded-full border border-blue-500/25 bg-blue-50/60 px-2 py-0.5 text-xs text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
            {original.code}
          </span>
        </div>
      ),
      filterFn: ({ original }, _, value: string) => {
        const query = value.trim().toLowerCase();
        return [original.name, original.code, original.category, original.barcode ?? ""].some((text) => text.toLowerCase().includes(query));
      },
    },
    {
      accessorKey: "category",
      header: "အမျိုးအစား / ယူနစ်",
      cell: ({ row: { original } }) => (
        <div className="grid gap-0.5">
          <span>{original.category || "—"}</span>
          <span className="text-xs text-neutral-600 dark:text-neutral-400">{original.unit || "ယူနစ် မသတ်မှတ်ရသေးပါ"}</span>
        </div>
      ),
    },
    ...(!importAction ? [{ accessorKey: "barcode", header: "Barcode", cell: ({ row }: { row: { original: ProductRow } }) => row.original.barcode || "—" }] : []),
    {
      accessorKey: "price",
      header: ({ column }) => <DataTableColumnHeader column={column} title="ရောင်းဈေး" className="w-full justify-end whitespace-nowrap text-right" />,
      cell: ({ row }) => <span className="block text-right font-semibold tabular-nums text-blue-700 dark:text-blue-300">{number.format(row.original.price)} ကျပ်</span>,
    },
    {
      accessorKey: "stock",
      header: ({ column }) => <DataTableColumnHeader column={column} title="လက်ကျန်" className="w-full justify-end whitespace-nowrap text-right" />,
      cell: ({ row: { original } }) => {
        const status = original.stock <= 0
          ? { label: "လက်ကျန်ကုန်", color: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200" }
          : original.stock <= lowStockLimit
            ? { label: "လက်ကျန်နည်း", color: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200" }
            : null;
        return (
          <div className="grid justify-items-end gap-1 text-right">
            <span className="font-medium tabular-nums">{number.format(original.stock)}</span>
            {status && <span className={`rounded-full px-2 py-0.5 text-xs ${status.color}`}>{status.label}</span>}
          </div>
        );
      },
    },
    {
      id: "actions", header: () => <span className="block text-right">လုပ်ဆောင်ချက်</span>, enableHiding: false,
      cell: ({ row }) => (
        <div className="flex justify-end gap-2 whitespace-nowrap">
          <button type="button" onClick={() => { setView(row.original); dialog.current?.showModal(); }}
          aria-label={row.original.name + " အသေးစိတ်ကြည့်ရန်"}
          className="rounded-md border border-blue-200 px-2 py-1 text-xs font-medium text-blue-800 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-200 dark:hover:bg-blue-950">
            View
          </button>
          {importAction && <button type="button" onClick={() => openImport(row.original)}
            className="rounded-md bg-blue-600 px-2 py-1 text-xs font-medium text-white hover:bg-blue-700">
            စာရင်းသွင်းရန်
          </button>}
        </div>
      ),
    },
  ];

  return (
    <div className="[&_[data-slot=data-table]>div:last-child>p]:hidden [&_[data-slot=data-table]>div:last-child]:justify-end [&_div:has(>div>table)]:border-0 [&_thead]:bg-blue-100/85 dark:[&_thead]:bg-blue-950/85 [&_thead]:border-0 [&_thead]:backdrop-blur [&_th]:h-9 [&_th]:text-blue-950 dark:[&_th]:text-blue-100 [&_th]:px-2.5 [&_td]:px-2.5 [&_td]:py-2 [&_tbody_tr:nth-child(even)]:bg-blue-50/30 dark:[&_tbody_tr:nth-child(even)]:bg-blue-950/20 [&_table]:min-w-[38rem] [&_table]:text-[13px] [&_tbody_tr]:border-0 [&_tbody_tr:hover]:bg-blue-500/10 [&_input]:border-blue-200 dark:[&_input]:border-blue-900 [&_details>div]:bg-white dark:[&_details>div]:bg-neutral-900">
      <DataTable data={rows} columns={columns} getRowId={(row) => row.id}
        pageSize={10} searchKey="name" searchPlaceholder={importAction ? "အမည်၊ ကုဒ် သို့မဟုတ် အမျိုးအစားဖြင့် ရှာရန်" : "အမည်၊ ကုဒ်၊ Barcode သို့မဟုတ် အမျိုးအစား"}
        emptyMessage={rows.length ? "ကိုက်ညီသော ပစ္စည်း မတွေ့ပါ။" : importAction ? "Office Report ပစ္စည်း မရှိသေးပါ။" : "ဆိုင်ပစ္စည်း မရှိသေးပါ။"} />
      {importAction && <dialog ref={importDialog} aria-labelledby="office-import-title"
        onClose={() => setSelected(null)}
        onCancel={(event) => { if (pending) event.preventDefault(); }}
        className="fixed inset-0 m-auto max-h-[85dvh] w-[min(92vw,36rem)] overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-5 text-neutral-950 shadow-xl backdrop:bg-slate-950/50 dark:border-white/10 dark:bg-neutral-900 dark:text-white">
        <h3 id="office-import-title" className="m-0 text-base font-semibold">ဆိုင်ကုန်ပစ္စည်းစာရင်းသွင်းရန်</h3>
        {selected && (
          <form key={selected.id} onSubmit={(event) => {
            event.preventDefault();
            saveImport(new FormData(event.currentTarget));
          }} className="mt-4 space-y-4">
            <input type="hidden" name="sourceId" value={selected.id} />
            <p className="text-sm text-neutral-600 dark:text-neutral-300">
              Office Report လက်ကျန် {number.format(selected.stock)}{selected.unit?.trim() ? ` ${selected.unit?.trim()}` : ""}။ ဆိုင်က လက်ခံထားတဲ့ ပမာဏကို စတင်လက်ကျန်မှာ ထည့်ပါ။
            </p>
            <fieldset disabled={pending} className="m-0 grid gap-3 border-0 p-0 sm:grid-cols-2">
              <label className="grid gap-1 text-sm">
                <span className="font-medium">ယူနစ်</span>
                <input
                  name="unit"
                  value={selected.unit?.trim() ?? ""}
                  placeholder="Office Report မှာ ယူနစ် မသတ်မှတ်ရသေးပါ"
                  readOnly
                  className="min-h-10 min-w-0 rounded-md border bg-neutral-50 px-3 dark:bg-neutral-800"
                />
              </label>
              {[
                { key: "name", label: "ပစ္စည်းအမည်", value: selected.name, max: 120, required: true },
                { key: "sku", label: "ပစ္စည်းကုဒ်", value: selected.code, max: 40, required: true },
                { key: "category", label: "အမျိုးအစား", value: selected.category, max: 120 },
                { key: "barcode", label: "Barcode (ထည့်လိုပါက)", value: "", max: 120 },
                { key: "price", label: "ရောင်းဈေး (ကျပ်)", value: String(selected.price), max: 20, required: true },
                { key: "quantity", label: selected.unit?.trim() ? `ဆိုင်စတင်လက်ကျန် (${selected.unit?.trim()})` : "ဆိုင်စတင်လက်ကျန်", value: "0", max: 20, required: true },
              ].map(({ key, label, value, max, required }) => (
                <label key={key} className="grid gap-1 text-sm">
                  {label}
                  <input name={key} defaultValue={value} maxLength={max} required={required}
                    inputMode={key === "price" || key === "quantity" ? "decimal" : undefined}
                    className="min-h-10 min-w-0 rounded-md border bg-white px-3 dark:bg-neutral-950" />
                </label>
              ))}
            </fieldset>
            {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" disabled={pending} onClick={() => importDialog.current?.close()}
                className="rounded-md border px-3 py-2 text-sm">ပိတ်ရန်</button>
              <button type="submit" disabled={pending} className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
                {pending ? "သိမ်းနေပါသည်…" : "Save"}
              </button>
            </div>
          </form>
        )}
      </dialog>}
      <dialog ref={dialog} aria-labelledby="office-product-view" onClose={() => setView(null)}
        className="fixed inset-0 m-auto w-[min(92vw,32rem)] rounded-2xl border border-neutral-200 bg-white p-5 text-neutral-950 shadow-xl backdrop:bg-slate-950/50 dark:border-white/10 dark:bg-neutral-900 dark:text-white">
        <div className="flex items-center justify-between gap-3">
          <h3 id="office-product-view" className="font-semibold">ပစ္စည်းအသေးစိတ်</h3>
          <button type="button" onClick={() => dialog.current?.close()} className="rounded-md border px-3 py-2 text-sm">ပိတ်ရန်</button>
        </div>
        {view && <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          {[
            ["ပစ္စည်းအမည်", view.name], ["ပစ္စည်းကုဒ်", view.code],
            ["အမျိုးအစား", view.category || "—"], ["ယူနစ်", view.unit || "ယူနစ် မသတ်မှတ်ရသေးပါ"],
            ...(!importAction ? [["Barcode", view.barcode || "—"]] : []),
            ["ရောင်းဈေး", number.format(view.price) + " ကျပ်"], ["လက်ကျန်", number.format(view.stock)],
          ].map(([title, value]) => <div key={title}><dt className="font-semibold">{title}</dt><dd className="m-0 break-words">{value}</dd></div>)}
        </dl>}
      </dialog>
    </div>
  );
}