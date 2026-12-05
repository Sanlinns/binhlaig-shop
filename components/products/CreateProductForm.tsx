
"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";
import JsBarcode from "jsbarcode";

import {
  ArrowLeft,
  PackagePlus,
  Package,
  Layers,
  ImagePlus,
  Camera,
  Barcode,
  RefreshCw,
  Trash2,
  Save,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Plus,
  Upload,
  Scale,
  Boxes,
  CircleDollarSign,
} from "lucide-react";

import {
  PRODUCT_UNITS,
  validateProductUnit,
} from "@/lib/product-units";

type ProductForm = {
  sku: string;
  product_name: string;
  product_price: string;
  product_quantity_amount: string;
  product_discount: string;
  barcode: string;
  category: string;
  unit: string;
  note: string;
};

type BulkRow = ProductForm & {
  id: string;
  status: "idle" | "saving" | "success" | "error";
  error?: string;
};

type FieldKey = keyof ProductForm;

const INITIAL_FORM: ProductForm = {
  sku: "",
  product_name: "",
  product_price: "",
  product_quantity_amount: "0",
  product_discount: "0",
  barcode: "",
  category: "OTHER",
  unit: "",
  note: "",
};

const CATEGORIES = [
  { value: "BARCODE_PRODUCT", label: "Barcode Product" },
  { value: "VEGETABLE", label: "ဟင်းသီးဟင်းရွက်" },
  { value: "Daily_Necessity", label: "နေ့စဥ်စားသုံးကုန်ပစ္စည်း" },
  { value: "FRESH_FRUIT", label: "သစ်သီး" },
  { value: "MEAT", label: "အသား" },
  { value: "FISH", label: "ငါး" },
  { value: "FRIED", label: "အကြော်" },
  { value: "JUICE", label: "ဖျော်ရည်" },
  { value: "READY_FOOD", label: "အသင့်စား" },
  { value: "SNACK", label: "မုန့်" },
  { value: "DRINK", label: "အချိုရည်" },
  { value: "HOUSEHOLD", label: "အိမ်သုံးပစ္စည်း" },
  { value: "FROZEN", label: "အေးခဲအစားအစာ" },
  { value: "COSMETIC", label: "အလှကုန်" },
  { value: "OTHER", label: "အခြား" },
];

const panel =
  "rounded-xl bg-linear-to-br from-blue-50/70 " +
  "via-white to-neutral-100/20 p-4 shadow-sm " +
  "ring-1 ring-black/5 sm:p-5 " +
  "dark:from-blue-950/40 dark:via-neutral-950 " +
  "dark:to-neutral-800/20 dark:ring-white/10";

const inputClass =
  "h-11 w-full min-w-0 rounded-lg border " +
  "border-neutral-200 bg-white px-3 text-sm " +
  "outline-none transition-colors " +
  "focus:border-blue-500 focus:ring-2 " +
  "focus:ring-blue-500/10 " +
  "disabled:opacity-50 " +
  "dark:border-white/10 dark:bg-neutral-900 " +
  "dark:text-white";

const buttonClass =
  "inline-flex min-h-11 shrink-0 items-center " +
  "justify-center gap-2 rounded-lg " +
  "bg-neutral-100 px-4 text-sm font-medium " +
  "transition-colors hover:bg-neutral-200 " +
  "disabled:opacity-50 " +
  "dark:bg-white/10 dark:hover:bg-white/15";

const primaryButton =
  "inline-flex min-h-12 items-center " +
  "justify-center gap-2 rounded-xl " +
  "bg-blue-600 px-6 text-sm font-semibold " +
  "text-white transition-colors " +
  "hover:bg-blue-700 disabled:opacity-50";

const numberFormat = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});

const MAX_IMAGE_SIZE = 3 * 1024 * 1024;

// SKU generation
function generateSku() {
  return `SKU-${crypto
    .randomUUID()
    .replaceAll("-", "")
    .slice(0, 12)
    .toUpperCase()}`;
}

