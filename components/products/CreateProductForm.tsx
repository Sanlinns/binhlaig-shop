"use client";
import { useMoneyFormatter } from "@/components/currency/CurrencyProvider";
import { CurrencyInput } from "@/components/currency/CurrencyInput";
import { parseMoneyInput } from "@/lib/currency/money";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import JsBarcode from "jsbarcode";
import ProductBarcodeScanner from "@/components/pos/ProductBarcodeScanner";

import {
  ArrowLeft,
  ExternalLink,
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

import { api } from "@/lib/purchases/client";
import type { Product } from "@/lib/purchases/types";

type CreateProductFormProps =
  | { mode?: "standalone" }
  | { mode: "purchase"; initialMaster?: ProductMaster; onCreated: (product: Product) => void; onCancel: () => void };

class ProductCreateError extends Error {
  constructor(message: string, public uncertain: boolean) { super(message); }
}

// Read the same catalog used by the Purchase page; never invent a product ID.
async function findPurchaseProduct(form: ProductForm, confirmedId?: number): Promise<Product | null> {
  const response = await api<unknown>("products");
  const rows = Array.isArray(response) ? response :
    response && typeof response === "object" && "products" in response
      ? response.products : null;
  if (!Array.isArray(rows)) throw new Error("Product API Response မမှန်ပါ။");
  const matches = rows.filter(p => p && typeof p.sku === "string" &&
    p.sku.trim().toLowerCase() === form.sku.trim().toLowerCase());
  if (matches.length !== 1) return null;
  const p = matches[0];
  if (!Number.isSafeInteger(p.id) || p.id <= 0 ||
      typeof p.name !== "string" || p.name.trim() !== form.product_name.trim() ||
      typeof p.unit !== "string" || !p.unit.trim() ||
      typeof p.stock !== "number" || !Number.isFinite(p.stock) || p.stock !== 0 ||
      typeof p.price !== "number" || p.price !== Number(form.product_price) ||
      p.category !== form.category ||
      String(p.barcode ?? "").trim() !== form.barcode.trim()) return null;
  if (confirmedId !== undefined && p.id !== confirmedId) return null;
  if (form.master && p.productMasterId !== form.master.id) return null;
  // Use the server's canonical unit; it may normalize Myanmar unit aliases.
  return { ...p, barcode: p.barcode ?? "" } as Product;
}

export type ProductMaster = {
  id: number;
  productName: string;
  unit: string;
  categoryId: number;
  categoryCode: string;
  categoryName: string;
  productType: "FOOD" | "DRINK" | "SNACK" | "OTHER";
  imagePath?: string | null;
  active: boolean;
};

type ProductForm = {
  master?: ProductMaster;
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

type FieldKey = keyof Omit<ProductForm, "master">;
type BarcodeScanTarget = { kind: "single" } | { kind: "bulk"; id: string };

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
  { value: "BARCODE_PRODUCT", label: "ဘားကုဒ်ပစ္စည်း" },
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

const panel = "min-w-0 rounded-2xl bl-surface-frame p-4 sm:p-5";
const horizonPanel = "min-w-0 rounded-2xl bl-surface-frame p-4 sm:p-5";
const inputClass = "min-h-11 w-full min-w-0 rounded-xl bl-field px-3 text-sm leading-relaxed outline-none transition-colors focus:border-bl-blue focus:ring-2 focus:ring-bl-blue/20 disabled:opacity-50 read-only:opacity-80";
const buttonClass = "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bl-field px-3 text-sm font-medium transition-colors hover:bg-bl-accent disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-bl-blue";
const primaryButton = "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bl-action px-5 text-sm font-semibold transition enabled:hover:brightness-95 enabled:active:scale-[.98] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-bl-blue";

// Enable only after the deployed product-create API and stock migration
// support three decimal places. This client flag is not authorization.
const PYI_OPENING_STOCK_ENABLED =
  process.env.NEXT_PUBLIC_PRODUCT_PYI_OPENING_ENABLED === "true";

function openingStockPrecision(unit: string): 2 | 3 {
  return PYI_OPENING_STOCK_ENABLED && /^(ပြည်|pyi)$/iu.test(unit.trim())
    ? 3 : 2;
}

function openingStockStep(unit: string): "0.01" | "0.001" {
  return openingStockPrecision(unit) === 3 ? "0.001" : "0.01";
}

function validOpeningStock(value: string, unit: string): boolean {
  const text = value.trim();
  const precision = openingStockPrecision(unit);
  if (!/^\d+(?:\.\d+)?$/.test(text)) return false;
  const [whole, fraction = ""] = text.split(".");
  if (whole.length > 10 || fraction.length > precision) return false;
  const minor = Number(whole + fraction.padEnd(precision, "0"));
  const quantity = Number(text);
  return Number.isSafeInteger(minor) && Number.isFinite(quantity) &&
    quantity >= 0 && minor / (10 ** precision) === quantity;
}

function formatOpeningStock(value: string, unit: string): string {
  if (!validOpeningStock(value, unit)) return "—";
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: openingStockPrecision(unit),
  }).format(Number(value));
}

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
    return "ပစ္စည်းကုဒ် ထည့်ပေးပါ။";
  }

  if (!validateProductUnit(form.unit)) {
    return "ယူနစ် ရွေးချယ်ပေးပါ။";
  }

  if (!validDecimal(form.product_price)) {
    return "ရောင်းဈေး မှားနေပါသည်။";
  }

  if (!validOpeningStock(form.product_quantity_amount, form.unit)) {
    return `အဖွင့်လက်ကျန် မှားနေပါသည်။ ဒသမ ${openingStockPrecision(form.unit)} နေရာအထိသာ ထည့်နိုင်ပါသည်။`;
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
      <p className="text-sm font-medium leading-relaxed text-bl-ink">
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
        aria-label="ပစ္စည်းယူနစ်"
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
            {unit.label.replace(/ \((?:Piece|Viss|Kyattha|Pyi|Pack|Bottle|Carton|Liter|Dozen|Bag|Set|Meter)\)$/u, "")}
          </option>
        ))}

        <option value="__CUSTOM__">
          + စိတ်ကြိုက်ယူနစ်
        </option>
      </select>

      {custom && (
        <input
          aria-label="စိတ်ကြိုက်ယူနစ်"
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
      aria-label="အမျိုးအစား"
      value={value}
      disabled={disabled}
      className={inputClass}
      onChange={(event) =>
        onChange(event.target.value)
      }
    >
      {!CATEGORIES.some(item => item.value === value) && value && <option value={value}>{value}</option>}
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

// Master image is preview-only. Never forward an image URL to the create API.
function masterImageUrl(path?: string | null): string {
  const value = path?.trim();
  if (!value || value.includes("\\") || value.startsWith("//")) return "";
  // Match ProductMasterDashboard: backend-provided image URLs are preview-only.
  const base = process.env.NEXT_PUBLIC_API_BASE_URL || process.env.NEXT_PUBLIC_API_URL || "";
  try {
    const url = base ? new URL(value, base) : new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return "";
    return url.href;
  } catch {
    return value.startsWith("/") && !value.startsWith("//") ? value : "";
  }
}

function isProductMaster(value: unknown): value is ProductMaster {
  if (!value || typeof value !== "object") return false;
  const m = value as ProductMaster;
  return Number.isSafeInteger(m.id) && m.id > 0 &&
    Number.isSafeInteger(m.categoryId) && m.categoryId > 0 &&
    typeof m.productName === "string" && !!m.productName.trim() &&
    typeof m.unit === "string" && !!validateProductUnit(m.unit) &&
    typeof m.categoryCode === "string" && !!m.categoryCode.trim() &&
    typeof m.categoryName === "string" &&
    ["FOOD", "DRINK", "SNACK", "OTHER"].includes(m.productType) &&
    (m.imagePath == null || typeof m.imagePath === "string") && m.active === true;
}

function applyMaster<T extends ProductForm>(form: T, master: ProductMaster | undefined): T {
  if (!master) return { ...form, master: undefined };
  return { ...form, master, product_name: master.productName, unit: master.unit, category: master.categoryCode };
}

function ProductMasterSelect({ selected, disabled, onSelect }: {
  selected?: ProductMaster;
  disabled?: boolean;
  onSelect: (master: ProductMaster | undefined) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(0);
  const [items, setItems] = useState<ProductMaster[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setLoading(true);
    setItems([]);
    setError("");
    const timer = window.setTimeout(async () => {
      try {
        const q = new URLSearchParams({ active: "true", page: String(page), size: "20", search: search.trim() });
        const response = await fetch(`/api/product-masters?${q}`, { credentials: "same-origin", cache: "no-store", signal: controller.signal });
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(typeof data?.message === "string" ? data.message : `Master API HTTP ${response.status}`);
        if (!data || !Array.isArray(data.content) || !data.content.every(isProductMaster) || !Number.isSafeInteger(data.totalPages) || data.totalPages < 0) throw new Error("အခြေခံပစ္စည်းစာရင်း အချက်အလက် မမှန်ပါ။");
        if (controller.signal.aborted) return;
        setItems(data.content);
        setPages(data.totalPages);
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "အခြေခံပစ္စည်းစာရင်း ဖတ်၍မရပါ။");
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 250);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [open, search, page, reload]);
  return (
    <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={disabled} aria-expanded={open} className={`${buttonClass} min-w-0 flex-1 justify-start`} onClick={() => setOpen(v => !v)}>
          <Layers size={16} className="shrink-0 text-bl-blue" />
          <span className="truncate">{selected ? selected.productName : "အခြေခံပစ္စည်း ရွေးပါ"}</span>
        </button>
        {selected && <button type="button" disabled={disabled} className={buttonClass} onClick={() => { onSelect(undefined); setOpen(false); }}>ကိုယ်တိုင်ထည့်ရန်</button>}
      </div>
      {open && <div className="space-y-2 rounded-xl border border-blue-500/20 bg-blue-500/5 p-2">
        <input aria-label="အခြေခံပစ္စည်း ရှာရန်" value={search} disabled={disabled} maxLength={255} placeholder="အမည် / အမျိုးအစား" className={inputClass} onChange={e => { setSearch(e.target.value); setPage(0); }} onKeyDown={e => { if (e.key === "Enter") e.preventDefault(); }} />
        {loading ? <p role="status" className="flex gap-2 p-2 text-xs"><Loader2 size={16} className="animate-spin" /> ရယူနေပါသည်…</p> : error ? <div role="alert" className="space-y-2 text-xs text-red-600 dark:text-red-300"><p>{error}</p><button type="button" disabled={disabled} className={buttonClass} onClick={() => setReload(v => v + 1)}>ပြန်စမ်းရန်</button></div> : <div className="max-h-52 space-y-1 overflow-y-auto overscroll-contain">{items.map(m => <button key={m.id} type="button" disabled={disabled} className="flex w-full min-w-0 items-center gap-2 rounded-lg bg-white p-2 text-left hover:bg-blue-100 dark:bg-neutral-900 dark:hover:bg-blue-950" onClick={() => { onSelect(m); setOpen(false); }}><MasterThumbnail master={m}/><span className="min-w-0 flex-1"><span className="block break-words text-sm font-medium">{m.productName}</span><span className="block text-xs text-neutral-500">{m.unit} · {m.categoryName}</span></span>{selected?.id === m.id && <CheckCircle2 size={17} className="text-bl-blue"/>}</button>)}{items.length === 0 && <p className="p-2 text-xs text-neutral-500">အခြေခံပစ္စည်း မတွေ့ပါ။</p>}</div>}
        <div className="flex items-center justify-between gap-2 text-xs"><button type="button" disabled={disabled || loading || page === 0} className={buttonClass} onClick={() => setPage(p => p - 1)}>ယခင်</button><span>{page + 1} / {Math.max(1, pages)}</span><button type="button" disabled={disabled || loading || page + 1 >= pages} className={buttonClass} onClick={() => setPage(p => p + 1)}>နောက်တစ်မျက်နှာ</button></div>
        <Link href="/dashboard/products/masters" target="_blank" rel="noopener noreferrer" className="block text-xs font-medium text-bl-blue">အခြေခံပစ္စည်းစီမံရန် ↗</Link>
      </div>}
    </div>
  );
}

function MasterThumbnail({ master }: { master: ProductMaster }) {
  const url = masterImageUrl(master.imagePath);
  const [failed, setFailed] = useState("");
  return <div className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-blue-500/10">{url && failed !== url ? <img src={url} alt={master.productName} className="h-full w-full object-contain" onError={() => setFailed(url)} /> : <Package size={20} className="text-blue-500/60"/>}</div>;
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
        <p className="text-xs text-slate-600">
          ဘားကုဒ် မရှိသေးပါ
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

  if (product.master) {
    body.set("productMasterId", String(product.master.id));
    body.set("product_type", product.master.productType);
  }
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
    throw new ProductCreateError(
      data?.message || `API Error: ${response.status}`,
      ![400, 401, 403, 404, 405, 409, 413, 415, 422].includes(response.status)
    );
  }

  if (!data?.ok) {
    throw new Error(
      "သိမ်းဆည်းမှုကို အတည်မပြုနိုင်ပါ။ Product List ကို စစ်ဆေးပါ။"
    );
  }

  if (product.master && (!data.product || data.product.productMasterId !== product.master.id)) {
    throw new ProductCreateError("Master ချိတ်ဆက်မှုကို အတည်မပြုနိုင်ပါ။ Product List မှ SKU စစ်ပြီးမှ ဆက်လုပ်ပါ။ ထပ်မသိမ်းပါနှင့်။", true);
  }
  return data;
}

export default function CreateProductForm(props: CreateProductFormProps = {}) {
  const { config: currency, formatMoney } = useMoneyFormatter();
  const validateShopProduct = (product: ProductForm) => parseMoneyInput(product.product_price, currency) === null ? "ရောင်းဈေး မှန်ကန်စွာ ထည့်ပါ။" : validateForm(product);
  const purchaseMode = props.mode === "purchase";
  const reduceMotion = useReducedMotion();
  const sectionPanel = purchaseMode ? panel : "min-w-0";
  const initialMaster = props.mode === "purchase" ? props.initialMaster : undefined;
  const masterPurchase = Boolean(initialMaster);
  const [pendingProduct, setPendingProduct] = useState<ProductForm | null>(null);
  const [checking, setChecking] = useState(false);
  const pendingRef = useRef<ProductForm | null>(null);

  useEffect(() => {
    if (!pendingProduct && !checking) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pendingProduct, checking]);

  async function checkCreatedProduct() {
    const pending = pendingRef.current;
    if (!pending || savingRef.current) return;
    savingRef.current = true;
    setChecking(true);
    setError("");
    try {
      const product = await findPurchaseProduct(pending);
      if (!product) throw new Error("Product ကို အတည်မပြုနိုင်သေးပါ။ SKU ဖြင့် Product List မှာ စစ်ဆေးပါ။ ထပ်မသိမ်းပါနှင့်။");
      pendingRef.current = null;
      setPendingProduct(null);
      if (props.mode === "purchase") props.onCreated(product);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Product စစ်ဆေး၍ မရပါ။");
    } finally {
      savingRef.current = false;
      setChecking(false);
    }
  }

  const router = useRouter();

  const [mode, setMode] = useState<
    "single" | "bulk"
  >("single");

  const [form, setForm] = useState<ProductForm>(() => initialMaster ? applyMaster({ ...INITIAL_FORM, product_price: "0" }, initialMaster) : { ...INITIAL_FORM });

  const [rows, setRows] = useState<BulkRow[]>([]);
  const [barcodeTarget, setBarcodeTarget] = useState<BarcodeScanTarget | null>(null);
  const barcodeInputRef = useRef<HTMLInputElement>(null);

  const [image, setImage] =
    useState<File | null>(null);

  const [preview, setPreview] = useState("");
  const [failedMasterImage, setFailedMasterImage] = useState("");
  const inheritedImage = masterImageUrl(form.master?.imagePath);
  const displayPreview = preview || (inheritedImage !== failedMasterImage ? inheritedImage : "");
  const masterImageFailed = Boolean(!image && form.master?.imagePath && (!inheritedImage || failedMasterImage === inheritedImage));

  function chooseMaster(master: ProductMaster | undefined) {
    if (initialMaster || savingRef.current || pendingRef.current || imageBusy) return;
    setForm(current => applyMaster(current, master));
    setImage(null);
    setPreview("");
    setFailedMasterImage("");
    setError("");
  }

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
    setForm((current) => current.master && ["product_name", "unit", "category"].includes(field) ? current : ({
      ...current,
      [field]: value,
    }));
  }

  // Reuse the POS full-frame camera scanner. Keep the original string,
  // including leading zeros, rather than converting it to a number.
  function openBarcodeCamera(target: BarcodeScanTarget) {
    if (savingRef.current || busy || imageBusy || checking || pendingRef.current) return;
    if (target.kind === "bulk" && !rows.some(row => row.id === target.id && row.status !== "success" && row.status !== "saving")) return;
    setBarcodeTarget(target);
  }

  function closeBarcodeCamera() {
    setBarcodeTarget(null);
  }

  function manualBarcodeEntry() {
    const target = barcodeTarget;
    setBarcodeTarget(null);
    window.requestAnimationFrame(() => {
      if (target?.kind === "bulk") document.getElementById(`bulk-barcode-${target.id}`)?.focus();
      else barcodeInputRef.current?.focus();
    });
  }

  function handleBarcodeRead(raw: string): string | null {
    if (!barcodeTarget || savingRef.current || busy || imageBusy || checking || pendingRef.current) {
      return "Product Form အခြေအနေ ပြောင်းသွားပါသည်။ ပြန်ဖွင့်ပြီး စမ်းပါ။";
    }
    const value = raw.trim();
    if (!value || value.length > 64 || Array.from(value).some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) {
      return "Barcode အချက်အလက် မမှန်ပါ။ အခြား Barcode ပြန်ဖတ်ပါ။";
    }
    if (barcodeTarget.kind === "bulk") {
      const targetId = barcodeTarget.id;
      const row = rows.find(item => item.id === targetId);
      if (!row || row.status === "success" || row.status === "saving") {
        return "ဒီ Product Row ကို ပြင်ဆင်၍ မရတော့ပါ။";
      }
      if (rows.some(item => item.id !== row.id && item.barcode.trim() === value)) {
        return "ဒီ Barcode ကို Bulk Product Row တစ်ခုတွင် အသုံးပြုပြီးပါပြီ။";
      }
      updateRow(row.id, "barcode", value);
    } else {
      setField("barcode", value);
    }
    setError("");
    setBarcodeTarget(null);
    return null;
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
          : "ပုံတင်၍မရပါ။"
      );
    } finally {
      setImageBusy(false);
    }
  }

  function changeMode(next: "single" | "bulk") {
    if (busy || imageBusy || barcodeTarget) return;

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

    if (savingRef.current || imageBusy || pendingRef.current || barcodeTarget) return;

    if (masterPurchase && (process.env.NEXT_PUBLIC_PURCHASE_PENDING_PRICE_ENABLED !== "true" || form.master?.id !== initialMaster?.id || form.product_price !== "0" || form.product_discount !== "0")) {
      setError("Pending-price product creation is not enabled or master data changed."); return;
    }
    const validation = validateShopProduct(form);

    if (validation) {
      setError(validation);
      return;
    }

    savingRef.current = true;
    setBusy(true);
    setError("");
    setSuccess("");

    try {
      if (props.mode === "purchase") {
        const payload = { ...form, product_quantity_amount: "0" };
        // Check the existing catalog before attempting creation. The server
        // must still enforce shop-scoped SKU uniqueness atomically.
        const catalog = await api<unknown>("products");
        if (!Array.isArray(catalog)) {
          throw new Error("Product API Response မမှန်ပါ။");
        }
        if (initialMaster) {
          if (!catalog.every(item => item && (item.productMasterId === null || (Number.isSafeInteger(item.productMasterId) && item.productMasterId > 0)))) throw new Error("Product API မှ productMasterId မပါသေးပါ။");
          if (catalog.some(item => item.productMasterId === initialMaster.id)) throw new Error("ဒီ Master အတွက် Product ရှိပြီးပါပြီ။ Dialog ပိတ်ပြီး Master ကို ပြန်ရွေးပါ။");
        }
        if (catalog.some((item) => item && typeof item.sku === "string" &&
          item.sku.trim().toLowerCase() === payload.sku.trim().toLowerCase())) {
          throw new Error("ဒီ SKU ကို အသုံးပြုပြီးဖြစ်ပါသည်။ မူလပစ္စည်းကို ရွေးချယ်ပါ။");
        }
        // Keep the original API, original multipart fields and image upload.
        pendingRef.current = payload;
        setPendingProduct(payload);
        let confirmedId: number | undefined;
        try {
          const created = await createProduct(payload, image);
          confirmedId = Number.isSafeInteger(created?.product?.id) ? created.product.id : undefined;
        } catch (err) {
          if (err instanceof ProductCreateError && !err.uncertain) {
            pendingRef.current = null;
            setPendingProduct(null);
          }
          throw err;
        }
        const product = await findPurchaseProduct(payload, confirmedId);
        if (!product) throw new Error("Product သိမ်းပြီးဖြစ်နိုင်ပါသည်။ စာရင်းမှ SKU ကို ပြန်စစ်ပါ။ ထပ်မသိမ်းပါနှင့်။");
        pendingRef.current = null;
        setPendingProduct(null);
        props.onCreated(product);
      } else {
        await createProduct(form, image);
        router.push("/dashboard/products?created=1");
        router.refresh();
      }

    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "ပစ္စည်းသိမ်း၍မရပါ။"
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
        row.status !== "success" && !(row.master && ["product_name", "unit", "category"].includes(field))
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

  function chooseRowMaster(id: string, master: ProductMaster | undefined) {
    if (savingRef.current) return;
    setRows(current => current.map(row => row.id === id && row.status !== "success" ? { ...applyMaster(row, master), status: "idle", error: undefined } : row));
  }

  function removeRow(id: string) {
    setRows((current) =>
      current.filter((row) => row.id !== id)
    );
  }

  // Bulk create
  async function saveBulk() {
    if (savingRef.current || barcodeTarget) return;

    const pending = rows.filter(
      (row) => row.status !== "success"
    );

    if (!pending.length) return;

    const invalidRows = pending.filter(
      (row) => validateShopProduct(row)
    );

    if (invalidRows.length > 0) {
      setRows((current) =>
        current.map((row) => {
          if (row.status === "success") {
            return row;
          }

          const validation = validateShopProduct(row);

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
                        : "သိမ်းဆည်း၍မရပါ။",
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

  const formActions = (
    <>
            {props.mode === "purchase" ? (
              <button type="button" disabled={busy || imageBusy || checking || Boolean(pendingProduct)} onClick={props.onCancel} className={buttonClass}>ပယ်ဖျက်မည်</button>
            ) : (
              <Link href="/dashboard/products" className={buttonClass}>ပယ်ဖျက်မည်</Link>
            )}

            <button
              type="submit"
              disabled={busy || imageBusy || checking || Boolean(pendingProduct)}
              className={primaryButton}
            >
              {busy ? (
                <Loader2 className="size-5 animate-spin" />
              ) : (
                <Save size={18} />
              )}

              {busy
                ? "သိမ်းဆည်းနေပါသည်…"
                : purchaseMode ? "သိမ်းပြီး ဝယ်ယူရန်" : "ပစ္စည်းသိမ်းမည်"}
            </button>
    </>
  );

  return (
    <div lang="my" style={purchaseMode ? { display: "flex", flexDirection: "column", flex: "1 1 0%", minHeight: 0, overflow: "hidden" } : undefined} className={`w-full min-w-0 ${purchaseMode ? "flex min-h-0 flex-1 flex-col gap-2 overflow-hidden text-neutral-950 dark:text-neutral-50 [&_input]:text-base [&_select]:text-base [&_textarea]:text-base" : "mx-auto max-w-[1840px] space-y-4 text-bl-ink [&_.text-neutral-500]:text-bl-muted [&_.text-neutral-400]:text-bl-muted [&_input]:min-w-0 [&_select]:min-w-0"}`}>

      {!purchaseMode && <>
      <header className="flex flex-wrap items-center justify-between gap-3 pb-1">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/dashboard/products" aria-label="ပစ္စည်းစာရင်းသို့ ပြန်သွားရန်" className={buttonClass}><ArrowLeft size={19}/></Link>
          <h1 className="text-[clamp(1.45rem,2.6vw,2.55rem)] font-bold leading-relaxed tracking-tight">ပစ္စည်းအသစ်ထည့်ရန်</h1>
        </div>
        <nav aria-label="ကုန်ပစ္စည်း စီမံရန်" className="flex flex-wrap gap-2">
          <Link href="/dashboard/products/categories" target="_blank" rel="noopener noreferrer" className={buttonClass}>
            <Layers size={17}/> အမျိုးအစားများ <ExternalLink size={13}/>
          </Link>
          <Link href="/dashboard/products/masters" target="_blank" rel="noopener noreferrer" className={buttonClass}>
            <Boxes size={17}/> အခြေခံစာရင်းများ <ExternalLink size={13}/>
          </Link>
        </nav>
      </header>
      <nav aria-label="စာရင်းသွင်းပုံရွေးရန်" className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-2xl bl-panel p-1">
        {([{id:"single",label:"တစ်မျိုးချင်း",icon:Package},{id:"bulk",label:"အများအပြား",icon:Layers}] as const).map(item => (
          <button key={item.id} type="button" aria-pressed={mode===item.id} disabled={busy||imageBusy}
            onClick={()=>changeMode(item.id)}
            className={"relative isolate inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition disabled:opacity-50 "+(mode===item.id?"text-bl-blue":"text-bl-muted hover:text-bl-ink")}>
            <item.icon size={18}/>{item.label}
            {mode===item.id && <motion.span layoutId="product-create-active-mode" className="absolute inset-0 -z-10 rounded-xl bl-selected" transition={reduceMotion?{duration:0}:{type:"spring",stiffness:420,damping:35}}/>}
          </button>
        ))}
      </nav>

      </>}

      {/* Error message */}
      {!purchaseMode && error && (
        <div
          role="alert"
          className={`flex items-start gap-3 rounded-xl bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-300 ${purchaseMode ? "mx-3 max-h-[20dvh] shrink-0 overflow-y-auto" : ""}`}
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
          style={purchaseMode ? { display: "grid", gridTemplateRows: "minmax(0, 1fr) auto", flex: "1 1 0%", minHeight: 0, overflow: "hidden" } : undefined}
          className={purchaseMode ? "flex min-h-0 flex-1 flex-col overflow-hidden" : "space-y-4"}
        >
          {/* Scroll a normal block, not the browser's special fieldset box. */}
          <div
            style={purchaseMode ? { minHeight: 0, minWidth: 0, overflowY: "auto", overflowX: "hidden", overscrollBehavior: "contain" } : undefined}
            className={purchaseMode ? "p-3" : undefined}
          >
          {purchaseMode && <div className="space-y-2">
      {purchaseMode && pendingProduct && (
        <div role="alert" className="mx-3 mt-2 max-h-[24dvh] shrink-0 space-y-2 overflow-y-auto rounded-xl bg-amber-500/10 p-3 text-sm">
          <p>ပစ္စည်း အခြေအနေ စစ်ဆေးရန် · ပစ္စည်းကုဒ်: {pendingProduct.sku}</p>
          <p>တောင်းဆိုမှုအသစ် ထပ်မပို့ပါနှင့်။</p>
          <button type="button" disabled={busy || checking} onClick={() => void checkCreatedProduct()} className={buttonClass}>
            {checking ? "စစ်ဆေးနေပါသည်…" : "Product အခြေအနေ စစ်ဆေးမည်"}
          </button>
        </div>
      )}
      {/* Error message */}
      {error && (
        <div
          role="alert"
          className={`flex items-start gap-3 rounded-xl bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-300 ${purchaseMode ? "mx-3 max-h-[20dvh] shrink-0 overflow-y-auto" : ""}`}
        >
          <AlertCircle className="size-5 shrink-0" />

          <p>{error}</p>
        </div>
      )}

          </div>}
          <fieldset
            disabled={busy || imageBusy || Boolean(pendingProduct) || checking}
            className={purchaseMode ? "m-0 min-w-0 border-0 p-0" : "min-w-0 space-y-4"}
          >
            <div className={`grid min-w-0 items-start gap-4 ${purchaseMode ? "grid-cols-1 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]" : "gap-4 lg:grid-cols-[minmax(0,1.68fr)_minmax(0,1fr)]"}`}>

            <div className={purchaseMode ? "contents" : "min-w-0 space-y-4 rounded-2xl bl-surface-frame p-4 sm:p-5 lg:col-start-1 lg:row-start-1"}>
              {/* Product information */}
              <section className={`${sectionPanel} ${purchaseMode ? "space-y-3 md:col-start-1 md:row-start-1 md:row-span-2" : "space-y-3"}`}>
                <div className="flex items-center gap-2">
                  <Package className="size-5 text-bl-blue" />

                  <h2 className="text-lg font-semibold leading-relaxed">
                    ကုန်ပစ္စည်း အချက်အလက်
                  </h2>
                </div>

                <Field label="အခြေခံပစ္စည်းစာရင်း">
                  <ProductMasterSelect selected={form.master} disabled={masterPurchase || busy || imageBusy || Boolean(pendingProduct) || checking} onSelect={chooseMaster}/>
                  <p className="text-xs text-neutral-500">{masterPurchase ? "Purchase မှ ရွေးထားသော Master ဖြစ်ပါသည်။" : "အခြေခံပစ္စည်းရွေးလျှင် အမည်၊ ယူနစ်၊ အမျိုးအစားနှင့် ပုံကို အလိုအလျောက်ဖြည့်မည်။ သို့မဟုတ် ကိုယ်တိုင်ထည့်နိုင်ပါသည်။"}</p>
                </Field>
                <Field label="ကုန်ပစ္စည်းအမည် *">
                  <input
                    aria-label="ကုန်ပစ္စည်းအမည်"
                    required
                    maxLength={255}
                    value={form.product_name}
                    readOnly={Boolean(form.master)}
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

                <div className={purchaseMode?"grid gap-4 md:grid-cols-2":"grid gap-3 sm:grid-cols-2"}>
                  <Field label="ပစ္စည်းကုဒ် *">
                    <div className="flex gap-2">
                      <input
                        aria-label="ပစ္စည်းကုဒ်"
                        required
                        maxLength={64}
                        value={form.sku}
                        placeholder="ပစ္စည်းကုဒ်"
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
                        aria-label="ပစ္စည်းကုဒ် ဖန်တီးရန်"
                        title="ပစ္စည်းကုဒ် ဖန်တီးရန်"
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

                  <Field label="ဘားကုဒ်">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <input
                        ref={barcodeInputRef}
                        aria-label="ဘားကုဒ်"
                        autoCapitalize="none"
                        spellCheck={false}
                        autoComplete="off"
                        maxLength={64}
                        value={form.barcode}
                        placeholder="ဘားကုဒ်ဖတ်ပါ သို့မဟုတ် ထည့်ပါ"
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
                        title="ဘားကုဒ်ဖန်တီးရန်"
                        aria-label="ဘားကုဒ်ဖန်တီးရန်"
                        className={buttonClass+" px-2"}
                        onClick={() =>
                          setField(
                            "barcode",
                            generateBarcode()
                          )
                        }
                      >
                        <Barcode size={18} />
                      </button>

                      <button
                        type="button"
                        title="မူလဘားကုဒ်ကို ကင်မရာဖြင့်ဖတ်ရန်"
                        aria-label="ကင်မရာဖြင့် ဘားကုဒ်ဖတ်ရန်"
                        className="grid size-11 shrink-0 place-items-center rounded-lg bg-blue-500/10 text-bl-blue transition-colors hover:bg-blue-500/20 focus-visible:outline-2 focus-visible:outline-blue-500 disabled:opacity-50 "
                        onClick={() => openBarcodeCamera({ kind: "single" })}
                      >
                        <Camera size={19} />
                      </button>
                    </div>
                    <p className="text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
                      မူလဘားကုဒ်ရှိပါက ကင်မရာဖြင့်ဖတ်ပါ သို့မဟုတ် ရိုက်ထည့်ပါ။ မရှိပါက ဘားကုဒ်ခလုတ်ဖြင့် ဖန်တီးပါ။
                    </p>
                  </Field>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                <Field label="အမျိုးအစား">
                  {form.master ? <input aria-label="အမျိုးအစား" readOnly value={`${form.master.categoryName} (${form.category})`} className={inputClass}/> : <CategorySelect
                    value={form.category}
                    onChange={(value) =>
                      setField("category", value)
                    }
                  />}
                </Field>

                {/* Unit */}
                <Field label="ယူနစ် *">
                  {form.master ? <input aria-label="ပစ္စည်းယူနစ်" readOnly value={form.unit} className={inputClass}/> : <UnitSelect
                    key="manual-unit"
                    required
                    value={form.unit}
                    onChange={(value) =>
                      setField("unit", value)
                    }
                  />}
                </Field>
                </div>

                {purchaseMode && (
                <Field label="မှတ်ချက်">
                  <textarea
                    aria-label="ကုန်ပစ္စည်းမှတ်ချက်"
                    value={form.note}
                    placeholder="ကုန်ပစ္စည်းဆိုင်ရာ မှတ်ချက်..."
                    className={`${inputClass} resize-y py-3 ${purchaseMode ? "min-h-16" : "min-h-28"}`}
                    onChange={(event) =>
                      setField(
                        "note",
                        event.target.value
                      )
                    }
                  />
                </Field>
                )}
              </section>

            {/* Pricing and inventory */}
            <section className={`${sectionPanel} ${purchaseMode ? "space-y-3 md:col-start-2 md:row-start-2" : "space-y-3 border-t border-bl-border pt-3"}`}>
              <div className="flex items-center gap-2">
                <CircleDollarSign className="size-5 text-bl-blue" />

                <h2 className="text-lg font-semibold leading-relaxed">
                  ရောင်းဈေးနှင့် အဖွင့်လက်ကျန်
                </h2>
              </div>

              <div className={`grid ${purchaseMode ? "grid-cols-2 gap-3" : "gap-4 sm:grid-cols-3"}`}>

                {/* Selling price */}
                <Field
                  label={`${masterPurchase ? "ရောင်းဈေး · သတ်မှတ်ရန်ကျန်" : `ရောင်းဈေး / ${form.unit || "ယူနစ်"} *`} (${currency.currencySymbol})`}
                >
                  <CurrencyInput aria-label={`ရောင်းဈေး (${currency.currencySymbol})`} readOnly={masterPurchase} required value={form.product_price} placeholder={currency.currencyDecimalDigits ? "0.00" : "0"} className={`${inputClass} text-right tabular-nums`} onValueChange={value => setField("product_price", value)} />
                </Field>

                {/* Opening stock */}
                <Field
                  label={`အဖွင့်လက်ကျန် / ${form.unit || "ယူနစ်"}`}
                >
                  <input
                    aria-label="အဖွင့်လက်ကျန်"
                    readOnly={purchaseMode}
                    required
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step={openingStockStep(form.unit)}
                    value={
                      form.product_quantity_amount
                    }
                    className={`${inputClass} text-right tabular-nums`}
                    onChange={(event) => {
                      if (!purchaseMode) setField("product_quantity_amount", event.target.value);
                    }}
                  />
                  {!purchaseMode && /^(ပြည်|pyi)$/iu.test(form.unit.trim()) && (
                    <p className="text-xs text-neutral-500">
                      {openingStockPrecision(form.unit) === 3
                        ? "ဥပမာ 10.125 ပြည် · ဒသမ ၃ နေရာ"
                        : "လက်ရှိ Backend အတွက် ဒသမ ၂ နေရာအထိသာ ထည့်နိုင်ပါသည်။"}
                    </p>
                  )}
                </Field>

                {/* Discount */}
                <Field label="လျှော့ဈေး">
                  <input
                    aria-label="လျှော့ဈေး"
                    readOnly={masterPurchase}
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

              {purchaseMode ? (
                <p className="rounded-lg bg-blue-500/5 p-2 text-xs text-neutral-500 dark:bg-blue-500/10">ဝယ်ယူမှုအတည်ပြုပြီးမှ လက်ကျန်တိုးပါမည်။ {masterPurchase && "အတည်ပြုပြီးမှ ရောင်းဈေးသတ်မှတ်ပါ။"}</p>
              ) : null}
            </section>

              {!purchaseMode && (
                <div className="min-w-0 space-y-3">
                <Field label="မှတ်ချက်">
                  <textarea
                    aria-label="ကုန်ပစ္စည်းမှတ်ချက်"
                    value={form.note}
                    placeholder="ကုန်ပစ္စည်းဆိုင်ရာ မှတ်ချက်..."
                    className={`${inputClass} resize-y py-3 ${purchaseMode ? "min-h-16" : "min-h-20"}`}
                    onChange={(event) =>
                      setField(
                        "note",
                        event.target.value
                      )
                    }
                  />
                </Field>
                <div className="flex flex-wrap justify-end gap-3 border-t border-bl-border pt-4">
                  {formActions}
                </div>
                </div>
              )}
            </div>
              {/* Product image */}
              <section className={`${sectionPanel} ${purchaseMode ? "space-y-2 md:col-start-2 md:row-start-1" : "space-y-3 rounded-2xl bl-surface-frame p-4 sm:p-5 lg:col-start-2 lg:row-start-1"}`}>
                <h2 className="text-lg font-semibold leading-relaxed">
                  ကုန်ပစ္စည်းပုံ
                </h2>

                <button
                  type="button"
                  aria-label="ကုန်ပစ္စည်းပုံ ရွေးရန်"
                  style={purchaseMode ? { height: 120, maxHeight: 120, aspectRatio: "auto" } : undefined}
                  onClick={() =>
                    uploadRef.current?.click()
                  }
                  className={`relative flex w-full items-center justify-center overflow-hidden rounded-xl border border-dashed border-bl-border bg-bl-field   ${purchaseMode ? "h-28 md:h-32" : "aspect-[16/10] min-h-40 max-h-[320px]"}`}
                >
                  {imageBusy ? (
                    <Loader2 className="size-8 animate-spin text-bl-blue" />
                  ) : displayPreview ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      key={displayPreview}
                      src={displayPreview}
                      onError={() => { if (!preview) setFailedMasterImage(inheritedImage); }}
                      alt="ကုန်ပစ္စည်းပုံ နမူနာ"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className="space-y-3 text-center text-neutral-400">
                      <ImagePlus className="mx-auto size-12" />

                      <p className="text-xs">
                        ကုန်ပစ္စည်းပုံ ရွေးရန်
                      </p>

                      <p className="text-[10px]">
                        JPG / PNG / WEBP
                      </p>
                    </div>
                  )}
                </button>

                {form.master && <p className="text-xs text-neutral-500">{image ? "အခြေခံပုံအစား ပစ္စည်း၏ ကိုယ်ပိုင်ပုံအသစ် အသုံးပြုမည်" : inheritedImage ? "သိမ်းဆည်းချိန် အခြေခံပစ္စည်းပုံ ချိတ်ဆက်မည်" : "အခြေခံပုံမရှိပါ။ ပုံအသစ်ထည့်နိုင်ပါသည်။"}</p>}
                {masterImageFailed && (
                  <div role="alert" className="space-y-2 rounded-lg bg-amber-500/10 p-2 text-xs text-amber-700 dark:text-amber-300">
                    <p>အခြေခံပုံ ဖော်ပြ၍မရပါ။ ပုံလိပ်စာနှင့် ကွန်ရက်ကို စစ်ဆေးပါ။</p>
                    {inheritedImage && <button type="button" className={buttonClass} onClick={() => setFailedMasterImage("")}>ပုံပြန်ရယူရန်</button>}
                  </div>
                )}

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
                    ပုံတင်ရန်
                  </button>

                  <button
                    type="button"
                    className={`${buttonClass} flex-1`}
                    onClick={() =>
                      cameraRef.current?.click()
                    }
                  >
                    <Camera size={16} />
                    ကင်မရာ
                  </button>

                  {image && (
                    <button
                      type="button"
                      aria-label="ပုံဖယ်ရှားရန်"
                      className={`${buttonClass} text-red-500`}
                      onClick={() => setImage(null)}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-semibold">
                    ဘားကုဒ် နမူနာ
                  </h3>

                  <BarcodePreview
                    value={form.barcode}
                  />
                </div>
                {!purchaseMode && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bl-selected px-3 py-3">
                      <span className="text-sm font-medium">စုစုပေါင်းတန်ဖိုး (ခန့်မှန်း)</span>
                      <strong className="break-words text-xl font-bold tabular-nums text-bl-blue sm:text-2xl">
                        {parseMoneyInput(form.product_price,currency)!==null && validOpeningStock(form.product_quantity_amount,form.unit) ? formatMoney(retailStockValue) : "—"}
                      </strong>
                    </div>
                    <section aria-label="သိမ်းမည့်ပစ္စည်း အနှစ်ချုပ်" className="rounded-xl border border-bl-border bg-bl-field p-3">
                      <h3 className="mb-2 text-sm font-semibold">အနှစ်ချုပ်</h3>
                      <dl className="divide-y divide-bl-border text-sm">
                        <div className="flex items-center justify-between gap-3 py-2"><dt className="flex items-center gap-2 text-bl-muted"><Package size={16}/> ပစ္စည်းအမည်</dt><dd className="min-w-0 break-words text-right font-semibold">{form.product_name || "—"}</dd></div>
                        <div className="flex items-center justify-between gap-3 py-2"><dt className="flex items-center gap-2 text-bl-muted"><Scale size={16}/> ယူနစ်</dt><dd className="font-semibold">{form.unit || "—"}</dd></div>
                        <div className="flex items-center justify-between gap-3 py-2"><dt className="flex items-center gap-2 text-bl-muted"><CircleDollarSign size={16}/> ရောင်းဈေး</dt><dd className="font-semibold tabular-nums">{parseMoneyInput(form.product_price,currency)!==null ? formatMoney(Number(form.product_price)) : "—"}</dd></div>
                        <div className="flex items-center justify-between gap-3 py-2"><dt className="flex items-center gap-2 text-bl-muted"><Boxes size={16}/> အဖွင့်လက်ကျန်</dt><dd className="font-semibold tabular-nums">{formatOpeningStock(form.product_quantity_amount, form.unit)} {form.unit}</dd></div>
                      </dl>
                    </section>
                  </div>
                )}
              </section>

            </div>
          </fieldset>
          </div>

          {purchaseMode && (
            <div style={{ flexShrink: 0, minWidth: 0, position: "relative", zIndex: 1 }} className="grid shrink-0 grid-cols-[1fr_2fr] gap-3 border-t border-bl-border bg-bl-surface px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:flex sm:justify-end">
              {formActions}
            </div>
          )}
        </form>
      ) : (

        /* Bulk Create */
        <section className={`${horizonPanel} space-y-5`}>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">
                ပစ္စည်းအများအပြား ထည့်ရန်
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
              စာကြောင်းထည့်ရန်
            </button>
          </div>

          {/* Bulk summary */}
          <div className="grid grid-cols-3 divide-x divide-bl-border border-y border-bl-border py-2  ">
            {[
              {
                label: "ပစ္စည်းစုစုပေါင်း",
                value: rows.length,
              },
              {
                label: "သိမ်းပြီး",
                value: savedRows,
              },
              {
                label: "သိမ်းရန်ကျန်",
                value: pendingRows,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="min-w-0 px-3 py-2 sm:px-5"
              >
                <p className="text-xs text-neutral-500">
                  {item.label}
                </p>

                <p className="mt-2 text-[clamp(1.6rem,2.9vw,2.7rem)] font-medium tabular-nums">
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          {/* Bulk table */}
          <div className="w-full min-w-0 overflow-x-auto">
            <table className="w-full min-w-[1400px] border-collapse text-sm">

              <thead>
                <tr className="border-y border-bl-border text-left text-xs text-[#455775]  dark:text-[#b8c9e1]">
                  {[
                    "#",
                    "ပစ္စည်းကုဒ်",
                    "ကုန်ပစ္စည်းအမည်",
                    "ဘားကုဒ်",
                    "အမျိုးအစား",
                    "ယူနစ်",
                    "ရောင်းဈေး",
                    "လက်ကျန်",
                    "လျှော့ဈေး",
                    "အခြေအနေ",
                    "လုပ်ဆောင်ရန်",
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
                      className="border-b border-bl-border align-top hover:bg-white/25  hover:bg-bl-accent/40"
                    >
                      <td className="px-2 py-5 text-xs">
                        {index + 1}
                      </td>

                      {fields.map((field) => (
                        <td
                          key={field}
                          className="p-2"
                        >
                          {field === "product_name" ? (
                            <div className="min-w-64 space-y-2">
                              <ProductMasterSelect selected={row.master} disabled={disabled} onSelect={master => chooseRowMaster(row.id, master)}/>
                              <input aria-label={`ကုန်ပစ္စည်းအမည် ${index + 1}`} disabled={disabled} readOnly={Boolean(row.master)} value={row.product_name} maxLength={255} className={inputClass} onChange={e => updateRow(row.id, "product_name", e.target.value)}/>
                            </div>
                          ) : field === "unit" ? (
                            <div className="min-w-36">
                              {row.master ? <input readOnly aria-label="ပစ္စည်းယူနစ်" value={row.unit} className={inputClass}/> : <UnitSelect
                                value={row.unit}
                                disabled={disabled}
                                onChange={(value) =>
                                  updateRow(
                                    row.id,
                                    "unit",
                                    value
                                  )
                                }
                              />}
                            </div>
                          ) : field === "category" ? (
                            <div className="min-w-36">
                              {row.master ? <input readOnly aria-label="အမျိုးအစား" value={row.master.categoryName} className={inputClass}/> : <CategorySelect
                                value={row.category}
                                disabled={disabled}
                                onChange={(value) =>
                                  updateRow(
                                    row.id,
                                    field,
                                    value
                                  )
                                }
                              />}
                            </div>
                          ) : field === "barcode" ? (
                            <div className="flex min-w-60 items-center gap-1.5">
                              <input
                                id={`bulk-barcode-${row.id}`}
                                aria-label={`ဘားကုဒ် ${index + 1}`}
                                disabled={disabled}
                                value={row.barcode}
                                autoComplete="off"
                                autoCapitalize="none"
                                spellCheck={false}
                                maxLength={64}
                                className={inputClass}
                                onChange={event => updateRow(row.id, "barcode", event.target.value)}
                                onKeyDown={event => { if (event.key === "Enter") event.preventDefault(); }}
                              />
                              <button type="button" disabled={disabled} title="ဘားကုဒ်ဖန်တီးရန်" aria-label={`ဘားကုဒ် ဖန်တီးရန် ${index + 1}`} className="grid size-11 shrink-0 place-items-center rounded-lg bg-neutral-100 hover:bg-neutral-200 disabled:opacity-50 dark:bg-white/10 dark:hover:bg-white/15" onClick={() => updateRow(row.id, "barcode", generateBarcode())}><Barcode size={18}/></button>
                              <button type="button" disabled={disabled} title="ကင်မရာဖြင့် ဘားကုဒ်ဖတ်ရန်" aria-label={`ဘားကုဒ် ကင်မရာဖြင့်ဖတ်ရန် ${index + 1}`} className="grid size-11 shrink-0 place-items-center rounded-lg bg-blue-500/10 text-bl-blue hover:bg-blue-500/20 disabled:opacity-50 " onClick={() => openBarcodeCamera({ kind: "bulk", id: row.id })}><Camera size={19}/></button>
                            </div>
                          ) : field === "product_price" ? (
                            <CurrencyInput aria-label={`ရောင်းဈေး (${currency.currencySymbol}) ${index + 1}`} disabled={disabled} value={row.product_price} className={`${inputClass} min-w-28`} onValueChange={value => updateRow(row.id, "product_price", value)} />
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
                              step={field === "product_quantity_amount" ? openingStockStep(row.unit) : "0.01"}
                              inputMode={field === "product_quantity_amount" || field === "product_discount" ? "decimal" : undefined}
                              className={`${inputClass} min-w-28`}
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
                            သိမ်းပြီး
                          </span>
                        ) : row.status === "error" ? (
                          <p className="max-w-48 text-xs text-red-500">
                            {row.error}
                          </p>
                        ) : row.status === "saving" ? (
                          <Loader2 className="size-5 animate-spin text-bl-blue" />
                        ) : (
                          <span className="text-xs text-neutral-400">
                            သိမ်းရန်ကျန်
                          </span>
                        )}
                      </td>

                      {/* Action */}
                      <td className="p-2">
                        <button
                          type="button"
                          disabled={disabled}
                          aria-label={`စာကြောင်း ဖယ်ရှားရန် ${index + 1}`}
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
                စာကြောင်းထည့်ရန် ခလုတ်ကိုနှိပ်ပြီး ပစ္စည်းထည့်ပါ။
              </div>
            )}
          </div>

          {/* Bulk actions */}
          <div className="flex flex-wrap justify-end gap-3">
            <Link
              href="/dashboard/products"
              className={buttonClass}
            >
              ပစ္စည်းစာရင်း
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
                ? "ပစ္စည်းများ သိမ်းဆည်းနေပါသည်…"
                : `ပစ္စည်းများ သိမ်းမည် (${pendingRows})`}
            </button>
          </div>
        </section>
      )}

      {barcodeTarget && (
        <ProductBarcodeScanner
          onClose={closeBarcodeCamera}
          onManual={manualBarcodeEntry}
          onRead={handleBarcodeRead}
        />
      )}
    </div>
  );
}

