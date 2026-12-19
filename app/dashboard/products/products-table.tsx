
"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";

import { useRouter } from "next/navigation";

import type {
  ColumnDef,
} from "@tanstack/react-table";

import {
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

            header: "Barcode",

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

            title="View Product"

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
              View
            </span>

          </button>

          {!importAction && (
            <button type="button" title="Edit Product" aria-label={row.original.name+" ပြင်ရန်"}
              onClick={() => {setActionSuccess(""); setEditing(row.original);}}
              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md border border-amber-300 px-2.5 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950">
              <Pencil size={15} />
              <span className="hidden sm:inline">Edit</span>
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

              title="Delete Product"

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
                Delete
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
      className="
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
      "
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

            aria-label="Dismiss notification"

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

      <DataTable

        data={visibleRows}

        columns={columns}

        getRowId={(row) => row.id}

        pageSize={10}

        searchKey="name"

        searchPlaceholder={
          importAction

            ? "အမည်၊ ကုဒ် သို့မဟုတ် အမျိုးအစားဖြင့် ရှာရန်"

            : "အမည်၊ ကုဒ်၊ Barcode သို့မဟုတ် အမျိုးအစား"
        }

        emptyMessage={
          visibleRows.length

            ? "ကိုက်ညီသော ပစ္စည်း မတွေ့ပါ။"

            : importAction

              ? "Office Report ပစ္စည်း မရှိသေးပါ။"

              : "ဆိုင်ပစ္စည်း မရှိသေးပါ။"
        }
      />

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

            border border-neutral-200

            bg-white p-5
            text-neutral-950

            shadow-xl
            backdrop:bg-slate-950/50

            dark:border-white/10
            dark:bg-neutral-900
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
                    label: "Barcode (ထည့်လိုပါက)",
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
                    : "Save"}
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

          border border-neutral-200

          bg-white p-5
          text-neutral-950

          shadow-xl
          backdrop:bg-slate-950/50

          dark:border-white/10
          dark:bg-neutral-900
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
                      "Barcode",
                      view.barcode || "—",
                    ],

                  ]

                : []),

              [
                "ရောင်းဈေး",

                Number.isFinite(view.price)

                  ? number.format(view.price) +
                    " ကျပ်"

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
    ["sku","SKU"],
    ["barcode","Barcode"],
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
      className="fixed inset-0 m-auto max-h-[92dvh] w-[min(94vw,540px)] overflow-y-auto rounded-2xl bg-white p-5 text-neutral-900 shadow-xl backdrop:bg-black/55 dark:bg-neutral-950 dark:text-white">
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
        <p className="mt-4 text-sm text-neutral-500 dark:text-neutral-400">လက်ကျန် {number.format(row.stock)} {row.unit} · လက်ကျန်ပြင်ရန် Inventory ကို သုံးပါ။</p>
        {problem && <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-300">{problem}</p>}
        <footer className="mt-5 flex justify-end gap-3">
          <button disabled={busy} type="button" onClick={close} className="min-h-11 rounded-lg border px-4">မလုပ်တော့ပါ</button>
          <button disabled={busy} type="submit" className="min-h-11 rounded-lg bg-blue-600 px-5 font-medium text-white disabled:opacity-60">{busy?"သိမ်းနေသည်…":"သိမ်းမည်"}</button>
        </footer>
      </form>
    </dialog>
  );
}