// Internal EAN-13 barcode
function generateBarcode() {
  const random = crypto.getRandomValues(
    new Uint32Array(10)
  );

  const digits =
    "20" +
    Array.from(random)
      .map((number) => number % 10)
      .join("");

  const sum = [...digits].reduce(
    (total, digit, index) =>
      total +
      Number(digit) *
        (index % 2 === 0 ? 1 : 3),
    0
  );

  const checkDigit = (10 - (sum % 10)) % 10;

  return digits + checkDigit;
}

function makeRow(): BulkRow {
  return {
    ...INITIAL_FORM,
    id: crypto.randomUUID(),
    sku: generateSku(),
    barcode: generateBarcode(),
    status: "idle",
  };
}

function validDecimal(value: string) {
  return (
    /^\d+(\.\d{1,2})?$/.test(value.trim()) &&
    value.trim().split(".")[0].length <= 10 &&
    Number.isFinite(Number(value)) &&
    Number(value) >= 0
  );
}

function validateForm(form: ProductForm) {
  if (!form.product_name.trim()) {
    return "ကုန်ပစ္စည်းအမည် ထည့်ပေးပါ။";
  }

  if (!form.sku.trim()) {
    return "SKU / Product Code ထည့်ပေးပါ။";
  }

  if (!validateProductUnit(form.unit)) {
    return "ယူနစ် ရွေးချယ်ပေးပါ။";
  }

  if (!validDecimal(form.product_price)) {
    return "ရောင်းဈေး မှားနေပါသည်။";
  }

  if (!validDecimal(form.product_quantity_amount)) {
    return "အဖွင့်လက်ကျန် မှားနေပါသည်။";
  }

  if (!validDecimal(form.product_discount || "0")) {
    return "လျှော့ဈေး မှားနေပါသည်။";
  }

  return null;
}

// Field wrapper
function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-2">
      <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
        {label}
      </p>
      {children}
    </div>
  );
}

// Unit selector
function UnitSelect({
  value,
  onChange,
  disabled,
  required = false,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
}) {
  const isPreset = PRODUCT_UNITS.some(
    (unit) => unit.value === value
  );

  const [custom, setCustom] = useState(
    Boolean(value && !isPreset)
  );

  return (
    <div className="space-y-2">
      <select
        aria-label="Product Unit"
        value={custom ? "__CUSTOM__" : value}
        disabled={disabled}
        required={required}
        className={inputClass}
        onChange={(event) => {
          const nextValue = event.target.value;

          if (nextValue === "__CUSTOM__") {
            setCustom(true);
            onChange("");
          } else {
            setCustom(false);
            onChange(nextValue);
          }
        }}
      >
        <option value="">
          ယူနစ်ရွေးချယ်ပါ
        </option>

        {PRODUCT_UNITS.map((unit) => (
          <option
            key={unit.value}
            value={unit.value}
          >
            {unit.label}
          </option>
        ))}

        <option value="__CUSTOM__">
          + Custom Unit
        </option>
      </select>

      {custom && (
        <input
          aria-label="Custom Product Unit"
          disabled={disabled}
          required={required}
          value={value}
          maxLength={30}
          placeholder="ယူနစ်အသစ် ရေးပါ"
          className={inputClass}
          onChange={(event) =>
            onChange(event.target.value)
          }
        />
      )}
    </div>
  );
}

// Category selector
function CategorySelect({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <select
      aria-label="Product Category"
      value={value}
      disabled={disabled}
      className={inputClass}
      onChange={(event) =>
        onChange(event.target.value)
      }
    >
      {CATEGORIES.map((item) => (
        <option
          key={item.value}
          value={item.value}
        >
          {item.label}
        </option>
      ))}
    </select>
  );
}

