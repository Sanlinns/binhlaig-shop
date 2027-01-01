
"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";

import { useMoneyFormatter } from "@/components/currency/CurrencyProvider";
import { motion, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";

import type {
  ColumnDef,
} from "@tanstack/react-table";

import {
  Package, PackageOpen, Boxes, Search, ChevronDown, ChevronLeft, ChevronRight, SlidersHorizontal, ArrowUpDown,
  Pencil,
  Trash2,
  Eye,
  CheckCircle2,
  X,
} from "lucide-react";

import {
  DataTable,
  DataTableColumnHeader,
} from "@/components/ui/data-table";

import DeleteProductDialog
  from "./delete-product-dialog";

/* ========================================
   TYPES
======================================== */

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

export type ImportResult = {
  ok: boolean;
  message: string;
};

type Props = {
  rows: ProductRow[];

  importAction?: (
    form: FormData
  ) => Promise<ImportResult>;
};

/* ========================================
   CONFIGURATION
======================================== */

const lowStockLimit = 5;

const number = new Intl.NumberFormat(
  "en-US",
  {
    maximumFractionDigits: 3,
  }
);

/* ========================================
   PRODUCTS TABLE
======================================== */

export default function ProductsTable({
  rows,
  importAction,
}: Props) {

  const router = useRouter();
  const { formatMoney } = useMoneyFormatter();

  const [editing,setEditing] = useState<ProductRow | null>(null);
  /* VIEW DIALOG */

  const dialog =
    useRef<HTMLDialogElement>(null);

  const [view, setView] =
    useState<ProductRow | null>(null);

  /* IMPORT DIALOG */

  const importDialog =
    useRef<HTMLDialogElement>(null);

  const [selected, setSelected] =
    useState<ProductRow | null>(null);

  const [error, setError] =
    useState("");

  const [pending, startTransition] =
    useTransition();

  const importSavingRef = useRef(false);

  /* DELETE PRODUCT */

  const [
    deletingProduct,
    setDeletingProduct,
  ] = useState<ProductRow | null>(null);

  const [
    deletedIds,
    setDeletedIds,
  ] = useState<string[]>([]);

  const [
    actionSuccess,
    setActionSuccess,
  ] = useState("");

  /* ======================================
     VISIBLE PRODUCTS

     Remove deleted products immediately
     after successful API response.
  ====================================== */

  const visibleRows = useMemo(() => {

    if (importAction) {
      return rows;
    }

    const removed = new Set(deletedIds);

    return rows.filter(
      (product) => !removed.has(product.id)
    );

  }, [rows, deletedIds, importAction]);

  /* ======================================
     VIEW PRODUCT
  ====================================== */

  function openView(product: ProductRow) {

    setView(product);

    const element = dialog.current;

    if (element && !element.open) {
      element.showModal();
    }
  }

  /* ======================================
     OFFICE REPORT IMPORT
  ====================================== */

  function openImport(product: ProductRow) {

    if (pending || importSavingRef.current) {
      return;
    }

    setSelected(product);

    setError("");

    const element = importDialog.current;

    if (element && !element.open) {
      element.showModal();
    }
  }

  /* ======================================
     SAVE IMPORT
  ====================================== */

  function saveImport(form: FormData) {

    if (
      pending ||
      importSavingRef.current ||
      !importAction
    ) {
      return;
    }

    importSavingRef.current = true;

    startTransition(async () => {

      setError("");

      try {

        const result =
          await importAction(form);

        if (!result.ok) {

          setError(result.message);

          return;
        }

        window.location.replace(
          "/dashboard/products?imported=1"
        );

      } catch {

        setError(
          "ရလဒ်ကို မရရှိပါ။ ထပ်မသိမ်းခင် Spring ပစ္စည်းစာရင်းကို စစ်ပါ။"
        );

      } finally {

        importSavingRef.current = false;
      }
    });
  }

  /* ======================================
     OPEN DELETE DIALOG
  ====================================== */

  function openDelete(product: ProductRow) {

    // Office Report products cannot be deleted
    // from this shared table component.

    if (importAction) {
      return;
    }

    setActionSuccess("");

    setDeletingProduct(product);
  }

  /* ======================================
     DELETE SUCCESS
  ====================================== */

  function handleProductDeleted(id: string) {

    const productName =
      deletingProduct?.name ??
      rows.find(
        (product) => product.id === id
      )?.name ??
      "ကုန်ပစ္စည်း";

    setDeletedIds((previous) => {

      if (previous.includes(id)) {
        return previous;
      }

      return [...previous, id];
    });

    setActionSuccess(
      `${productName} ဖျက်သိမ်းပြီးပါပြီ။`
    );

    setDeletingProduct(null);

    // Refresh server-rendered products
    // and the product count in page.tsx.

    router.refresh();
  }

  /* ======================================
     TABLE COLUMNS
  ====================================== */

  const columns: ColumnDef<ProductRow>[] = [

    /* ====================================
       PRODUCT NAME
    ==================================== */

    {
      accessorKey: "name",

      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="ပစ္စည်းအမည်"
        />
      ),

      cell: ({ row: { original } }) => (

        <div
          className="
            grid min-w-0
            justify-items-start gap-1
          "
        >

          <span
            className="
              font-semibold
              text-neutral-950
              dark:text-neutral-50
            "
          >
            {original.name}
          </span>

          <span
            className="
              inline-flex rounded-full
              border border-blue-500/25
              bg-blue-50/60

              px-2 py-0.5
              text-xs text-blue-700

              dark:bg-blue-950/50
              dark:text-blue-300
            "
          >
            {original.code || "—"}
          </span>

        </div>
      ),

      filterFn: (
        { original },
        _,
        value: string
      ) => {

        const query =
          String(value ?? "")
            .trim()
            .toLowerCase();

        return [

          original.name,

          original.code,

          original.category,

          original.barcode ?? "",

        ].some((text) =>
          String(text ?? "")
            .toLowerCase()
            .includes(query)
        );
      },
    },

    /* ====================================
       CATEGORY & UNIT
    ==================================== */

    {
      accessorKey: "category",

      header: "အမျိုးအစား / ယူနစ်",

      cell: ({ row: { original } }) => (

        <div className="grid gap-0.5">

          <span>
            {original.category || "—"}
          </span>

          <span
            className="
              text-xs text-neutral-600
              dark:text-neutral-400
            "
          >
            {original.unit ||
              "ယူနစ် မသတ်မှတ်ရသေးပါ"}
          </span>

        </div>
      ),
    },

    /* ====================================
       BARCODE
    ==================================== */

    ...(!importAction
      ? [

          {
            accessorKey: "barcode",

            header: "ဘားကုဒ်",

            cell: ({
              row,
            }: {
              row: {
                original: ProductRow;
              };
            }) => (

              <span
                className="
                  whitespace-nowrap
                  text-xs tabular-nums
                "
              >
                {row.original.barcode || "—"}
              </span>
            ),
          },

        ]
      : []),

    /* ====================================
       SELLING PRICE
    ==================================== */

    {
      accessorKey: "price",

      header: ({ column }) => (

        <DataTableColumnHeader
          column={column}
          title="ရောင်းဈေး"
          className="
            w-full justify-end
            whitespace-nowrap
            text-right
          "
        />
      ),

      cell: ({ row }) => (

        <span
          className="
            block whitespace-nowrap
            text-right font-semibold
            tabular-nums

            text-blue-700
            dark:text-blue-300
          "
        >
          {Number.isFinite(row.original.price)
            ? `${number.format(
                row.original.price
              )} ကျပ်`
            : "—"}
        </span>
      ),
    },

    /* ====================================
       STOCK
    ==================================== */

    {
      accessorKey: "stock",

      header: ({ column }) => (

        <DataTableColumnHeader
          column={column}
          title="လက်ကျန်"
          className="
            w-full justify-end
            whitespace-nowrap
            text-right
          "
        />
      ),

      cell: ({ row: { original } }) => {

        const validStock =
          Number.isFinite(original.stock);

        const status =
          !validStock

            ? null

            : original.stock <= 0

              ? {

                  label: "လက်ကျန်ကုန်",

                  color: `
                    bg-red-100
                    text-red-800
                    dark:bg-red-950
                    dark:text-red-200
                  `,
                }

              : original.stock <= lowStockLimit

                ? {

                    label: "လက်ကျန်နည်း",

                    color: `
                      bg-amber-100
                      text-amber-900
                      dark:bg-amber-950
                      dark:text-amber-200
                    `,
                  }

                : null;

        return (

          <div
            className="
              grid justify-items-end
              gap-1 text-right
            "
          >

            <span
              className="
                font-medium
                tabular-nums
              "
            >
              {validStock
                ? number.format(original.stock)
                : "—"}
            </span>

            {status && (

              <span
                className={`
                  rounded-full
                  whitespace-nowrap
                  px-2 py-0.5
                  text-xs

                  ${status.color}
                `}
              >
                {status.label}
              </span>
            )}

          </div>
        );
      },
    },

    /* ====================================
       ACTION COLUMN
    ==================================== */

    {
      id: "actions",

      header: () => (

        <span
          className="
            block whitespace-nowrap
            text-right
          "
        >
          လုပ်ဆောင်ချက်
        </span>
      ),

      enableHiding: false,

      enableSorting: false,

      cell: ({ row }) => (

        <div
          className="
            flex items-center
            justify-end gap-2
            whitespace-nowrap
          "
        >

          {/* VIEW BUTTON */}

          <button
            type="button"

            onClick={() =>
              openView(row.original)
            }

            aria-label={
              `${row.original.name} အသေးစိတ်ကြည့်ရန်`
            }

            title="ပစ္စည်းအသေးစိတ်ကြည့်ရန်"

            className="
              inline-flex min-h-9
              items-center justify-center
              gap-1.5 rounded-md

              border border-blue-200

              px-2.5 py-1.5
              text-xs font-medium
              text-blue-800

              touch-manipulation
              transition-colors

              hover:bg-blue-50

              dark:border-blue-800
              dark:text-blue-200
              dark:hover:bg-blue-950
            "
          >

            <Eye size={15} />

            <span className="hidden sm:inline">
              ကြည့်ရန်
            </span>

          </button>

          {!importAction && (
            <button type="button" title="ပစ္စည်းပြင်ရန်" aria-label={row.original.name+" ပြင်ရန်"}
              onClick={() => {setActionSuccess(""); setEditing(row.original);}}
              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md border border-amber-300 px-2.5 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950">
              <Pencil size={15} />
              <span className="hidden sm:inline">ပြင်ရန်</span>
            </button>
          )}

          {/* OFFICE REPORT IMPORT */}

          {importAction && (

            <button
              type="button"

              disabled={pending}

              onClick={() =>
                openImport(row.original)
              }

              className="
                inline-flex min-h-9
                items-center justify-center
                rounded-md bg-blue-600

                px-3 py-1.5
                text-xs font-medium
                text-white

                touch-manipulation

                hover:bg-blue-700
                disabled:opacity-50
              "
            >
              စာရင်းသွင်းရန်
            </button>
          )}

          {/* DELETE BUTTON */}

          {!importAction && (

            <button
              type="button"

              title="ပစ္စည်းဖျက်ရန်"

              aria-label={
                `${row.original.name} ဖျက်သိမ်းရန်`
              }

              disabled={
                deletingProduct !== null
              }

              onClick={() =>
                openDelete(row.original)
              }

              className="
                inline-flex
                min-h-9 min-w-9

                items-center
                justify-center gap-1.5

                rounded-md
                bg-red-500/10

                px-2.5 py-1.5

                text-xs font-medium
                text-red-600

                touch-manipulation
                transition-colors

                hover:bg-red-500/20
                active:scale-95
                disabled:opacity-40

                dark:text-red-400
              "
            >

              <Trash2 size={16} />

              <span className="hidden xl:inline">
                ဖျက်ရန်
              </span>

            </button>
          )}

        </div>
      ),
    },
  ];

  /* ======================================
     RENDER
  ====================================== */

  return (

    <div
      className={importAction ? `
        min-w-0

        [&_[data-slot=data-table]>div:last-child>p]:hidden

        [&_[data-slot=data-table]>div:last-child]:justify-end

        [&_div:has(>div>table)]:border-0

        [&_thead]:bg-blue-100/85
        dark:[&_thead]:bg-blue-950/85

        [&_thead]:border-0
        [&_thead]:backdrop-blur

        [&_th]:h-9

        [&_th]:text-blue-950
        dark:[&_th]:text-blue-100

        [&_th]:px-2.5
        [&_td]:px-2.5
        [&_td]:py-2

        [&_tbody_tr:nth-child(even)]:bg-blue-50/30

        dark:[&_tbody_tr:nth-child(even)]:bg-blue-950/20

        [&_table]:min-w-[42rem]
        [&_table]:text-[13px]

        [&_tbody_tr]:border-0
        [&_tbody_tr:hover]:bg-blue-500/10

        [&_input]:border-blue-200
        dark:[&_input]:border-blue-900

        [&_details>div]:bg-white
        dark:[&_details>div]:bg-neutral-900
      ` : "min-w-0"}
    >

      {/* =================================
          DELETE SUCCESS MESSAGE
      ================================= */}

      {editing && <EditProduct key={editing.id} row={editing}
        close={() => setEditing(null)}
        saved={() => {
          setEditing(null);
          setActionSuccess("ကုန်ပစ္စည်း ပြင်ဆင်ပြီးပါပြီ။");
          router.refresh();
        }} />}
      {actionSuccess && (

        <div
          role="status"

          className="
            mb-3 flex items-center
            gap-3 rounded-lg

            bg-emerald-500/10
            p-3 text-sm

            text-emerald-700
            dark:text-emerald-300
          "
        >

          <CheckCircle2
            size={19}
            className="shrink-0"
          />

          <p className="min-w-0 flex-1">
            {actionSuccess}
          </p>

          <button
            type="button"

            aria-label="အသိပေးချက်ပိတ်ရန်"

            onClick={() =>
              setActionSuccess("")
            }

            className="
              rounded-md p-1
              hover:bg-emerald-500/10
            "
          >
            <X size={17} />
          </button>

        </div>
      )}

      {/* =================================
          DATA TABLE
      ================================= */}

      {importAction ? <DataTable

        data={visibleRows}

        columns={columns}

        getRowId={(row) => row.id}

        pageSize={10}

        searchKey="name"

        searchPlaceholder="အမည်၊ ကုဒ် သို့မဟုတ် အမျိုးအစားဖြင့် ရှာရန်"
        emptyMessage={visibleRows.length ? "ကိုက်ညီသော ပစ္စည်း မတွေ့ပါ။" : "Office Report ပစ္စည်း မရှိသေးပါ။"}
      /> : <ShopInventory rows={visibleRows} onView={openView} onEdit={row => {setActionSuccess(""); setEditing(row);}} onDelete={openDelete} deleting={deletingProduct !== null}/>}

      {/* =================================
          OFFICE REPORT IMPORT DIALOG
      ================================= */}

      {importAction && (

        <dialog
          ref={importDialog}

          aria-labelledby="office-import-title"

          onClose={() => {
            setSelected(null);
            setError("");
          }}

          onCancel={(event) => {

            if (
              pending ||
              importSavingRef.current
            ) {
              event.preventDefault();
            }
          }}

          className="
            fixed inset-0 m-auto

            max-h-[85dvh]
            w-[min(92vw,36rem)]

            overflow-y-auto
            rounded-2xl

            border border-[#a4b7d7]

            bg-[#eff5ff] p-5
            text-neutral-950

            shadow-xl
            backdrop:bg-slate-950/50

            dark:border-white/10
            dark:bg-[#142237]
            dark:text-white
          "
        >

          <h3
            id="office-import-title"
            className="m-0 text-base font-semibold"
          >
            ဆိုင်ကုန်ပစ္စည်းစာရင်းသွင်းရန်
          </h3>

          {selected && (

            <form
              key={selected.id}

              onSubmit={(event) => {

                event.preventDefault();

                saveImport(
                  new FormData(
                    event.currentTarget
                  )
                );
              }}

              className="mt-4 space-y-4"
            >

              <input
                type="hidden"
                name="sourceId"
                value={selected.id}
              />

              <p
                className="
                  text-sm text-neutral-600
                  dark:text-neutral-300
                "
              >

                Office Report လက်ကျန်{" "}

                {number.format(selected.stock)}

                {selected.unit?.trim()
                  ? ` ${selected.unit.trim()}`
                  : ""}

                ။ ဆိုင်က လက်ခံထားတဲ့ ပမာဏကို
                စတင်လက်ကျန်မှာ ထည့်ပါ။

              </p>

              <fieldset

                disabled={pending}

                className="
                  m-0 grid gap-3
                  border-0 p-0
                  sm:grid-cols-2
                "
              >

                {/* UNIT */}

                <label className="grid gap-1 text-sm">

                  <span className="font-medium">
                    ယူနစ်
                  </span>

                  <input

                    name="unit"

                    value={
                      selected.unit?.trim() ?? ""
                    }

                    placeholder="Office Report မှာ ယူနစ် မသတ်မှတ်ရသေးပါ"

                    readOnly

                    className="
                      min-h-10 min-w-0
                      rounded-md border

                      bg-neutral-50 px-3
                      dark:bg-neutral-800
                    "
                  />

                </label>

                {/* IMPORT FORM FIELDS */}

                {[

                  {
                    key: "name",
                    label: "ပစ္စည်းအမည်",
                    value: selected.name,
                    max: 120,
                    required: true,
                  },

                  {
                    key: "sku",
                    label: "ပစ္စည်းကုဒ်",
                    value: selected.code,
                    max: 40,
                    required: true,
                  },

                  {
                    key: "category",
                    label: "အမျိုးအစား",
                    value: selected.category,
                    max: 120,
                  },

                  {
                    key: "barcode",
                    label: "ဘားကုဒ် (ထည့်လိုပါက)",
                    value: "",
                    max: 120,
                  },

                  {
                    key: "price",
                    label: "ရောင်းဈေး (ကျပ်)",
                    value: String(selected.price),
                    max: 20,
                    required: true,
                  },

                  {
                    key: "quantity",

                    label: selected.unit?.trim()

                      ? `ဆိုင်စတင်လက်ကျန် (${selected.unit.trim()})`

                      : "ဆိုင်စတင်လက်ကျန်",

                    value: "0",
                    max: 20,
                    required: true,
                  },

                ].map(({
                  key,
                  label,
                  value,
                  max,
                  required,
                }) => (

                  <label
                    key={key}
                    className="grid gap-1 text-sm"
                  >

                    {label}

                    <input

                      name={key}

                      defaultValue={value}

                      maxLength={max}

                      required={required}

                      inputMode={
                        key === "price" ||
                        key === "quantity"

                          ? "decimal"

                          : undefined
                      }

                      className="
                        min-h-10 min-w-0

                        rounded-md border
                        bg-white px-3

                        dark:bg-neutral-950
                      "
                    />

                  </label>
                ))}

              </fieldset>

              {error && (

                <p
                  role="alert"

                  className="
                    text-sm text-red-700
                    dark:text-red-300
                  "
                >
                  {error}
                </p>
              )}

              {/* IMPORT ACTIONS */}

              <div className="flex justify-end gap-2">

                <button
                  type="button"

                  disabled={pending}

                  onClick={() =>
                    importDialog.current?.close()
                  }

                  className="
                    min-h-11 rounded-md
                    border px-3 py-2
                    text-sm
                    disabled:opacity-50
                  "
                >
                  ပိတ်ရန်
                </button>

                <button
                  type="submit"

                  disabled={pending}

                  className="
                    min-h-11 rounded-md

                    bg-blue-600
                    px-4 py-2

                    text-sm font-medium
                    text-white

                    hover:bg-blue-700
                    disabled:opacity-60
                  "
                >
                  {pending
                    ? "သိမ်းနေပါသည်…"
                    : "သိမ်းမည်"}
                </button>

              </div>

            </form>
          )}

        </dialog>
      )}

      {/* =================================
          PRODUCT VIEW DIALOG
      ================================= */}

      <dialog

        ref={dialog}

        aria-labelledby="office-product-view"

        onClose={() => setView(null)}

        className="
          fixed inset-0 m-auto

          max-h-[85dvh]
          w-[min(92vw,32rem)]

          overflow-y-auto
          rounded-2xl

          border border-[#a4b7d7]

          bg-[#eff5ff] p-5
          text-neutral-950

          shadow-xl
          backdrop:bg-slate-950/50

          dark:border-white/10
          dark:bg-[#142237]
          dark:text-white
        "
      >

        <div
          className="
            flex items-center
            justify-between gap-3
          "
        >

          <h3
            id="office-product-view"
            className="font-semibold"
          >
            ပစ္စည်းအသေးစိတ်
          </h3>

          <button
            type="button"

            onClick={() =>
              dialog.current?.close()
            }

            className="
              min-h-10 rounded-md
              border px-3 py-2
              text-sm
            "
          >
            ပိတ်ရန်
          </button>

        </div>

        {view && (

          <dl
            className="
              mt-4 grid gap-3
              text-sm sm:grid-cols-2
            "
          >

            {[

              [
                "ပစ္စည်းအမည်",
                view.name,
              ],

              [
                "ပစ္စည်းကုဒ်",
                view.code || "—",
              ],

              [
                "အမျိုးအစား",
                view.category || "—",
              ],

              [
                "ယူနစ်",
                view.unit ||
                  "ယူနစ် မသတ်မှတ်ရသေးပါ",
              ],

              ...(!importAction

                ? [

                    [
                      "ဘားကုဒ်",
                      view.barcode || "—",
                    ],

                  ]

                : []),

              [
                "ရောင်းဈေး",

                Number.isFinite(view.price)

                  ? (importAction ? number.format(view.price) + " ကျပ်" : formatMoney(view.price))

                  : "—",
              ],

              [
                "လက်ကျန်",

                Number.isFinite(view.stock)

                  ? number.format(view.stock)

                  : "—",
              ],

            ].map(([title, value]) => (

              <div
                key={title}

                className="
                  min-w-0 rounded-lg
                  bg-neutral-50 p-3
                  dark:bg-white/5
                "
              >

                <dt
                  className="
                    text-xs font-semibold
                    text-neutral-500
                  "
                >
                  {title}
                </dt>

                <dd
                  className="
                    m-0 mt-2
                    break-words
                    font-medium
                  "
                >
                  {value}
                </dd>

              </div>
            ))}

          </dl>
        )}

      </dialog>

      {/* =================================
          DELETE PRODUCT DIALOG
      ================================= */}

      {!importAction && deletingProduct && (

        <DeleteProductDialog

          key={deletingProduct.id}

          product={deletingProduct}

          onClose={() => {
            setDeletingProduct(null);
          }}

          onDeleted={handleProductDeleted}

          onRefresh={() => {
            router.refresh();
          }}

        />
      )}

    </div>
  );
}


function EditProduct({ row, close, saved }: {
  row: ProductRow;
  close: () => void;
  saved: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const original = {
    product_name: row.name.trim(),
    sku: row.code.trim(),
    barcode: row.barcode?.trim() ?? "",
    category: row.category.trim(),
    product_price: String(row.price),
  };
  const fields = [
    ["product_name","ကုန်ပစ္စည်းအမည်"],
    ["sku","ပစ္စည်းကုဒ်"],
    ["barcode","ဘားကုဒ်"],
    ["category","အမျိုးအစား"],
    ["product_price","ရောင်းစျေး"],
  ] as const;

  async function save(form: HTMLFormElement) {
    if (saving.current) return;
    const data = new FormData(form);
    const changes: Record<string,string> = {};
    for (const [key] of fields) {
      const value = String(data.get(key) ?? "").trim();
      if (value !== original[key]) changes[key] = value;
    }
    if (!Object.keys(changes).length) {
      setProblem("အချက်အလက် ပြောင်းထားခြင်း မရှိသေးပါ။");
      return;
    }
    saving.current = true;
    setBusy(true);
    setProblem("");
    try {
      const response = await fetch("/api/products/" + encodeURIComponent(row.id), {
        method: "PUT",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify({original,changes}),
        redirect: "error",
      });
      const result = await response.json();
      if (!response.ok || result?.ok !== true) {
        setProblem(result?.message || "သိမ်း၍ မရပါ။");
        return;
      }
      saved();
    } catch {
      setProblem("သိမ်းပြီးမပြီး မသေချာပါ။ ထပ်မသိမ်းမီ စာရင်းပြန်စစ်ပါ။");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <dialog ref={ref} aria-labelledby="edit-product-title"
      onCancel={e => { e.preventDefault(); if (!saving.current) close(); }}
      className="fixed inset-0 m-auto max-h-[92dvh] w-[min(94vw,540px)] overflow-y-auto rounded-2xl border border-[#a4b7d7] bg-[#eff5ff] p-5 text-neutral-900 shadow-xl backdrop:bg-black/55 dark:border-[#40536f] dark:bg-[#142237] dark:text-white">
      <form onSubmit={e => { e.preventDefault(); void save(e.currentTarget); }}>
        <header className="mb-4 flex items-center justify-between gap-3">
          <h2 id="edit-product-title" className="text-lg font-semibold">ကုန်ပစ္စည်း ပြင်ဆင်ရန်</h2>
          <button type="button" disabled={busy} onClick={close} aria-label="ပိတ်ရန်" className="rounded-full p-2"><X size={20}/></button>
        </header>
        <fieldset disabled={busy} className="grid min-w-0 gap-4 sm:grid-cols-2">
          {fields.map(([key,label]) => (
            <label key={key} className={key === "product_name" ? "sm:col-span-2" : "min-w-0"}>
              <span className="text-sm font-medium">{label}</span>
              <input name={key} defaultValue={original[key]} autoComplete="off"
                required={key==="product_name" || key==="product_price" || (key==="sku" && !!original.sku)}
                maxLength={key==="product_name" ? 255 : key==="product_price" ? 13 : 64}
                inputMode={key==="product_price" ? "decimal" : "text"}
                pattern={key==="product_price" ? "[0-9]{1,10}([.][0-9]{1,2})?" : undefined}
                className="mt-2 min-h-11 w-full rounded-lg border border-neutral-300 bg-transparent px-3 text-base outline-blue-500 dark:border-neutral-700" />
            </label>
          ))}
        </fieldset>
        <p className="mt-4 text-sm text-neutral-500 dark:text-neutral-400">လက်ကျန် {number.format(row.stock)} {row.unit} · လက်ကျန်ပြင်ရန် ကုန်လက်ကျန်စာရင်းကို သုံးပါ။</p>
        {problem && <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-300">{problem}</p>}
        <footer className="mt-5 flex justify-end gap-3">
          <button disabled={busy} type="button" onClick={close} className="min-h-11 rounded-lg border px-4">မလုပ်တော့ပါ</button>
          <button disabled={busy} type="submit" className="min-h-11 rounded-lg bg-blue-600 px-5 font-medium text-white disabled:opacity-60">{busy?"သိမ်းနေသည်…":"သိမ်းမည်"}</button>
        </footer>
      </form>
    </dialog>
  );
}

// Stock metrics count product types, not quantities of incompatible units.
type StockFilter = "all" | "healthy" | "low" | "empty" | "unknown";
type InventoryColumn = "name" | "category" | "barcode" | "price" | "stock";
type InventorySort = { key: "name" | "price" | "stock"; direction: "asc" | "desc" };
const inventoryColumns: {key: InventoryColumn; label: string}[] = [
  {key:"name",label:"ပစ္စည်းအမည်"},
  {key:"category",label:"အမျိုးအစား / ယူနစ်"},
  {key:"barcode",label:"ဘားကုဒ်"},
  {key:"price",label:"ရောင်းဈေး"},
  {key:"stock",label:"လက်ကျန်"},
];
const categoryLabel = (value: string) => {
  const labels: Record<string, string> = {
    FOOD:"စားသောက်ကုန်", VEGETABLE:"ဟင်းသီးဟင်းရွက်", FRESH_FRUIT:"သစ်သီး",
    MEAT:"အသား", FISH:"ငါး", DRINK:"အချိုရည်", SNACK:"မုန့်",
    HOUSEHOLD:"အိမ်သုံးပစ္စည်း", BARCODE_PRODUCT:"ဘားကုဒ်ပစ္စည်း", OTHER:"အခြား",
  };
  return value ? (Object.hasOwn(labels,value)?labels[value]:value) : "မသတ်မှတ်ရသေး";
};
const stockKind = (row: ProductRow): Exclude<StockFilter,"all"> =>
  !Number.isFinite(row.stock) ? "unknown" : row.stock <= 0 ? "empty" : row.stock <= lowStockLimit ? "low" : "healthy";
const stockText: Record<Exclude<StockFilter,"all">, string> = {
  healthy:"လက်ကျန်ရှိ", low:"လက်ကျန်နည်း", empty:"လက်ကျန်ကုန်", unknown:"မသိရသေး",
};
const stockColors: Record<Exclude<StockFilter,"all">, string> = {
  healthy:"bg-[#d8efd0] text-[#205a32] dark:bg-[#204e3f] dark:text-[#d9f7e4]",
  low:"bg-[#f5e4bd] text-[#835011] dark:bg-[#5c482d] dark:text-[#ffe9ba]",
  empty:"bg-red-100 text-red-800 dark:bg-[#502839] dark:text-red-200",
  unknown:"bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-100",
};
const field = "min-h-11 rounded-lg border border-[#a4b7d7] bg-white/25 px-3 text-xs leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-[#40536f] dark:bg-[#142237] dark:[color-scheme:dark]";
const iconAction = "grid size-11 shrink-0 place-items-center rounded-lg transition hover:bg-white/55 focus-visible:outline-2 focus-visible:outline-blue-500 active:scale-95 dark:hover:bg-[#203757] disabled:opacity-40";
const line = "border-[#a4b7d7]/80 dark:border-[#40536f]";
const muted = "text-[#455775] dark:text-[#b8c9e1]";

function ShopInventory({rows,onView,onEdit,onDelete,deleting}: {
  rows: ProductRow[];
  onView: (row: ProductRow)=>void;
  onEdit: (row: ProductRow)=>void;
  onDelete: (row: ProductRow)=>void;
  deleting: boolean;
}) {
  const { formatMoney } = useMoneyFormatter();
  const reduced = useReducedMotion();
  const [query,setQuery] = useState("");
  const [category,setCategory] = useState<string | null>(null);
  const [stock,setStock] = useState<StockFilter>("all");
  const [sort,setSort] = useState<InventorySort>({key:"name",direction:"asc"});
  const [page,setPage] = useState(0);
  const [size,setSize] = useState(10);
  const [hidden,setHidden] = useState<InventoryColumn[]>([]);
  const counts = useMemo(() => {
    const values = {all: rows.length, healthy:0, low:0, empty:0, unknown:0};
    for (const row of rows) values[stockKind(row)]++;
    return values;
  }, [rows]);
  const categories = useMemo(() => {
    const grouped = new Map<string,number>();
    for (const row of rows) {
      const key = row.category;
      grouped.set(key,(grouped.get(key) ?? 0)+1);
    }
    return [...grouped.entries()].sort((a,b)=>b[1]-a[1] || a[0].localeCompare(b[0]));
  },[rows]);
  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return rows.filter(row =>
      (category === null || row.category === category) &&
      (stock === "all" || stockKind(row) === stock) &&
      (!q || [row.name,row.code,row.barcode,row.category,categoryLabel(row.category),row.unit]
        .some(value => String(value ?? "").toLocaleLowerCase().includes(q)))
    ).sort((a,b)=>{
      const key = sort.key;
      let delta: number;
      if (key === "name") delta = a.name.localeCompare(b.name,"my");
      else {
        const av = a[key], bv = b[key];
        if (!Number.isFinite(av)) return Number.isFinite(bv) ? 1 : 0;
        if (!Number.isFinite(bv)) return -1;
        delta = av-bv;
      }
      return (sort.direction === "asc" ? delta : -delta) || a.id.localeCompare(b.id);
    });
  },[rows,category,stock,query,sort]);
  const totalPages = Math.max(1,Math.ceil(filtered.length/size));
  const activePage = Math.min(page,totalPages-1);
  const current = filtered.slice(activePage*size,(activePage+1)*size);
  const columns = inventoryColumns.filter(item=>!hidden.includes(item.key));
  const metrics = [
    {id:"all" as const,label:"ပစ္စည်းစုစုပေါင်း",value:counts.all,color:"",dot:"bg-blue-500"},
    {id:"healthy" as const,label:"လက်ကျန်ရှိ",value:counts.healthy,color:"text-emerald-800 dark:text-emerald-300",dot:"bg-emerald-500"},
    {id:"low" as const,label:"လက်ကျန်နည်း",value:counts.low,color:"text-[#a45b12] dark:text-[#f5a746]",dot:"bg-amber-500"},
    {id:"empty" as const,label:"လက်ကျန်ကုန်",value:counts.empty,color:"text-red-700 dark:text-red-300",dot:"bg-red-500"},
  ];
  const stockFilter = (value:StockFilter)=>{setStock(value);setPage(0);};
  const categoryFilter = (value:string|null)=>{setCategory(value);setPage(0);};
  const reset = ()=>{setQuery("");setCategory(null);setStock("all");setPage(0);};
  function sortBy(key:InventorySort["key"]) {
    setPage(0);
    setSort(previous=>({key,direction:previous.key===key && previous.direction==="asc"?"desc":"asc"}));
  }
  function cell(row:ProductRow,key:InventoryColumn) {
    if(key==="name") return <div className="min-w-[115px] max-w-[260px]">
      <button type="button" onClick={()=>onView(row)} className="text-left font-semibold leading-relaxed break-words hover:underline dark:hover:text-blue-300">{row.name}</button>
      <p className={"mt-1 text-[11px] break-all "+muted}>{row.code || "—"}</p>
    </div>;
    if(key==="category") return <div className="min-w-[100px] max-w-[180px] leading-relaxed break-words"><p>{categoryLabel(row.category)}</p><p className={"mt-1 text-[11px] "+muted}>{row.unit || "ယူနစ်မသတ်မှတ်ရသေး"}</p></div>;
    if(key==="barcode") return <span className={"text-xs whitespace-nowrap "+muted}>{row.barcode || "—"}</span>;
    if(key==="price") return <span className="font-semibold whitespace-nowrap text-[#124ea6] dark:text-[#a6ceff]">{formatMoney(row.price)}</span>;
    return <div className="grid justify-items-end gap-1"><span className="font-semibold whitespace-nowrap">{Number.isFinite(row.stock)?number.format(row.stock):"—"}</span><span className={"rounded-md px-2 py-1 text-[10px] font-medium leading-relaxed whitespace-nowrap "+stockColors[stockKind(row)]}>{stockText[stockKind(row)]}</span></div>;
  }
  return <div className="min-w-0 tabular-nums">
    <section aria-label="ကုန်လက်ကျန် အနှစ်ချုပ်" className={"grid grid-cols-2 border-y sm:grid-cols-4 "+line}>
      {metrics.map((metric,index)=><button key={metric.id} type="button" aria-pressed={stock===metric.id} onClick={()=>stockFilter(metric.id)}
        className={"relative min-w-0 px-4 py-5 text-left transition hover:bg-white/35 focus-visible:outline-2 focus-visible:outline-blue-500 sm:px-[clamp(14px,2.5vw,38px)] dark:hover:bg-[#203757]/50 "+(index%2?"border-l ":"")+(index>1?"border-t sm:border-t-0 ":"")+(index>0?"sm:border-l ":"")+line}>
        <span className={"flex items-center gap-2 text-xs font-semibold leading-relaxed "+muted}><span className={"size-2 rounded-full "+metric.dot}/>{metric.label}</span>
        <span className={"mt-2 block font-[Georgia,serif] text-[clamp(2rem,3.2vw,3.1rem)] leading-tight font-medium "+metric.color}>{number.format(metric.value)}</span>
        {stock===metric.id && <motion.span layoutId="binhlaig-inventory-selected-summary" className="absolute inset-x-0 bottom-0 h-[3px] rounded-t bg-[#0750ed] dark:bg-[#77b9ff]" transition={reduced?{duration:0}:{type:"spring",stiffness:425,damping:36}}/>}
      </button>)}
    </section>
    <div className="mt-6 grid min-w-0 items-start gap-6 min-[1200px]:grid-cols-[minmax(0,1fr)_minmax(260px,0.32fr)]">
      <section className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-xl font-semibold leading-relaxed">ဆိုင်ပစ္စည်းစာရင်း</h2>
          <span className={"text-xs "+muted} role="status">{number.format(filtered.length)} / {number.format(rows.length)} မျိုး</span>
        </div>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <label className={"flex min-w-[180px] flex-1 items-center gap-2 "+field}>
            <Search size={18} className="shrink-0"/>
            <input aria-label="ကုန်ပစ္စည်းရှာရန်" value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}} placeholder="အမည်၊ ကုဒ်၊ ဘားကုဒ် ရှာရန်" className="min-w-0 flex-1 bg-transparent py-2 outline-none placeholder:text-slate-600 dark:placeholder:text-[#b8c9e1]"/>
            {query && <button type="button" aria-label="ရှာဖွေမှုရှင်းရန်" onClick={()=>{setQuery("");setPage(0);}} className="grid size-8 shrink-0 place-items-center"><X size={15}/></button>}
          </label>
          <select aria-label="အမျိုးအစားရွေးရန်" className={field+" max-w-[190px]"} value={category===null?"all":"cat:"+category} onChange={e=>categoryFilter(e.target.value==="all"?null:e.target.value.slice(4))}>
            <option value="all">အမျိုးအစားအားလုံး</option>
            {categories.map(([key])=><option key={key} value={"cat:"+key}>{categoryLabel(key)}</option>)}
          </select>
          <select aria-label="လက်ကျန်အခြေအနေ" className={field} value={stock} onChange={e=>stockFilter(e.target.value as StockFilter)}>
            <option value="all">လက်ကျန်အားလုံး</option>
            <option value="healthy">လက်ကျန်ရှိ</option><option value="low">လက်ကျန်နည်း</option><option value="empty">လက်ကျန်ကုန်</option>
            {counts.unknown>0 && <option value="unknown">မသိရသေး</option>}
          </select>
          <details className="relative z-20">
            <summary className={field+" flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden"}><SlidersHorizontal size={16}/> ကော်လံများ</summary>
            <div className={"absolute right-0 z-20 mt-2 grid min-w-48 gap-2 rounded-lg border bg-[#eff5ff] p-3 shadow-lg dark:bg-[#142237] "+line}>
              {inventoryColumns.filter(item=>item.key!=="name").map(item=><label key={item.key} className="flex items-center gap-2 py-1 text-sm"><input type="checkbox" checked={!hidden.includes(item.key)} onChange={e=>setHidden(prev=>e.target.checked?prev.filter(k=>k!==item.key):[...prev,item.key])} className="size-4 accent-blue-600"/>{item.label}</label>)}
            </div>
          </details>
          {(query||category!==null||stock!=="all") && <button type="button" onClick={reset} className="min-h-11 px-2 text-xs font-semibold text-blue-800 hover:underline dark:text-blue-300">စစ်ထုတ်မှုရှင်းရန်</button>}
        </div>
        <div className="min-w-0 overflow-x-auto focus-visible:outline-2 focus-visible:outline-blue-500" role="region" aria-label="ကုန်ပစ္စည်းဇယား" tabIndex={0}>
          <table className="w-full border-collapse text-left text-[13px]">
            <thead><tr className={"border-y "+line}>
              {columns.map(({key,label})=>{
                const sortable=key==="name"||key==="price"||key==="stock";
                return <th key={key} scope="col" aria-sort={sortable && sort.key===key?(sort.direction==="asc"?"ascending":"descending"):sortable?"none":undefined} className={"px-2 py-3 text-xs font-semibold whitespace-nowrap "+muted+(key==="stock"||key==="price"?" text-right":"")}>
                  {sortable?<button type="button" onClick={()=>sortBy(key)} className="inline-flex items-center gap-1.5 leading-relaxed">{label}{sort.key===key?<ChevronDown size={14} className={sort.direction==="asc"?"rotate-180":""}/>:<ArrowUpDown size={13} className="opacity-45"/>}</button>:label}
                </th>;
              })}
              <th scope="col" className={"px-2 py-3 text-right text-xs font-semibold whitespace-nowrap "+muted}>လုပ်ဆောင်ရန်</th>
            </tr></thead>
            <tbody>
              {current.map(row=><tr key={row.id} className={"border-b transition hover:bg-white/30 dark:hover:bg-[#203757]/55 "+line}>
                {columns.map(({key})=><td key={key} className={"px-2 py-2.5 align-middle "+(key==="price"||key==="stock"?"text-right":"")}>{cell(row,key)}</td>)}
                <td className="px-1 py-2"><div className="flex justify-end gap-0.5">
                  <button type="button" className={iconAction+" text-blue-700 dark:text-blue-300"} title="ကြည့်ရန်" aria-label={row.name+" ကြည့်ရန်"} onClick={()=>onView(row)}><Eye size={17}/></button>
                  <button type="button" className={iconAction+" text-amber-800 dark:text-amber-300"} title="ပြင်ရန်" aria-label={row.name+" ပြင်ရန်"} onClick={()=>onEdit(row)}><Pencil size={17}/></button>
                  <button type="button" className={iconAction+" text-red-600 dark:text-red-300"} title="ဖျက်ရန်" aria-label={row.name+" ဖျက်ရန်"} disabled={deleting} onClick={()=>onDelete(row)}><Trash2 size={17}/></button>
                </div></td>
              </tr>)}
              {!current.length && <tr><td colSpan={columns.length+1} className={"border-b "+line}><div className={"flex min-h-52 flex-col items-center justify-center gap-3 "+muted}><PackageOpen size={30}/><p>{rows.length?"ကိုက်ညီသောပစ္စည်း မတွေ့ပါ။":"ပစ္စည်းစာရင်း မရှိသေးပါ။"}</p>{rows.length>0&&<button type="button" onClick={reset} className="text-sm font-semibold text-blue-700 dark:text-blue-300">စစ်ထုတ်မှုရှင်းရန်</button>}</div></td></tr>}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <label className={"flex items-center gap-2 text-xs "+muted}>တစ်မျက်နှာလျှင်<select aria-label="တစ်မျက်နှာရှိ ပစ္စည်းအရေအတွက်" className={field} value={size} onChange={e=>{setSize(Number(e.target.value));setPage(0);}}>{[10,20,40].map(n=><option key={n}>{n}</option>)}</select></label>
          <p className={"text-xs "+muted}>{filtered.length?(activePage*size+1)+"–"+Math.min((activePage+1)*size,filtered.length)+" / "+filtered.length:"စာရင်းမရှိပါ"}</p>
          <div className="flex items-center gap-1"><button type="button" aria-label="ယခင်စာမျက်နှာ" disabled={activePage===0} className={iconAction+" border "+line} onClick={()=>setPage(activePage-1)}><ChevronLeft size={18}/></button><span className="px-2 text-xs whitespace-nowrap">{activePage+1} / {totalPages}</span><button type="button" aria-label="နောက်စာမျက်နှာ" disabled={activePage+1>=totalPages} className={iconAction+" border "+line} onClick={()=>setPage(activePage+1)}><ChevronRight size={18}/></button></div>
        </div>
      </section>
      <aside className={"grid min-w-0 gap-5 border-t pt-5 sm:grid-cols-2 min-[1200px]:grid-cols-1 min-[1200px]:border-t-0 min-[1200px]:border-l min-[1200px]:pl-5 min-[1200px]:pt-0 "+line}>
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold"><Boxes size={19}/> လက်ကျန် အခြေအနေ</h2>
          <div role="img" aria-label={metrics.slice(1).map(m=>m.label+" "+m.value).join("၊ ")+(counts.unknown?"၊ မသိရသေး "+counts.unknown:"")} className="flex h-3 overflow-hidden rounded-full bg-[#bdcfe9] dark:bg-[#20344d]">
            {(["healthy","low","empty","unknown"] as const).map((k,i)=><motion.div key={k} initial={reduced?false:{width:0}} animate={{width:(rows.length?counts[k]/rows.length*100:0)+"%"}} transition={reduced?{duration:0}:{duration:.55}} className={["bg-[#4da77c]","bg-[#e4aa4d]","bg-[#d46679]","bg-slate-500"][i]}/>)}
          </div>
          <div className="mt-3">
            {(["healthy","low","empty","unknown"] as const).filter(k=>k!=="unknown"||counts.unknown>0).map(k=><button key={k} type="button" onClick={()=>stockFilter(k)} aria-pressed={stock===k} className={"flex min-h-11 w-full items-center justify-between gap-3 border-b text-left text-xs hover:bg-white/30 dark:hover:bg-[#203757]/50 "+line}><span className={"rounded-md px-2 py-1 "+stockColors[k]}>{stockText[k]}</span><strong>{number.format(counts[k])} မျိုး</strong></button>)}
          </div>
          <p className={"mt-3 text-[11px] leading-relaxed "+muted}>လက်ကျန်နည်း — မူလစနစ်အတိုင်း လက်ကျန် 5 ယူနစ်နှင့်အောက်</p>
        </section>
        <section className={"border-t pt-4 sm:border-t-0 min-[1200px]:border-t "+line}>
          <h2 className="mb-2 flex items-center gap-2 text-lg font-semibold"><Package size={19}/> အမျိုးအစားအလိုက်</h2>
          {!categories.length&&<p className={"text-sm "+muted}>အမျိုးအစား မရှိသေးပါ။</p>}
          {categories.slice(0,6).map(([key,count])=><button key={key} type="button" onClick={()=>categoryFilter(category===key?null:key)} aria-pressed={category===key} className={"block w-full rounded-md border-b py-3 text-left hover:bg-white/30 dark:hover:bg-[#203757]/50 "+line}>
            <span className="flex justify-between gap-2 text-xs leading-relaxed"><span className="break-words">{categoryLabel(key)}</span><span className="shrink-0 font-semibold">{count} မျိုး</span></span>
            <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[#bdcfe9] dark:bg-[#20344d]"><motion.span initial={reduced?false:{width:0}} animate={{width:(count/Math.max(rows.length,1)*100)+"%"}} transition={reduced?{duration:0}:{duration:.6}} className="block h-full rounded-full bg-linear-to-r from-[#669df0] to-[#a58ce8] dark:from-[#458cf6] dark:to-[#a386ff]"/></span>
          </button>)}
          {categories.length>6 && <p className={"mt-3 text-[11px] leading-relaxed "+muted}>အမျိုးအစားအားလုံးကို အပေါ်ရှိ ရွေးချယ်မှုမှ ကြည့်နိုင်ပါသည်။</p>}
        </section>
      </aside>
    </div>
  </div>;
}