// Barcode preview
function BarcodePreview({
  value,
}: {
  value: string;
}) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const element = svgRef.current;

    if (!element || !value.trim()) return;

    try {
      JsBarcode(element, value.trim(), {
        format: "CODE128",
        lineColor: "#111827",
        background: "#ffffff",
        width: 1.5,
        height: 45,
        fontSize: 13,
        margin: 10,
        displayValue: true,
      });
    } catch {
      element.replaceChildren();
    }
  }, [value]);

  return (
    <div className="flex min-h-24 items-center justify-center overflow-hidden rounded-xl bg-white p-3">
      {value.trim() ? (
        <svg
          ref={svgRef}
          className="h-auto max-w-full"
        />
      ) : (
        <p className="text-xs text-neutral-400">
          No barcode
        </p>
      )}
    </div>
  );
}

// Resize image before upload
async function prepareImage(file: File): Promise<File> {
  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
  ];

  if (!allowedTypes.includes(file.type)) {
    throw new Error(
      "JPG, PNG သို့မဟုတ် WEBP ပုံ ရွေးပေးပါ။"
    );
  }

  if (file.size > 30 * 1024 * 1024) {
    throw new Error(
      "မူလ Image size 30MB ထက်မကျော်ရပါ။"
    );
  }

  const url = URL.createObjectURL(file);

  try {
    const image = await new Promise<HTMLImageElement>(
      (resolve, reject) => {
        const element = new Image();

        element.onload = () => resolve(element);
        element.onerror = () =>
          reject(new Error("Image ဖတ်၍မရပါ။"));

        element.src = url;
      }
    );

    const scale = Math.min(
      1,
      1200 /
        Math.max(
          image.naturalWidth,
          image.naturalHeight
        )
    );

    const canvas =
      document.createElement("canvas");

    canvas.width = Math.max(
      1,
      Math.round(image.naturalWidth * scale)
    );

    canvas.height = Math.max(
      1,
      Math.round(image.naturalHeight * scale)
    );

    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Canvas unavailable.");
    }

    context.fillStyle = "#ffffff";

    context.fillRect(
      0,
      0,
      canvas.width,
      canvas.height
    );

    context.drawImage(
      image,
      0,
      0,
      canvas.width,
      canvas.height
    );

    const blob = await new Promise<Blob | null>(
      (resolve) =>
        canvas.toBlob(
          resolve,
          "image/jpeg",
          0.8
        )
    );

    if (!blob || blob.size > MAX_IMAGE_SIZE) {
      throw new Error(
        "Image ကို ပြောင်းလဲ၍ မရပါ။"
      );
    }

    return new File(
      [blob],
      `product-${Date.now()}.jpg`,
      { type: "image/jpeg" }
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

// API request
async function createProduct(
  product: ProductForm,
  image?: File | null
) {
  const validation = validateForm(product);

  if (validation) {
    throw new Error(validation);
  }

  const body = new FormData();

  const fields = Object.keys(
    INITIAL_FORM
  ) as FieldKey[];

  for (const key of fields) {
    body.set(key, product[key].trim());
  }

  body.set(
    "product_discount",
    product.product_discount.trim() || "0"
  );

  if (image) {
    body.set("image", image);
  }

  const response = await fetch("/api/products", {
    method: "POST",
    body,
  });

  const data = await response
    .json()
    .catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.message ||
        `API Error: ${response.status}`
    );
  }

  if (!data?.ok) {
    throw new Error(
      "သိမ်းဆည်းမှုကို အတည်မပြုနိုင်ပါ။ Product List ကို စစ်ဆေးပါ။"
    );
  }

  return data;
}

export default function CreateProductForm() {
  const router = useRouter();

  const [mode, setMode] = useState<
    "single" | "bulk"
  >("single");

  const [form, setForm] = useState<ProductForm>({
    ...INITIAL_FORM,
  });

  const [rows, setRows] = useState<BulkRow[]>([]);

  const [image, setImage] =
    useState<File | null>(null);

  const [preview, setPreview] = useState("");

  const [busy, setBusy] = useState(false);
  const [imageBusy, setImageBusy] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const savingRef = useRef(false);

  const uploadRef =
    useRef<HTMLInputElement>(null);

  const cameraRef =
    useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!image) {
      setPreview("");
      return;
    }

    const url = URL.createObjectURL(image);

    setPreview(url);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [image]);

  function setField(
    field: FieldKey,
    value: string
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  async function selectImage(file?: File) {
    if (!file || imageBusy) return;

    setError("");
    setImageBusy(true);

    try {
      const prepared = await prepareImage(file);

      setImage(prepared);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Image upload failed."
      );
    } finally {
      setImageBusy(false);
    }
  }

  function changeMode(next: "single" | "bulk") {
    if (busy || imageBusy) return;

    setMode(next);
    setError("");
    setSuccess("");

    if (next === "bulk" && rows.length === 0) {
      setRows([makeRow()]);
    }
  }

  async function submit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (savingRef.current || imageBusy) return;

    const validation = validateForm(form);

    if (validation) {
      setError(validation);
      return;
    }

    savingRef.current = true;
    setBusy(true);
    setError("");
    setSuccess("");

    try {
      await createProduct(form, image);

      router.push(
        "/dashboard/products?created=1"
      );

      router.refresh();

    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Product create failed."
      );
    } finally {
      savingRef.current = false;
      setBusy(false);
    }
  }

  // Bulk row update
  function updateRow(
    id: string,
    field: FieldKey,
    value: string
  ) {
    setRows((current) =>
      current.map((row) =>
        row.id === id &&
        row.status !== "success"
          ? {
              ...row,
              [field]: value,
              status: "idle",
              error: undefined,
            }
          : row
      )
    );
  }

  function removeRow(id: string) {
    setRows((current) =>
      current.filter((row) => row.id !== id)
    );
  }

  // Bulk create
  async function saveBulk() {
    if (savingRef.current) return;

    const pending = rows.filter(
      (row) => row.status !== "success"
    );

    if (!pending.length) return;

    const invalidRows = pending.filter(
      (row) => validateForm(row)
    );

    if (invalidRows.length > 0) {
      setRows((current) =>
        current.map((row) => {
          if (row.status === "success") {
            return row;
          }

          const validation = validateForm(row);

          return validation
            ? {
                ...row,
                status: "error",
                error: validation,
              }
            : row;
        })
      );

      setError(
        `${invalidRows.length} ခုတွင် အချက်အလက် မပြည့်စုံပါ။`
      );

      return;
    }

    savingRef.current = true;
    setBusy(true);
    setError("");
    setSuccess("");

    let saved = 0;
    let failed = 0;

    try {
      for (const row of pending) {
        setRows((current) =>
          current.map((item) =>
            item.id === row.id
              ? {
                  ...item,
                  status: "saving",
                  error: undefined,
                }
              : item
          )
        );

        try {
          await createProduct(row);

          saved++;

          setRows((current) =>
            current.map((item) =>
              item.id === row.id
                ? {
                    ...item,
                    status: "success",
                    error: undefined,
                  }
                : item
            )
          );
        } catch (error) {
          failed++;

          setRows((current) =>
            current.map((item) =>
              item.id === row.id
                ? {
                    ...item,
                    status: "error",
                    error:
                      error instanceof Error
                        ? error.message
                        : "Save failed.",
                  }
                : item
            )
          );
        }
      }

      if (saved > 0) {
        setSuccess(
          `${saved} ခု သိမ်းဆည်းပြီးပါပြီ။`
        );
      }

      if (failed > 0) {
        setError(
          `${failed} ခု သိမ်းဆည်း၍ မရပါ။ Error ကို စစ်ဆေးပါ။`
        );
      }
    } finally {
      savingRef.current = false;
      setBusy(false);
    }
  }

  const retailStockValue =
    (Number(form.product_price) || 0) *
    (Number(form.product_quantity_amount) || 0);

  const savedRows = rows.filter(
    (row) => row.status === "success"
  ).length;

  const pendingRows = rows.length - savedRows;

  return (
    <main className="w-full min-w-0 space-y-4 p-4 text-neutral-950 sm:p-6 lg:px-8 dark:text-neutral-50">

      {/* Page header */}
      <section className={panel}>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/dashboard/products"
            aria-label="Back to products"
            className={buttonClass}
          >
            <ArrowLeft size={18} />
          </Link>

          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
              Binhlaig Shop / Inventory
            </p>

            <h1 className="mt-1 text-xl font-semibold">
              Create Product
            </h1>

            <p className="mt-1 text-xs text-neutral-500">
              ကုန်ပစ္စည်းအသစ် စာရင်းသွင်းရန်
            </p>
          </div>

          <div className="rounded-xl bg-blue-500/10 p-3">
            <PackagePlus className="size-7 text-blue-600 dark:text-blue-400" />
          </div>
        </div>
      </section>

      {/* Mode selector */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy || imageBusy}
          onClick={() => changeMode("single")}
          className={
            mode === "single"
              ? primaryButton
              : buttonClass
          }
        >
          <Package size={17} />
          Single Product
        </button>

        <button
          type="button"
          disabled={busy || imageBusy}
          onClick={() => changeMode("bulk")}
          className={
            mode === "bulk"
              ? primaryButton
              : buttonClass
          }
        >
          <Layers size={17} />
          Bulk Create
        </button>
      </div>

      {/* Error message */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl bg-red-500/10 p-4 text-sm text-red-600 dark:text-red-300"
        >
          <AlertCircle className="size-5 shrink-0" />

          <p>{error}</p>
        </div>
      )}

      {/* Success message */}
      {success && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-xl bg-emerald-500/10 p-4 text-sm text-emerald-700 dark:text-emerald-300"
        >
          <CheckCircle2 size={20} />

          <p>{success}</p>
        </div>
      )}

      {mode === "single" ? (
        <form
          onSubmit={submit}
          className="space-y-4"
        >
          <fieldset
            disabled={busy || imageBusy}
            className="min-w-0 space-y-4"
          >
            <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_350px]">

              {/* Product information */}
              <section className={`${panel} space-y-5`}>
                <div className="flex items-center gap-2">
                  <Package className="size-5 text-blue-600" />

                  <h2 className="font-semibold">
                    Product Information
                  </h2>
                </div>

                <Field label="ကုန်ပစ္စည်းအမည် *">
                  <input
                    aria-label="Product Name"
                    required
                    maxLength={255}
                    value={form.product_name}
                    placeholder="ကုန်ပစ္စည်းအမည်"
                    className={inputClass}
                    onChange={(event) =>
                      setField(
                        "product_name",
                        event.target.value
                      )
                    }
                  />
                </Field>

                <div className="grid gap-4 md:grid-cols-2">
                  <Field label="SKU / Product Code *">
                    <div className="flex gap-2">
                      <input
                        aria-label="SKU"
                        required
                        maxLength={64}
                        value={form.sku}
                        placeholder="Product Code"
                        className={inputClass}
                        onChange={(event) =>
                          setField(
                            "sku",
                            event.target.value
                          )
                        }
                      />

                      <button
                        type="button"
                        aria-label="Generate SKU"
                        title="Generate SKU"
                        className={buttonClass}
                        onClick={() =>
                          setField(
                            "sku",
                            generateSku()
                          )
                        }
                      >
                        <RefreshCw size={16} />
                      </button>
                    </div>
                  </Field>

                  <Field label="Barcode">
                    <div className="flex gap-2">
                      <input
                        aria-label="Barcode"
                        autoComplete="off"
                        maxLength={64}
                        value={form.barcode}
                        placeholder="Scan or enter barcode"
                        className={inputClass}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                          }
                        }}
                        onChange={(event) =>
                          setField(
                            "barcode",
                            event.target.value
                          )
                        }
                      />

                      <button
                        type="button"
                        title="Generate Barcode"
                        aria-label="Generate Barcode"
                        className={buttonClass}
                        onClick={() =>
                          setField(
                            "barcode",
                            generateBarcode()
                          )
                        }
                      >
                        <Barcode size={18} />
                      </button>
                    </div>
                  </Field>
                </div>

                <Field label="Category / အမျိုးအစား">
                  <CategorySelect
                    value={form.category}
                    onChange={(value) =>
                      setField("category", value)
                    }
                  />
                </Field>

                {/* Unit */}
                <Field label="Unit / ယူနစ် *">
                  <UnitSelect
                    required
                    value={form.unit}
                    onChange={(value) =>
                      setField("unit", value)
                    }
                  />
                </Field>

                <Field label="မှတ်ချက် / Note">
                  <textarea
                    aria-label="Product Note"
                    value={form.note}
                    placeholder="ကုန်ပစ္စည်းဆိုင်ရာ မှတ်ချက်..."
                    className={`${inputClass} min-h-28 resize-y py-3`}
                    onChange={(event) =>
                      setField(
                        "note",
                        event.target.value
                      )
                    }
                  />
                </Field>
              </section>

              {/* Product image */}
              <section className={`${panel} space-y-4`}>
                <h2 className="font-semibold">
                  Product Image
                </h2>

                <button
                  type="button"
                  aria-label="Select product image"
                  onClick={() =>
                    uploadRef.current?.click()
                  }
                  className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border border-dashed border-neutral-300 bg-white/50 dark:border-white/15 dark:bg-white/5"
                >
                  {imageBusy ? (
                    <Loader2 className="size-8 animate-spin text-blue-600" />
                  ) : preview ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={preview}
                      alt="Product image preview"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className="space-y-3 text-center text-neutral-400">
                      <ImagePlus className="mx-auto size-12" />

                      <p className="text-xs">
                        Select product image
                      </p>

                      <p className="text-[10px]">
                        JPG / PNG / WEBP
                      </p>
                    </div>
                  )}
                </button>

                <input
                  ref={uploadRef}
                  hidden
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => {
                    const file =
                      event.target.files?.[0];

                    event.target.value = "";

                    void selectImage(file);
                  }}
                />

                <input
                  ref={cameraRef}
                  hidden
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(event) => {
                    const file =
                      event.target.files?.[0];

                    event.target.value = "";

                    void selectImage(file);
                  }}
                />

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={`${buttonClass} flex-1`}
                    onClick={() =>
                      uploadRef.current?.click()
                    }
                  >
                    <Upload size={16} />
                    Upload
                  </button>

                  <button
                    type="button"
                    className={`${buttonClass} flex-1`}
                    onClick={() =>
                      cameraRef.current?.click()
                    }
                  >
                    <Camera size={16} />
                    Camera
                  </button>

                  {image && (
                    <button
                      type="button"
                      aria-label="Remove image"
                      className={`${buttonClass} text-red-500`}
                      onClick={() => setImage(null)}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-semibold">
                    Barcode Preview
                  </h3>

                  <BarcodePreview
                    value={form.barcode}
                  />
                </div>
              </section>
            </div>

            {/* Pricing and inventory */}
            <section className={`${panel} space-y-5`}>
              <div className="flex items-center gap-2">
                <CircleDollarSign className="size-5 text-blue-600" />

                <h2 className="font-semibold">
                  Pricing & Inventory
                </h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">

                {/* Selling price */}
                <Field
                  label={`ရောင်းဈေး / ${form.unit || "Unit"} *`}
                >
                  <input
                    aria-label="Selling Price"
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.product_price}
                    placeholder="0.00"
                    className={`${inputClass} text-right tabular-nums`}
                    onChange={(event) =>
                      setField(
                        "product_price",
                        event.target.value
                      )
                    }
                  />
                </Field>

                {/* Opening stock */}
                <Field
                  label={`အဖွင့်လက်ကျန် / ${form.unit || "Unit"}`}
                >
                  <input
                    aria-label="Opening Stock"
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={
                      form.product_quantity_amount
                    }
                    className={`${inputClass} text-right tabular-nums`}
                    onChange={(event) =>
                      setField(
                        "product_quantity_amount",
                        event.target.value
                      )
                    }
                  />
                </Field>

                {/* Discount */}
                <Field label="လျှော့ဈေး">
                  <input
                    aria-label="Discount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.product_discount}
                    className={`${inputClass} text-right tabular-nums`}
                    onChange={(event) =>
                      setField(
                        "product_discount",
                        event.target.value
                      )
                    }
                  />
                </Field>
              </div>

              {/* Inventory summary */}
              <div className="grid gap-3 sm:grid-cols-3">

                <div className="rounded-xl bg-blue-500/5 p-4 dark:bg-blue-500/10">
                  <div className="flex items-center gap-2 text-xs text-neutral-500">
                    <Scale size={15} />
                    Product Unit
                  </div>

                  <p className="mt-3 text-xl font-semibold text-blue-600 dark:text-blue-400">
                    {form.unit || "—"}
                  </p>
                </div>

                <div className="rounded-xl bg-emerald-500/5 p-4 dark:bg-emerald-500/10">
                  <div className="flex items-center gap-2 text-xs text-neutral-500">
                    <Boxes size={15} />
                    Opening Stock
                  </div>

                  <p className="mt-3 text-xl font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                    {numberFormat.format(
                      Number(
                        form.product_quantity_amount
                      ) || 0
                    )}

                    <span className="ml-2 text-xs">
                      {form.unit}
                    </span>
                  </p>
                </div>

                <div className="rounded-xl bg-amber-500/5 p-4 dark:bg-amber-500/10">
                  <div className="flex items-center gap-2 text-xs text-neutral-500">
                    <CircleDollarSign size={15} />
                    Retail Stock Value
                  </div>

                  <p className="mt-3 text-xl font-semibold text-amber-700 tabular-nums dark:text-amber-400">
                    {numberFormat.format(
                      retailStockValue
                    )}
                  </p>
                </div>
              </div>
            </section>
          </fieldset>

          {/* Bottom actions */}
          <div className="flex flex-wrap justify-end gap-3 pb-8">
            <Link
              href="/dashboard/products"
              className={buttonClass}
            >
              Cancel
            </Link>

            <button
              type="submit"
              disabled={busy || imageBusy}
              className={primaryButton}
            >
              {busy ? (
                <Loader2 className="size-5 animate-spin" />
              ) : (
                <Save size={18} />
              )}

              {busy
                ? "Saving Product..."
                : "Create Product"}
            </button>
          </div>
        </form>
      ) : (

        /* Bulk Create */
        <section className={`${panel} space-y-5`}>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">
                Bulk Product Create
              </h2>

              <p className="mt-1 text-xs text-neutral-500">
                ကုန်ပစ္စည်းများစွာ စာရင်းသွင်းရန်
              </p>
            </div>

            <button
              type="button"
              disabled={busy}
              className={buttonClass}
              onClick={() =>
                setRows((current) => [
                  ...current,
                  makeRow(),
                ])
              }
            >
              <Plus size={17} />
              Add Row
            </button>
          </div>

          {/* Bulk summary */}
          <div className="grid grid-cols-3 gap-3">
            {[
              {
                label: "Total Products",
                value: rows.length,
              },
              {
                label: "Saved",
                value: savedRows,
              },
              {
                label: "Pending",
                value: pendingRows,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl bg-blue-500/5 p-3 dark:bg-blue-500/10"
              >
                <p className="text-xs text-neutral-500">
                  {item.label}
                </p>

                <p className="mt-2 text-xl font-semibold tabular-nums">
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          {/* Bulk table */}
          <div className="w-full min-w-0 overflow-x-auto">
            <table className="w-full min-w-[1400px] text-sm">

              <thead>
                <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500 dark:border-white/10">
                  {[
                    "#",
                    "SKU",
                    "Product Name",
                    "Barcode",
                    "Category",
                    "Unit",
                    "Price",
                    "Stock",
                    "Discount",
                    "Status",
                    "Action",
                  ].map((label) => (
                    <th
                      key={label}
                      className="px-2 py-3 font-semibold"
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {rows.map((row, index) => {
                  const disabled =
                    busy ||
                    row.status === "success";

                  const fields: FieldKey[] = [
                    "sku",
                    "product_name",
                    "barcode",
                    "category",
                    "unit",
                    "product_price",
                    "product_quantity_amount",
                    "product_discount",
                  ];

                  return (
                    <tr
                      key={row.id}
                      className="border-b border-neutral-100 align-top dark:border-white/5"
                    >
                      <td className="px-2 py-5 text-xs">
                        {index + 1}
                      </td>

                      {fields.map((field) => (
                        <td
                          key={field}
                          className="p-2"
                        >
                          {field === "unit" ? (
                            <div className="min-w-36">
                              <UnitSelect
                                value={row.unit}
                                disabled={disabled}
                                onChange={(value) =>
                                  updateRow(
                                    row.id,
                                    "unit",
                                    value
                                  )
                                }
                              />
                            </div>
                          ) : field === "category" ? (
                            <div className="min-w-36">
                              <CategorySelect
                                value={row.category}
                                disabled={disabled}
                                onChange={(value) =>
                                  updateRow(
                                    row.id,
                                    field,
                                    value
                                  )
                                }
                              />
                            </div>
                          ) : (
                            <input
                              aria-label={`${field} ${index + 1}`}
                              disabled={disabled}
                              value={row[field]}
                              type={
                                [
                                  "product_price",
                                  "product_quantity_amount",
                                  "product_discount",
                                ].includes(field)
                                  ? "number"
                                  : "text"
                              }
                              min="0"
                              step="0.01"
                              className={`${inputClass} ${
                                field === "product_name"
                                  ? "min-w-48"
                                  : "min-w-28"
                              }`}
                              onChange={(event) =>
                                updateRow(
                                  row.id,
                                  field,
                                  event.target.value
                                )
                              }
                            />
                          )}
                        </td>
                      ))}

                      {/* Status */}
                      <td className="min-w-32 p-2">
                        {row.status === "success" ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-600">
                            <CheckCircle2 size={15} />
                            Saved
                          </span>
                        ) : row.status === "error" ? (
                          <p className="max-w-48 text-xs text-red-500">
                            {row.error}
                          </p>
                        ) : row.status === "saving" ? (
                          <Loader2 className="size-5 animate-spin text-blue-600" />
                        ) : (
                          <span className="text-xs text-neutral-400">
                            Pending
                          </span>
                        )}
                      </td>

                      {/* Action */}
                      <td className="p-2">
                        <button
                          type="button"
                          disabled={disabled}
                          aria-label={`Remove row ${index + 1}`}
                          onClick={() =>
                            removeRow(row.id)
                          }
                          className="rounded-lg p-3 text-red-500 hover:bg-red-500/10 disabled:opacity-30"
                        >
                          <Trash2 size={17} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {rows.length === 0 && (
              <div className="py-12 text-center text-sm text-neutral-500">
                Add Row ကိုနှိပ်ပြီး ပစ္စည်းထည့်ပါ။
              </div>
            )}
          </div>

          {/* Bulk actions */}
          <div className="flex flex-wrap justify-end gap-3">
            <Link
              href="/dashboard/products"
              className={buttonClass}
            >
              Products
            </Link>

            <button
              type="button"
              disabled={busy || pendingRows === 0}
              onClick={saveBulk}
              className={primaryButton}
            >
              {busy ? (
                <Loader2 className="size-5 animate-spin" />
              ) : (
                <Save size={18} />
              )}

              {busy
                ? "Saving Products..."
                : `Save Products (${pendingRows})`}
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
