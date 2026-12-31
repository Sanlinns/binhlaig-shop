"use client";
import { CurrencyInput } from "@/components/currency/CurrencyInput";
import { useShopCurrency, useMoneyFormatter } from "@/components/currency/CurrencyProvider";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import Link from "next/link";
import CreateSupplierDialog from "./CreateSupplierDialog";

import { useRouter } from "next/navigation";

import {
  Search,
  Package,
  ShoppingBag,
  Trash2,
  Save,
  Loader2,
  Plus,
  Truck,
  RefreshCw,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  X,
  Calculator,
  Pencil,
  CheckCircle2,
} from "lucide-react";

import {
  api,
  PurchaseError,
} from "@/lib/purchases/client";

import type {
  Product,
  ProductMaster,
  Supplier,
  Purchase,
  DraftRequest,
} from "@/lib/purchases/types";

import {
  readQuantity,
  getPurchaseQuantityPrecision,
  calculatePurchasePrice,
  type CalculationItem,
  calculatePurchaseTotal,
  shopDate,
} from "@/lib/purchases/calculations";

import {
  ErrorBox,
} from "./ui";

// Page-local Tailwind tokens: shared purchase UI on other routes is unchanged.
const panel = "min-w-0 border border-[#a7bad8]/80 rounded-xl bg-white/20 p-4 sm:p-5 dark:border-[#40536f] dark:bg-[#0f1d30]/75";
const input = "min-h-11 w-full min-w-0 rounded-lg border border-[#a7bad8] bg-[#edf3ff]/70 px-3 py-2 text-sm text-[#101e37] outline-none placeholder:text-[#566780] focus:border-[#0750ed] focus:ring-1 focus:ring-[#0750ed]/25 disabled:opacity-50 dark:border-[#40536f] dark:bg-[#142237] dark:text-[#f0f4fc] dark:placeholder:text-[#aabdd5] dark:focus:border-[#73b5ff] dark:[color-scheme:dark]";
const button = "inline-flex min-h-11 touch-manipulation items-center justify-center gap-2 rounded-lg border border-[#a7bad8]/90 bg-white/25 px-3 text-sm font-medium text-[#101e37] hover:bg-[#c6dafb] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#40536f] dark:bg-[#142237] dark:text-[#e7effc] dark:hover:bg-[#203c61]";
const primary = "inline-flex min-h-11 touch-manipulation items-center justify-center gap-2 rounded-lg bg-[#0750ed] px-4 text-sm font-semibold text-white shadow-sm hover:bg-[#003ac5] active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-linear-to-b dark:from-[#2378ff] dark:to-[#0750e8] dark:shadow-[0_4px_16px_#0750ed35] dark:hover:from-[#3987ff]";

const heading = "font-[Georgia,serif] text-[clamp(1.15rem,1.8vw,1.55rem)] font-semibold tracking-tight";

/* ========================================
   TYPES
======================================== */


type PriceMode = "unit" | "total";

type ShopProduct = Product & {
  productMasterId?: number | null;
  // Local-only snapshot for a master with no persisted product yet.
  pendingMaster?: ProductMaster;
  category?: string | null;
  unitCost?: number | null;
  // Optional metadata returned by the authenticated products API.
  quantityPolicy?: { fractionalPyiEnabled?: boolean; cupsPerPyi?: number };
};

type PendingProductCreate = { master: ProductMaster; sku: string; barcode: string };

type PurchaseLine = {
  lineId: number;
  product: ShopProduct;

  quantity: string;

  viss: string;
  kyattha: string;

  priceMode: PriceMode;
  price: string;
};

type LineCalculation = {
  quantity: number;
  unitCost: number;
  amount: number;
};

/* ========================================
   CONFIGURATION
======================================== */

const PAGE_SIZE = 24;

const MAX_ITEMS = 100;

// Enable only after zero-price products are rejected by the backend POS
// until a selling price is explicitly set. This is not a security control.
const PENDING_PRICE_ENABLED = process.env.NEXT_PUBLIC_PURCHASE_PENDING_PRICE_ENABLED === "true";

function isMaster(value: unknown): value is ProductMaster {
  if (!value || typeof value !== "object") return false;
  const m = value as ProductMaster;
  return Number.isSafeInteger(m.id) && m.id > 0 &&
    Number.isSafeInteger(m.categoryId) && m.categoryId > 0 &&
    typeof m.productName === "string" && !!m.productName.trim() &&
    typeof m.unit === "string" && !!m.unit.trim() &&
    typeof m.categoryCode === "string" && !!m.categoryCode.trim() &&
    typeof m.categoryName === "string" &&
    ["FOOD", "DRINK", "SNACK", "OTHER"].includes(m.productType) &&
    (m.imagePath == null || typeof m.imagePath === "string") && m.active === true;
}

function masterMatches(master: ProductMaster, products: ShopProduct[]) {
  return products.filter(product => product.productMasterId === master.id);
}

// Negative IDs are local cart keys only; never send them to Spring Boot.
function pendingProduct(master: ProductMaster): ShopProduct {
  return {
    id: -master.id, productMasterId: master.id, pendingMaster: master,
    name: master.productName, sku: "", barcode: "", unit: master.unit,
    category: master.categoryCode, stock: 0, available: false,
    price: 0, image: null, quantityPolicy: { fractionalPyiEnabled: false },
  };
}

function createPendingIdentity(master: ProductMaster): PendingProductCreate {
  const sku = `SKU-${crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase()}`;
  const digits = "20" + Array.from(crypto.getRandomValues(new Uint32Array(10)), n => n % 10).join("");
  const sum = [...digits].reduce((total, digit, i) => total + Number(digit) * (i % 2 === 0 ? 1 : 3), 0);
  return { master, sku, barcode: digits + ((10 - sum % 10) % 10) };
}

function findCreatedProduct(attempt: PendingProductCreate, catalog: ShopProduct[]): ShopProduct | null {
  const matches = catalog.filter(p => p.sku === attempt.sku);
  if (matches.length !== 1) return null;
  const product = matches[0];
  return compatibleMasterProduct(attempt.master, product) &&
    product.barcode === attempt.barcode && product.name === attempt.master.productName &&
    product.stock === 0 && product.price === 0 ? product : null;
}

function catalogHasMasterLinks(products: ShopProduct[]) {
  return products.every(product => product.productMasterId === null ||
    (Number.isSafeInteger(product.productMasterId) && Number(product.productMasterId) > 0));
}

function compatibleMasterProduct(master: ProductMaster, product: ShopProduct) {
  return product.productMasterId === master.id && product.unit.trim() === master.unit.trim() &&
    product.category === master.categoryCode;
}

/* ========================================
   UNIT HELPERS
======================================== */

function isVissUnit(unit: string) {
  return /^(ပိဿာ|ပိသာ|viss)$/iu.test(
    unit.trim()
  );
}

function isDecimalUnit(unit: string) {
  return /^(ပိဿာ|ပိသာ|viss|kg|ကီလိုဂရမ်)$/iu.test(
    unit.trim()
  );
}

function isPyiUnit(unit: string) {
  return /^(ပြည်|pyi)$/iu.test(unit.trim());
}

// Checkout capability alone does not prove the purchase schema is ready.
// This is a UI release gate, not authorization; the backend validates mutations.
const PURCHASE_PYI_ENABLED =
  process.env.NEXT_PUBLIC_PURCHASE_PYI_ENABLED === "true";

function purchasePrecision(product: ShopProduct) {
  return getPurchaseQuantityPrecision(
    product.unit,
    PURCHASE_PYI_ENABLED &&
      product.quantityPolicy?.fractionalPyiEnabled === true
  );
}

function allowsDecimalPurchase(product: ShopProduct) {
  return isDecimalUnit(product.unit) || purchasePrecision(product) === 3;
}

function purchaseQuantityStep(product: ShopProduct) {
  return purchasePrecision(product) === 3
    ? "0.001"
    : allowsDecimalPurchase(product) ? "0.01" : "1";
}

function readWholeNumber(
  value: string
): number | null {
  const text = value.trim() || "0";

  if (!/^\d+$/.test(text)) {
    return null;
  }

  const result = Number(text);

  return Number.isSafeInteger(result)
    ? result
    : null;
}

/* ========================================
   QUANTITY CALCULATION
======================================== */

function getQuantity(
  item: PurchaseLine
): number | null {
  const unit = item.product.unit;

  if (isVissUnit(unit)) {
    const viss = readWholeNumber(
      item.viss
    );

    const kyattha = readWholeNumber(
      item.kyattha
    );

    if (
      viss === null ||
      kyattha === null ||
      kyattha > 99
    ) {
      return null;
    }

    const minor = viss * 100 + kyattha;

    if (
      !Number.isSafeInteger(minor) ||
      minor <= 0
    ) {
      return null;
    }

    return minor / 100;
  }

  const quantity = readQuantity(
    item.quantity,
    purchasePrecision(item.product)
  );

  if (quantity === null) {
    return null;
  }

  if (
    !allowsDecimalPurchase(item.product) &&
    !Number.isInteger(quantity)
  ) {
    return null;
  }

  return quantity;
}

/* ========================================
   PRICE CALCULATION

   unit  = Quantity × Unit Cost
   total = Total Amount ÷ Quantity
======================================== */

function getLineCalculation(
  item: PurchaseLine
): LineCalculation | null {
  const quantity = getQuantity(item);

  if (quantity === null) return null;

  return calculatePurchasePrice(
    String(quantity),
    item.price,
    item.priceMode,
    purchasePrecision(item.product)
  );
}

/* ========================================
   PRODUCT RESPONSE
======================================== */

function readProducts(
  value: unknown
): ShopProduct[] {
  const data = Array.isArray(value)
    ? value
    : value &&
        typeof value === "object" &&
        "products" in value
      ? value.products
      : null;

  if (!Array.isArray(data)) {
    throw new Error(
      "Product API Response မမှန်ပါ။"
    );
  }

  const rows = data.filter(
    (product): product is ShopProduct =>
      product &&
      Number.isSafeInteger(product.id) &&
      product.id > 0 &&
      typeof product.name === "string" &&
      typeof product.unit === "string"
  );
  if (rows.length !== data.length) throw new Error("Product Catalog အချက်အလက် မပြည့်စုံပါ။");
  return rows;
}

/* ========================================
   SUPPLIER RESPONSE
======================================== */

function readSuppliers(
  value: unknown
): Supplier[] {
  const data = Array.isArray(value)
    ? value
    : value &&
        typeof value === "object" &&
        "content" in value
      ? value.content
      : null;

  if (!Array.isArray(data)) {
    throw new Error(
      "Supplier API Response မမှန်ပါ။"
    );
  }

  return data.filter(
    (supplier): supplier is Supplier =>
      supplier &&
      Number.isSafeInteger(supplier.id) &&
      supplier.id > 0 &&
      typeof supplier.name === "string" &&
      (
        supplier.status === undefined ||
        supplier.status === "ACTIVE"
      )
  );
}

/* ========================================
   PRODUCT IMAGE
======================================== */

function ProductImage({
  product,
}: {
  product: ShopProduct;
}) {
  const [failedImage, setFailedImage] =
    useState<string | null>(null);

  const image =
    typeof product.image === "string"
      ? product.image
      : null;

  return (
    <div
      className="
        grid size-14 shrink-0
        place-items-center
        overflow-hidden rounded-lg
        bg-blue-500/5
        dark:bg-white/5
      "
    >
      {image && failedImage !== image ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={image}
          alt={product.name}
          loading="lazy"
          draggable={false}
          onError={() => {
            setFailedImage(image);
          }}
          className="
            h-full w-full object-contain
          "
        />
      ) : (
        <Package
          className="
            size-7 text-blue-500/50
          "
        />
      )}
    </div>
  );
}

/* ========================================
   MONEY INPUT
======================================== */

function MoneyInput({
  value,
  onChange,
  disabled,
  placeholder = "0",
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
}) {
  const currency = useShopCurrency();
  return (
    <div className="relative">
      <CurrencyInput value={value} disabled={disabled} placeholder={placeholder} onValueChange={onChange} className={`${input} pr-12 text-right font-medium tabular-nums`} />

      <span
        className="
          pointer-events-none
          absolute right-3 top-1/2
          -translate-y-1/2
          text-xs text-neutral-500
        "
      >
        {currency.currencySymbol}
      </span>
    </div>
  );
}

/* ========================================
   CREATE PURCHASE PAGE
======================================== */

export default function CreatePurchasePage() {
  const { config: shopCurrency, formatMoney: money } = useMoneyFormatter();
  const timezone = shopCurrency.timezone;
  const router = useRouter();

  const [products, setProducts] =
    useState<ShopProduct[]>([]);

  const [suppliers, setSuppliers] =
    useState<Supplier[]>([]);

  const [items, setItems] =
    useState<PurchaseLine[]>([]);

  const [query, setQuery] =
    useState("");

  const [masters, setMasters] = useState<ProductMaster[]>([]);
  const [masterPages, setMasterPages] = useState(0);
  const [masterLoading, setMasterLoading] = useState(true);
  const [masterError, setMasterError] = useState("");
  const [selectedMaster, setSelectedMaster] = useState<ProductMaster | null>(null);
  const [resolving, setResolving] = useState(false);
  const resolvingRef = useRef(false);

  const [page, setPage] =
    useState(1);

  const [supplierId, setSupplierId] =
    useState("");

  const [supplierDialogOpen, setSupplierDialogOpen] =
    useState(false);


  const [purchaseDate, setPurchaseDate] =
    useState("");

  const [invoiceNo, setInvoiceNo] =
    useState("");

  const [note, setNote] =
    useState("");

  const [transportCost, setTransportCost] =
    useState("0");

  const [discountAmount, setDiscountAmount] =
    useState("0");

  const [otherCost, setOtherCost] =
    useState("0");

  const [loading, setLoading] =
    useState(true);

  const [busy, setBusy] =
    useState(false);

  const [reload, setReload] =
    useState(0);

  const [error, setError] =
    useState("");

  const [loadError, setLoadError] =
    useState("");

  const [uncertain, setUncertain] =
    useState(false);

  const [savedId, setSavedId] =
    useState<number | null>(null);

  /* PRODUCT DIALOG */

  const [selectedProduct, setSelectedProduct] =
    useState<ShopProduct | null>(null);

  const [editingLineId, setEditingLineId] =
    useState<number | null>(null);

  const [dialogQuantity, setDialogQuantity] =
    useState("1");

  const [dialogViss, setDialogViss] =
    useState("1");

  const [dialogKyattha, setDialogKyattha] =
    useState("0");

  const [dialogPriceMode, setDialogPriceMode] =
    useState<PriceMode>("total");

  const [dialogPrice, setDialogPrice] =
    useState("");

  const [dialogError, setDialogError] =
    useState("");

  /* REFERENCES */

  const nextLineId = useRef(1);

  const savingRef = useRef(false);

  const requestRef = useRef<DraftRequest | null>(null);
  // Preserve the SKU of an ambiguous product creation until read-only recovery.
  const pendingCreateRef = useRef<PendingProductCreate | null>(null);
  const resolvedMastersRef = useRef(new Map<number, number>());
  const [recoveringProduct, setRecoveringProduct] = useState(false);

  const locked =
    busy ||
    uncertain ||
    savedId !== null;

  /* ======================================
     DEFAULT DATE
  ====================================== */

  useEffect(() => {
    setPurchaseDate(
      (current) =>
        current || shopDate(timezone)
    );
  }, [timezone]);

  /* ======================================
     LOAD PRODUCTS & SUPPLIERS
  ====================================== */

  useEffect(() => {
    let live = true;

    setLoading(true);
    setLoadError("");

    Promise.all([
      api<unknown>("products"),

      api<unknown>(
        "suppliers?page=0&size=100"
      ),
    ])
      .then(
        ([productData, supplierData]) => {
          if (!live) return;

          setProducts(
            readProducts(productData)
          );

          setSuppliers(
            readSuppliers(supplierData)
          );

          setPage(1);
        }
      )

      .catch((err) => {
        if (!live) return;

        setLoadError(
          err instanceof Error
            ? err.message
            : "Purchase Data ဖတ်၍ မရပါ။"
        );
      })

      .finally(() => {
        if (live) {
          setLoading(false);
        }
      });

    return () => {
      live = false;
    };
  }, [reload]);

  /* ======================================
     REFRESH MASTER DATA WHEN RETURNING
     FROM PRODUCT / SUPPLIER MANAGEMENT
  ====================================== */

  useEffect(() => {
    function refreshMasterData() {
      if (
        document.visibilityState !== "visible" ||
        locked || loading || resolving || supplierDialogOpen ||
        selectedProduct !== null
      ) return;

      setReload((value) => value + 1);
    }

    document.addEventListener("visibilitychange", refreshMasterData);
    return () => {
      document.removeEventListener("visibilitychange", refreshMasterData);
    };
  }, [locked, loading, resolving, supplierDialogOpen, selectedProduct]);

  /* ======================================
     QUICK CREATE SUPPLIER CALLBACK
  ====================================== */

  function handleSupplierCreated(supplier: Supplier) {
    if (supplier.status !== undefined && supplier.status !== "ACTIVE") {
      setError("Supplier အသစ်ကို အသုံးပြုနိုင်သော အခြေအနေ မရှိသေးပါ။");
      setSupplierDialogOpen(false);
      return;
    }

    setSuppliers((previous) => [
      ...previous.filter((item) => item.id !== supplier.id),
      supplier,
    ].sort((a, b) => a.name.localeCompare(b.name)));

    setSupplierId(String(supplier.id));
    setSupplierDialogOpen(false);
    setError("");
  }

  /* ======================================
     BEFORE UNLOAD PROTECTION
  ====================================== */

  useEffect(() => {
    if (
      savedId !== null ||
      (!items.length && !busy && !uncertain)
    ) {
      return;
    }

    function warn(
      event: BeforeUnloadEvent
    ) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener(
      "beforeunload",
      warn
    );

    return () => {
      window.removeEventListener(
        "beforeunload",
        warn
      );
    };
  }, [
    items.length,
    busy,
    uncertain,
    savedId,
  ]);

  /* MASTER CATALOG — server-side search and pagination. */
  useEffect(() => {
    const controller = new AbortController();
    let live = true;
    setMasterLoading(true);
    setMasterError("");
    setMasters([]);
    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({ active: "true", page: String(page - 1), size: String(PAGE_SIZE), search: query.trim() });
        const response = await fetch(`/api/product-masters?${params}`, { credentials: "same-origin", cache: "no-store", signal: controller.signal });
        const data = await response.json().catch(() => null);
        if (!response.ok) throw new Error(data?.message || `Master API HTTP ${response.status}`);
        if (!data || !Array.isArray(data.content) || !data.content.every(isMaster) || !Number.isSafeInteger(data.totalPages) || data.totalPages < 0) throw new Error("Product Master API response မမှန်ပါ။");
        if (!live) return;
        setMasterPages(data.totalPages);
        if (page > Math.max(1, data.totalPages)) { setPage(Math.max(1, data.totalPages)); return; }
        setMasters(data.content);
      } catch (err) {
        if (live && !controller.signal.aborted) { setMasterPages(0); setMasterError(err instanceof Error ? err.message : "Product Master ဖတ်၍ မရပါ။"); }
      } finally { if (live) setMasterLoading(false); }
    }, 200);
    return () => { live = false; window.clearTimeout(timer); controller.abort(); };
  }, [query, page, reload]);

  const masterLinksReady = catalogHasMasterLinks(products);
  const masterBusy = locked || loading || masterLoading || resolving || !!loadError ||
    supplierDialogOpen || selectedProduct !== null || items.length >= MAX_ITEMS;
  const selectedMatches = selectedMaster ? masterMatches(selectedMaster, products) : [];

  async function selectMaster(master: ProductMaster) {
    if (masterBusy || resolvingRef.current) return;
    resolvingRef.current = true;
    setResolving(true);
    setError("");
    setSelectedMaster(null);
    try {
      // Re-read the catalog before deciding whether creation is necessary.
      const latest = readProducts(await api<unknown>("products"));
      if (!catalogHasMasterLinks(latest)) throw new Error("Product API မှ productMasterId မပါသေးပါ။ lib/pos/server.ts ကို update လုပ်ပါ။");
      setProducts(latest);
      const matches = masterMatches(master, latest);
      if (matches.length === 1 && compatibleMasterProduct(master, matches[0])) {
        openProduct(matches[0]);
        return;
      }
      if (matches.length === 0) {
        openProduct(pendingProduct(master));
        return;
      }
      // Multiple variants or mismatched snapshots require explicit review.
      setSelectedMaster(master);
    } catch (err) { setError(err instanceof Error ? err.message : "Product စစ်ဆေး၍ မရပါ။"); }
    finally { resolvingRef.current = false; setResolving(false); }
  }

  /* ======================================
     PURCHASE SUMMARY
  ====================================== */

  const summary = useMemo(() => {
    const lines: CalculationItem[] = [];

    for (const item of items) {
      const result = getLineCalculation(item);
      if (!result) return null;

      const quantity = String(result.quantity);
      const quantityPrecision = purchasePrecision(item.product);

      // Keep the original entered total; never reconstruct it
      // from a rounded unit cost.
      lines.push(
        item.priceMode === "total"
          ? { quantity, quantityPrecision, totalPrice: item.price.trim() }
          : { quantity, quantityPrecision, unitCost: item.price.trim() }
      );
    }

    return calculatePurchaseTotal(
      lines,
      transportCost,
      discountAmount,
      otherCost
    );
  }, [
    items,
    transportCost,
    discountAmount,
    otherCost,
  ]);

  /* ======================================
     DIALOG CALCULATION
  ====================================== */

  const dialogItem: PurchaseLine | null =
    selectedProduct
      ? {
          lineId: editingLineId ?? 0,

          product: selectedProduct,

          quantity: dialogQuantity,

          viss: dialogViss,

          kyattha: dialogKyattha,

          priceMode: dialogPriceMode,

          price: dialogPrice,
        }
      : null;

  const dialogResult =
    dialogItem
      ? getLineCalculation(dialogItem)
      : null;

  /* ======================================
     OPEN PRODUCT DIALOG
  ====================================== */

  function openProduct(
    product: ShopProduct
  ) {
    if (locked || loading || supplierDialogOpen) return;

    if (!product.unit.trim()) {
      setError(
        `${product.name} အတွက် ယူနစ် သတ်မှတ်ထားခြင်း မရှိပါ။`
      );

      return;
    }

    if (items.length >= MAX_ITEMS) {
      setError(
        "ပစ္စည်းစာရင်း အများဆုံး ၁၀၀ ကြောင်းသာ ထည့်နိုင်ပါသည်။"
      );

      return;
    }

    setError("");

    setSelectedProduct(product);

    setEditingLineId(null);

    setDialogQuantity("1");

    setDialogViss("1");

    setDialogKyattha("0");

    setDialogPriceMode("total");

    setDialogPrice("");

    setDialogError("");
  }

  /* ======================================
     QUICK CREATE PRODUCT CALLBACK
  ====================================== */

  /* ======================================
     EDIT PRODUCT
  ====================================== */

  function editProduct(
    item: PurchaseLine
  ) {
    if (locked) return;

    setSelectedProduct(
      item.product
    );

    setEditingLineId(
      item.lineId
    );

    setDialogQuantity(
      item.quantity
    );

    setDialogViss(
      item.viss
    );

    setDialogKyattha(
      item.kyattha
    );

    setDialogPriceMode(
      item.priceMode
    );

    setDialogPrice(
      item.price
    );

    setDialogError("");
  }

  /* ======================================
     CHANGE PRICE MODE
  ====================================== */

  function changePriceMode(
    mode: PriceMode
  ) {
    if (mode === dialogPriceMode) {
      return;
    }

    if (dialogResult) {
      const value =
        mode === "unit"
          ? dialogResult.unitCost
          : dialogResult.amount;

      const formatted =
        value.toFixed(2);

      const checkItem = dialogItem
        ? {
            ...dialogItem,
            priceMode: mode,
            price: formatted,
          }
        : null;

      const converted = checkItem
        ? getLineCalculation(checkItem)
        : null;

      // Preserve the amount when changing modes.
      if (
        converted &&
        Math.round(converted.amount * 100) ===
          Math.round(dialogResult.amount * 100)
      ) {
        setDialogPrice(formatted);
      } else {
        setDialogPrice("");
      }
    } else {
      setDialogPrice("");
    }

    setDialogPriceMode(mode);

    setDialogError("");
  }

  /* ======================================
     CLOSE DIALOG
  ====================================== */

  function closeDialog() {
    setSelectedProduct(null);

    setEditingLineId(null);

    setDialogError("");
  }

  /* ======================================
     CONFIRM PRODUCT
  ====================================== */

  function confirmProduct() {
    if (locked || !dialogItem) {
      return;
    }

    const result =
      getLineCalculation(dialogItem);

    if (!result) {
      setDialogError(
        "အရေအတွက်နှင့် ဝယ်ဈေးကို စစ်ဆေးပါ။"
      );

      return;
    }

    if (editingLineId !== null) {
      setItems((previous) =>
        previous.map((item) =>
          item.lineId === editingLineId
            ? {
                ...dialogItem,
                lineId: editingLineId,
              }
            : item
        )
      );
    } else {
      if (items.length >= MAX_ITEMS) {
        return;
      }

      const lineId =
        nextLineId.current++;

      setItems((previous) => [
        ...previous,
        {
          ...dialogItem,
          lineId,
        },
      ]);
    }

    closeDialog();

    setError("");
  }

  /* ======================================
     REMOVE PURCHASE ITEM
  ====================================== */

  function removeItem(
    lineId: number
  ) {
    if (locked) return;

    setItems((previous) =>
      previous.filter(
        (item) => item.lineId !== lineId
      )
    );

    setError("");
  }

  /* ======================================
     CLEAR CART
  ====================================== */

  function clearItems() {
    if (locked || !items.length) {
      return;
    }

    if (
      !window.confirm(
        "ဝယ်ယူစာရင်းအားလုံး ဖျက်မည်လား။"
      )
    ) {
      return;
    }

    setItems([]);

    setError("");
  }

  /* ======================================
     CREATE PURCHASE PAYLOAD
  ====================================== */

  function createPayload(): DraftRequest | null {
    if (!purchaseDate) {
      setError(
        "ဝယ်ယူမည့် ရက်စွဲ ရွေးချယ်ပါ။"
      );

      return null;
    }

    if (!items.length) {
      setError(
        "ဝယ်ယူမည့် ပစ္စည်း အနည်းဆုံးတစ်မျိုး ရွေးချယ်ပါ။"
      );

      return null;
    }

    if (!summary) {
      setError(
        "ဝယ်ယူငွေ၊ အရေအတွက် သို့မဟုတ် လျှော့ဈေး မမှန်ပါ။"
      );

      return null;
    }

    const selectedSupplier =
      supplierId
        ? Number(supplierId)
        : null;

    if (
      selectedSupplier !== null &&
      !suppliers.some(
        (supplier) =>
          supplier.id === selectedSupplier
      )
    ) {
      setError(
        "Supplier အချက်အလက် မမှန်ပါ။"
      );

      return null;
    }

    const requestItems:
      DraftRequest["items"] = [];

    for (const item of items) {
      const calculation =
        getLineCalculation(item);

      if (!calculation) {
        setError(
          `${item.product.name} ၏ ဝယ်ဈေးကို စစ်ဆေးပါ။`
        );
        return null;
      }

      // Recheck the latest loaded product before creating a new draft.
      // Do not rebuild a retained request during an uncertain retry.
      if (isPyiUnit(item.product.unit) && !Number.isInteger(calculation.quantity)) {
        const currentProduct = products.find(product => product.id === item.product.id);
        if (!currentProduct || !isPyiUnit(currentProduct.unit) ||
            purchasePrecision(currentProduct) !== 3) {
          setError(`${item.product.name} အတွက် ပြည်ယူနစ် ဒသမဝယ်ယူမှုကို အတည်မပြုနိုင်ပါ။ Product List ကို ပြန်စစ်ဆေးပါ။`);
          return null;
        }
      }

      const base = {
        productId: item.product.id,
        quantity: calculation.quantity,
        purchaseUnit: item.product.unit,
      };

      if (item.priceMode === "total") {
        requestItems.push({
          ...base,
          calculationMode: "TOTAL_PRICE",
          totalPrice: calculation.amount,
        });
      } else {
        requestItems.push({
          ...base,
          calculationMode: "UNIT_COST",
          unitCost: calculation.unitCost,
        });
      }
    }

    return {
      requestId: crypto.randomUUID(),

      supplierId: selectedSupplier,

      purchaseDate,

      invoiceNo: invoiceNo.trim(),

      note: note.trim(),

      transportCost:
        summary.transportCost,

      discountAmount:
        summary.discountAmount,

      otherCost:
        summary.otherCost,

      expectedGrandTotal:
        summary.grandTotal,

      items: requestItems,
    };
  }

  /* ======================================
     SAVE PURCHASE
  ====================================== */

  async function resolveDraftProducts(draft: DraftRequest): Promise<DraftRequest> {
    let catalog = readProducts(await api<unknown>("products"));
    if (!catalogHasMasterLinks(catalog)) throw new Error("Product API မှ productMasterId မပါသေးပါ။");
    const pending = pendingCreateRef.current;
    if (pending) {
      const recovered = findCreatedProduct(pending, catalog);
      if (!recovered) {
        throw new Error(`Product Create အခြေအနေ မသေချာပါ။ SKU: ${pending.sku} — Product List တွင် စစ်ဆေးပါ။ Product အသစ် ထပ်မဖန်တီးပါနှင့်။`);
      }
      resolvedMastersRef.current.set(pending.master.id, recovered.id);
      pendingCreateRef.current = null;
      setRecoveringProduct(false);
    }

    // Read all targets and validate before performing any create mutation.
    const targets = new Map<number, ShopProduct>();
    for (const line of items) {
      const local = line.product;
      const master = local.pendingMaster;
      if (local.id > 0) {
        const current = catalog.find(p => p.id === local.id);
        if (!current || current.unit !== local.unit || current.productMasterId !== local.productMasterId ||
            (isPyiUnit(local.unit) && !Number.isInteger(getQuantity(line)) && purchasePrecision(current) !== 3)) {
          throw new Error(`${local.name} — Product / Unit / Quantity Policy ပြောင်းလဲထားပါသည်။ ပြန်ရွေးပါ။`);
        }
        targets.set(local.id, current);
        continue;
      }
      if (!master || local.id !== -master.id) throw new Error("Local Product Master အချက်အလက် မမှန်ပါ။");
      if (targets.has(local.id)) continue;
      const matches = masterMatches(master, catalog);
      const known = resolvedMastersRef.current.get(master.id);
      const match = known === undefined ? (matches.length === 1 ? matches[0] : undefined) : matches.find(p => p.id === known);
      if (match && compatibleMasterProduct(master, match)) {
        targets.set(local.id, match);
      } else if (matches.length || known !== undefined) {
        throw new Error(`${master.productName} — Product Variant ပြောင်းလဲနေပါသည်။ Cart မှ ဖယ်ပြီး ပြန်ရွေးပါ။`);
      } else if (!PENDING_PRICE_ENABLED) {
        throw new Error("ဝယ်ယူစာရင်းထည့်နိုင်ပါသည်။ သို့သော် Save ချိန်တွင် Product အသစ်ဖန်တီးရန် Backend POS zero-price guard ကို အတည်ပြုပြီး NEXT_PUBLIC_PURCHASE_PENDING_PRICE_ENABLED=true ထားရန် လိုပါသည်။");
      }
    }

    for (const line of items) {
      const local = line.product;
      if (targets.has(local.id)) continue;
      const master = local.pendingMaster;
      if (!master || local.id !== -master.id) throw new Error("Product Master မမှန်ပါ။");
      // Recheck the authenticated catalog immediately before creating a product.
      catalog = readProducts(await api<unknown>("products"));
      if (!catalogHasMasterLinks(catalog)) throw new Error("Product Master Link မပြည့်စုံပါ။");
      const matches = masterMatches(master, catalog);
      if (matches.length) {
        if (matches.length !== 1 || !compatibleMasterProduct(master, matches[0])) throw new Error(`${master.productName} — Product Variant ကို ပြန်ရွေးပါ။`);
        targets.set(local.id, matches[0]);
        continue;
      }
      const attempt = createPendingIdentity(master);
      const body = new FormData();
      for (const [key, value] of Object.entries({
        sku: attempt.sku, barcode: attempt.barcode, product_name: master.productName,
        productMasterId: String(master.id), unit: master.unit, category: master.categoryCode,
        product_type: master.productType, product_price: "0", product_quantity_amount: "0",
        product_discount: "0", note: "",
      })) body.set(key, value);
      // Set BEFORE the mutation. A lost response must not create another SKU.
      pendingCreateRef.current = attempt;
      const response = await fetch("/api/products", { method: "POST", body, credentials: "same-origin", cache: "no-store", redirect: "error" });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        if (data?.ok === false && data.uncertain === false && [400,401,403,404,405,409,413,415,422].includes(response.status)) {
          pendingCreateRef.current = null;
        }
        throw new Error(typeof data?.message === "string" ? data.message : `Product Create HTTP ${response.status}`);
      }
      if (data?.ok !== true || !Number.isSafeInteger(data?.product?.id) || data.product.id <= 0 || data.product.productMasterId !== master.id) {
        throw new Error("Product Create Response အတည်မပြုနိုင်ပါ။");
      }
      catalog = readProducts(await api<unknown>("products"));
      const created = findCreatedProduct(attempt, catalog);
      if (!created || created.id !== data.product.id) throw new Error("Product Catalog မှ Create Result အတည်မပြုနိုင်ပါ။");
      resolvedMastersRef.current.set(master.id, created.id);
      pendingCreateRef.current = null;
      targets.set(local.id, created);
      setProducts(catalog);
    }
    const resolved = draft.items.map(item => {
      const target = targets.get(item.productId);
      if (!target || !Number.isSafeInteger(target.id) || target.id <= 0 || target.unit !== item.purchaseUnit) {
        throw new Error("Purchase Product ID အတည်မပြုနိုင်ပါ။");
      }
      return { ...item, productId: target.id };
    });
    return { ...draft, items: resolved };
  }

  async function savePurchase() {
    if (savingRef.current || savedId !== null || supplierDialogOpen || selectedProduct !== null || resolvingRef.current) return;
    if (!uncertain && (loading || loadError)) return;
    setError("");
    let payload = requestRef.current;
    let draft: DraftRequest | null = null;
    if (!payload) {
      try { draft = createPayload(); }
      catch { setError("Purchase Request တည်ဆောက်၍ မရပါ။ HTTPS သို့မဟုတ် localhost ဖြင့် အသုံးပြုပါ။"); return; }
      if (!draft) return;
      if (!pendingCreateRef.current && !window.confirm(`စုစုပေါင်း ${money(draft.expectedGrandTotal)} တန်ဖိုးရှိ ဝယ်ယူစာရင်းကို သိမ်းမည်လား။`)) return;
    }
    savingRef.current = true;
    setBusy(true);
    try {
      if (!payload) {
        if (!draft) throw new Error("Purchase Draft မရှိပါ။");
        payload = await resolveDraftProducts(draft);
        requestRef.current = payload;
      }
      const result = await api<Purchase | { purchase: Purchase }>("purchases", payload);
      const purchase = result && "purchase" in result ? result.purchase : result;
      if (!purchase || !Number.isSafeInteger(purchase.id) || purchase.id <= 0 || purchase.status !== "DRAFT") {
        throw new PurchaseError("ဝယ်ယူစာရင်း သိမ်းဆည်းမှုကို အတည်မပြုနိုင်ပါ။", true, 502);
      }
      setSavedId(purchase.id);
      setUncertain(false);
      setRecoveringProduct(false);
      requestRef.current = null;
      router.replace(`/dashboard/purchases/${purchase.id}`);
    } catch (err) {
      const productUnknown = pendingCreateRef.current !== null;
      const draftUnknown = requestRef.current !== null && (uncertain || !(err instanceof PurchaseError) || err.uncertain);
      setRecoveringProduct(productUnknown);
      setUncertain(productUnknown || draftUnknown);
      if (!draftUnknown) requestRef.current = null;
      setError([
        err instanceof Error ? err.message : "ဝယ်ယူစာရင်း သိမ်း၍ မရပါ။",
        productUnknown ? `SKU: ${pendingCreateRef.current?.sku} — Product List စစ်ဆေးပြီးမှ Retry လုပ်ပါ။` : "",
        draftUnknown && payload ? `Request ID: ${payload.requestId}` : "",
      ].filter(Boolean).join("\n"));
    } finally {
      savingRef.current = false;
      setBusy(false);
    }
  }

  /* ======================================
     RENDER
  ====================================== */

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1760px] space-y-5 text-[#101e37] dark:text-[#f0f4fc] [&_button]:touch-manipulation [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-blue-500 [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-blue-500">

      {/* =================================
          HEADER
      ================================= */}

      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#a7bad8] pb-5 dark:border-[#40536f]">
        <div>
          <p className="mb-1 flex items-center gap-2 text-xs font-medium text-[#455775] dark:text-[#aabdd5]">Purchases <ChevronRight size={13}/> New purchase</p>
          <h1 className="font-[Georgia,serif] text-[clamp(2rem,3.2vw,2.9rem)] font-semibold leading-tight tracking-tight">New Purchase</h1>
        </div>
        {!busy && !uncertain && (
          <a href="/dashboard/purchases" className={button}><ChevronLeft size={17}/> Purchase history</a>
        )}
      </header>

      <ErrorBox message={loadError} />

      <ErrorBox message={error} />

      {/* UNCERTAIN REQUEST */}

      {uncertain && (
        <div
          role="alert"
          className="
            flex items-start gap-3
            rounded-xl bg-amber-500/10
            p-4 text-sm text-amber-700
            dark:text-amber-300
          "
        >
          <AlertTriangle
            className="size-5 shrink-0"
          />

          <div className="space-y-2">
            <p className="font-semibold">
              ဝယ်ယူစာရင်း အခြေအနေ မသေချာပါ။
            </p>

            <p className="text-xs leading-relaxed">
              {recoveringProduct
                ? "Product Create အခြေအနေကို မူလ SKU ဖြင့် စစ်ဆေးပါမည်။ Product အသစ် ထပ်မဖန်တီးပါနှင့်။ Page မပိတ်ပါနှင့်။"
                : "Request အသစ် မပြုလုပ်ပါနှင့်။ Page ကို Reload သို့မဟုတ် ပိတ်ခြင်း မလုပ်ပါနှင့်။ မူလ Request ID ဖြင့်သာ ပြန်လည်စမ်းသပ်ပါ။"}
            </p>
          </div>
        </div>
      )}

      {/* =================================
          PURCHASE INFORMATION
      ================================= */}

      <section className="border-b border-[#a7bad8] pb-5 dark:border-[#40536f]">

        <div
          className="
            mb-3 flex flex-wrap
            items-center justify-between gap-2
          "
        >
          <h2 className={heading}>
            Purchase Information
          </h2>

          <span
            className="
              rounded-md bg-[#f5e4bd]
              px-2.5 py-1 text-[11px]
              font-semibold tracking-wide text-[#835011]
              dark:bg-[#5c482d] dark:text-[#ffe9ba]
            "
          >
            {savedId !== null ? "DRAFT SAVED" : "DRAFT"}
          </span>
        </div>

        <div
          className="
            grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]
          "
        >

          {/* SUPPLIER — SELECT OR QUICK CREATE */}

          <div className="min-w-0 space-y-1">
            <label htmlFor="purchase-supplier" className="text-xs font-medium">
              ရောင်းသွင်းသူ / ဆိုင်အမည်
            </label>
            <div className="flex min-w-0 items-stretch gap-2">
              <select
                id="purchase-supplier"
                value={supplierId}
                disabled={locked || loading || supplierDialogOpen}
                onChange={(event) => setSupplierId(event.target.value)}
                className={`${input} min-w-0 flex-1`}
              >
                <option value="">Supplier မသတ်မှတ်ပါ</option>
                {suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={locked || loading || supplierDialogOpen || selectedProduct !== null}
                onClick={() => setSupplierDialogOpen(true)}
                aria-label="Create new supplier"
                title="Supplier အသစ်"
                className={`${primary} min-h-11 shrink-0 gap-1.5 px-3 touch-manipulation`}
              >
                <Plus size={18} />
                <span className="hidden sm:inline">အသစ်</span>
              </button>
            </div>
          </div>

          {/* PURCHASE DATE */}

          <label className="space-y-1">
            <span className="text-xs font-medium">
              ဝယ်ယူရက်
            </span>

            <input
              type="date"
              value={purchaseDate}
              disabled={locked}
              onChange={(event) => {
                setPurchaseDate(
                  event.target.value
                );
              }}
              className={input}
            />
          </label>

          {/* INVOICE */}

          <label className="space-y-1">
            <span className="text-xs font-medium">
              Invoice No.
            </span>

            <input
              value={invoiceNo}
              disabled={locked}
              maxLength={100}
              placeholder="Optional"
              onChange={(event) => {
                setInvoiceNo(
                  event.target.value
                );
              }}
              className={input}
            />
          </label>
        </div>

        {!locked && (
          <Link
            href="/dashboard/suppliers"
            target="_blank"
            rel="noopener"
            className="
              mt-3 inline-flex items-center
              gap-2 text-xs font-medium
              text-[#0750ed]
              dark:text-[#73b5ff]
            "
          >
            <Truck size={15} />

            Manage Suppliers
          </Link>
        )}
      </section>

      {/* =================================
          WORKSPACE
      ================================= */}

      <div
        className="
          grid min-w-0 items-start gap-5
          lg:grid-cols-[minmax(0,1.5fr)_minmax(340px,1fr)]
          xl:grid-cols-[minmax(0,1.7fr)_minmax(390px,1fr)]
          2xl:grid-cols-[minmax(0,1.8fr)_minmax(460px,1fr)]
        "
      >

        {/* MASTER-FIRST PURCHASE CATALOG */}
        <section className="min-w-0 space-y-4 lg:pr-5 lg:border-r lg:border-[#a7bad8] dark:lg:border-[#40536f]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><h2 className={heading}>Product Master</h2>
              <p className="mt-1 text-xs text-[#455775] dark:text-[#b6c7df]">Master မှ ရွေးချယ်ပြီး ဝယ်ယူစာရင်းသွင်းပါ။</p></div>
            <button type="button" disabled={masterBusy} className={button} onClick={() => {setSelectedMaster(null); setReload(v => v + 1);}}><RefreshCw size={16}/> Refresh</button>
          </div>
          <div className="relative"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#667b98] dark:text-[#9cafc8]"/>
            <input aria-label="Search Product Master" value={query} maxLength={255} disabled={locked || resolving} placeholder="Product Master / Name" className={`${input} pl-10`} onChange={e => {setQuery(e.target.value); setPage(1); setSelectedMaster(null);}}/>
          </div>
          <nav className="flex flex-wrap gap-3 text-xs font-medium text-[#0750ed] dark:text-[#73b5ff]">
            <Link href="/dashboard/products/masters" target="_blank" rel="noopener noreferrer">Manage Masters ↗</Link>
            <Link href="/dashboard/products/categories" target="_blank" rel="noopener noreferrer">Categories ↗</Link>
          </nav>
          <ErrorBox message={masterError}/>
          {!loading && !masterLinksReady && <ErrorBox message="Product Catalog တွင် productMasterId မပါသေးပါ။ lib/pos/server.ts ကို update လုပ်ပြီးမှ ဆက်လုပ်ပါ။"/>}
          {loading || masterLoading || resolving ? <div role="status" className="flex items-center justify-center gap-2 py-12 text-sm text-[#455775] dark:text-[#b6c7df]"><Loader2 size={20} className="animate-spin"/> Loading master data...</div> : (
            <div className="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-2 2xl:grid-cols-3">
              {masters.map(master => {
                const matches = masterMatches(master, products);
                return <button key={master.id} type="button" disabled={masterBusy || !masterLinksReady} onClick={() => void selectMaster(master)} className={`group flex min-h-[94px] min-w-0 items-center gap-3 rounded-lg border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${selectedMaster?.id === master.id ? "border-[#0750ed] bg-[#c6dafb] dark:border-[#73b5ff] dark:bg-[#203c61]" : "border-[#a7bad8]/90 bg-[#edf3ff]/40 hover:border-[#6b98db] hover:bg-[#d7e5fb] dark:border-[#40536f] dark:bg-[#122136]/75 dark:hover:border-[#73b5ff]/70 dark:hover:bg-[#1a2c46]"}`}>
                  <div className="grid size-11 shrink-0 place-items-center rounded-lg border border-[#a7bad8]/60 bg-[#c6dafb]/70 dark:border-[#40536f] dark:bg-[#203c61]"><Package size={22} className="text-[#0750ed] dark:text-[#73b5ff]"/></div>
                  <div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{master.productName}</p><p className="mt-1 text-xs text-[#455775] dark:text-[#b6c7df]">{master.unit} · {master.categoryName}</p><p className="mt-1 text-[10px] text-[#0750ed] dark:text-[#73b5ff]">{matches.length === 0 ? "New purchase item" : matches.length === 1 ? "Existing Product" : `${matches.length} variants`}</p></div><Plus size={16} className="shrink-0 text-[#0750ed]"/>
                </button>;
              })}
            </div>
          )}
          {!loading && !masterLoading && !masterError && !masters.length && <p className="py-8 text-center text-sm text-[#455775] dark:text-[#b6c7df]">Product Master မတွေ့ပါ။</p>}
          <div className="flex items-center justify-between gap-2">
            <button type="button" className={button} disabled={masterBusy || page <= 1} onClick={() => {setSelectedMaster(null); setPage(v => v - 1);}}><ChevronLeft size={18}/></button>
            <span className="text-xs tabular-nums">Page {masterPages ? page : 0} / {masterPages}</span>
            <button type="button" className={button} disabled={masterBusy || page >= masterPages} onClick={() => {setSelectedMaster(null); setPage(v => v + 1);}}><ChevronRight size={18}/></button>
          </div>
          {selectedMaster && <section className="space-y-3 rounded-lg border border-[#6b98db] bg-[#dbe9ff] p-4 dark:border-[#466f9f] dark:bg-[#13283f]">
            <div className="flex justify-between gap-2"><div><h3 className="text-sm font-semibold">{selectedMaster.productName}</h3><p className="text-xs text-[#455775] dark:text-[#b6c7df]">{selectedMaster.unit} · {selectedMaster.categoryName}</p></div><button type="button" aria-label="Clear master" disabled={masterBusy} className={button} onClick={() => setSelectedMaster(null)}><X size={16}/></button></div>
            {selectedMatches.length > 0 ? <div className="space-y-2"><p className="text-xs text-[#455775] dark:text-[#b6c7df]">Master အောက်ရှိ Product ကို ရွေးပါ။ မကိုက်ညီသော ယူနစ် / Category ကို Product Management တွင် စစ်ဆေးပါ။</p>{selectedMatches.map(product => <button key={product.id} type="button" disabled={masterBusy || !compatibleMasterProduct(selectedMaster, product)} className={`${button} w-full justify-start text-left`} onClick={() => {setSelectedMaster(null); openProduct(product);}}><ProductImage product={product}/><span className="min-w-0 flex-1 break-words">{product.name}<span className="block text-xs font-normal text-[#455775] dark:text-[#b6c7df]">{product.sku} · {product.unit} · Stock {product.stock}</span></span><Plus size={16}/></button>)}</div> : <button type="button" className={`${primary} w-full`} disabled={masterBusy} onClick={() => { const master = selectedMaster; setSelectedMaster(null); openProduct(pendingProduct(master)); }}><Plus size={17}/> ဝယ်ယူစာရင်းထည့်မည်</button>}
          </section>}
        </section>

        {/* =================================
            PURCHASE CART
        ================================= */}

        <aside
          className={`
            ${panel}
            min-w-0 space-y-4
          `}
        >

          <div
            className="
              flex items-center
              justify-between gap-2
            "
          >
            <div className="flex items-center gap-2">
              <ShoppingBag
                size={20}
                className="text-[#0750ed]"
              />

              <h2 className={heading}>
                Purchase Cart
              </h2>

              <span
                className="
                  rounded-md bg-blue-500/10
                  px-2 py-1 text-xs
                  text-[#0750ed]
                  dark:text-[#73b5ff]
                "
              >
                {items.length}
              </span>
            </div>

            <button
              type="button"
              disabled={
                locked || !items.length
              }
              onClick={clearItems}
              aria-label="Clear cart"
              className="
                rounded-lg bg-red-500/10
                p-2 text-red-500
                disabled:opacity-40
              "
            >
              <Trash2 size={17} />
            </button>
          </div>

          {/* =================================
              CART ITEMS
          ================================= */}

          <div
            className="
              max-h-[380px] space-y-2.5
              overflow-y-auto
              overscroll-contain p-1
            "
          >
            {items.map((item) => {
              const result =
                getLineCalculation(item);

              return (
                <div
                  key={item.lineId}
                  className="
                    space-y-2 rounded-lg border
                    border-[#a7bad8]/75 bg-[#edf3ff]/45 p-3
                    dark:border-[#40536f]/80 dark:bg-[#142237]
                  "
                >
                  <div className="flex items-center gap-2">

                    <ProductImage
                      product={item.product}
                    />

                    <div className="min-w-0 flex-1">
                      <h3
                        className="
                          truncate text-sm
                          font-semibold
                        "
                      >
                        {item.product.name}
                      </h3>

                      <p
                        className="
                          mt-1 text-xs
                          text-[#455775] dark:text-[#b6c7df]
                        "
                      >
                        {result?.quantity ?? "—"}{" "}
                        {item.product.unit}
                      </p>

                      <p
                        className="
                          mt-1 text-[10px]
                          text-[#0750ed]
                          dark:text-[#73b5ff]
                        "
                      >
                        {item.priceMode === "total"
                          ? "Total Price"
                          : "Unit Price"}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={locked}
                      aria-label="Edit item"
                      onClick={() => {
                        editProduct(item);
                      }}
                      className="
                        rounded-lg
                        bg-blue-500/10 p-2
                        text-[#0750ed]
                        disabled:opacity-40
                      "
                    >
                      <Pencil size={15} />
                    </button>

                    <button
                      type="button"
                      disabled={locked}
                      aria-label="Remove item"
                      onClick={() => {
                        removeItem(item.lineId);
                      }}
                      className="
                        rounded-lg
                        bg-red-500/10 p-2
                        text-red-500
                        disabled:opacity-40
                      "
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>

                  <div
                    className="
                      flex items-center
                      justify-between gap-2
                      text-xs
                    "
                  >
                    <span className="text-[#455775] dark:text-[#b6c7df]">
                      တစ်ယူနစ် ဝယ်ဈေး
                    </span>

                    <span className="tabular-nums">
                      {result
                        ? money(result.unitCost)
                        : "—"}
                    </span>
                  </div>

                  <div
                    className="
                      flex items-center
                      justify-between gap-2
                      border-t border-[#a7bad8]
                      pt-2 dark:border-[#40536f]
                    "
                  >
                    <span className="text-xs text-[#455775] dark:text-[#b6c7df]">
                      စုစုပေါင်း
                    </span>

                    <span
                      className="
                        text-sm font-bold
                        tabular-nums
                        text-[#0750ed]
                        dark:text-[#73b5ff]
                      "
                    >
                      {result
                        ? money(result.amount)
                        : "—"}
                    </span>
                  </div>
                </div>
              );
            })}

            {!items.length && (
              <div
                className="
                  flex flex-col items-center
                  gap-2 py-10
                  text-[#455775] dark:text-[#aabdd5]
                "
              >
                <ShoppingBag
                  size={42}
                  className="opacity-40"
                />

                <p className="text-sm">
                  Purchase Cart is empty
                </p>

                <p className="text-xs">
                  ဝယ်ယူမည့်ပစ္စည်း ရွေးချယ်ပါ။
                </p>
              </div>
            )}
          </div>

          {/* =================================
              PURCHASE SUMMARY
          ================================= */}

          <div
            className="
              space-y-3 border-t
              border-[#a7bad8] pt-3
              dark:border-[#40536f]
            "
          >

            <div className="flex items-center gap-2">
              <Calculator
                size={18}
                className="text-[#0750ed]"
              />

              <h2 className={heading}>
                Purchase Summary
              </h2>
            </div>

            <div className="flex justify-between gap-2">
              <span className="text-xs text-[#455775] dark:text-[#b6c7df]">
                ကုန်ပစ္စည်းဝယ်ယူငွေ
              </span>

              <span className="text-sm font-semibold tabular-nums">
                {summary
                  ? money(summary.subtotal)
                  : "—"}
              </span>
            </div>

            <label className="block space-y-1">
              <span className="text-xs text-[#455775] dark:text-[#b6c7df]">
                သယ်ယူစရိတ်
              </span>

              <MoneyInput
                value={transportCost}
                onChange={setTransportCost}
                disabled={locked}
              />
            </label>

            <div className="grid grid-cols-2 gap-2">

              <label className="space-y-1">
                <span className="text-xs text-[#455775] dark:text-[#b6c7df]">
                  လျှော့ဈေး
                </span>

                <MoneyInput
                  value={discountAmount}
                  onChange={setDiscountAmount}
                  disabled={locked}
                />
              </label>

              <label className="space-y-1">
                <span className="text-xs text-[#455775] dark:text-[#b6c7df]">
                  အခြားဝယ်ယူစရိတ်
                </span>

                <MoneyInput
                  value={otherCost}
                  onChange={setOtherCost}
                  disabled={locked}
                />
              </label>
            </div>

            {/* GRAND TOTAL */}

            <div
              className="
                rounded-xl border border-[#8caddf]
                bg-[#d6e5ff]/85 p-4
                dark:border-[#3f6092] dark:bg-[#142a47]
              "
            >
              <p className="text-xs text-[#455775] dark:text-[#b6c7df]">
                စုစုပေါင်း ဝယ်ယူငွေ
              </p>

              <p
                className="
                  mt-2 break-all
                  font-[Georgia,serif] text-[clamp(1.9rem,3vw,2.6rem)] font-semibold
                  tabular-nums
                  text-[#0649dc]
                  dark:text-[#85bfff]
                "
              >
                {summary
                  ? money(summary.grandTotal)
                  : "—"}
              </p>
            </div>

            {/* NOTE */}

            <label className="block space-y-1">
              <span className="text-xs text-[#455775] dark:text-[#b6c7df]">
                မှတ်ချက်
              </span>

              <textarea
                rows={2}
                maxLength={2000}
                value={note}
                disabled={locked}
                onChange={(event) => {
                  setNote(event.target.value);
                }}
                placeholder="Optional note"
                className={`${input} resize-y`}
              />
            </label>

            {/* SAVE BUTTON */}
            {!PENDING_PRICE_ENABLED && items.some(item => item.product.pendingMaster) && (
              <p className="text-xs text-amber-700 dark:text-amber-300">
                Cart စာရင်းသွင်းနိုင်ပါသည်။ Product အသစ်ပါသော Draft ကို Save မလုပ်မီ Backend zero-price POS guard အတည်ပြုရန် လိုပါသည်။
              </p>
            )}

            {savedId !== null ? (
              <Link
                href={`/dashboard/purchases/${savedId}`}
                className={`${primary} w-full`}
              >
                <CheckCircle2 size={18} />

                ဝယ်ယူစာရင်း ကြည့်ရန်
              </Link>
            ) : (
              <button
                type="button"
                disabled={
                  busy ||
                  resolving ||
                  supplierDialogOpen ||
                              selectedProduct !== null ||
                  (
                    !uncertain &&
                    (
                      loading ||
                      Boolean(loadError) ||
                      !items.length ||
                      !summary
                    )
                  )
                }
                onClick={() => {
                  void savePurchase();
                }}
                className={`
                  ${primary}
                  min-h-14 w-full
                `}
              >
                {busy ? (
                  <Loader2
                    className="size-5 animate-spin"
                  />
                ) : (
                  <Save size={19} />
                )}

                {busy
                  ? "Saving..."
                  : uncertain
                    ? (recoveringProduct ? "Check Product & Continue" : "Retry Same Request")
                    : "ဝယ်ယူစာရင်း သိမ်းမည်"}
              </button>
            )}

            <p
              className="
                text-center text-[10px]
                leading-relaxed
                text-[#455775] dark:text-[#b6c7df]
              "
            >
              Product အသစ်များကို Save နှိပ်မှ Opening Stock 0 ဖြင့် ဖန်တီးပါမည်။ Draft သိမ်းထားချိန်တွင် Stock မတိုးသေးပါ။
              Confirm Purchase လုပ်မှ Stock တိုးပါမည်။
            </p>
          </div>
        </aside>
      </div>

      {/* =================================
          PRODUCT PURCHASE DIALOG
      ================================= */}

      {selectedProduct && dialogItem && (
        <div
          className="
            fixed inset-0 z-[70]
            flex items-center justify-center
            bg-black/55 p-3
            backdrop-blur-sm
          "
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="purchase-dialog-title"
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                closeDialog();
              }
            }}
            className="
              flex w-full min-w-0 max-w-lg
              md:max-w-3xl lg:max-w-4xl
              max-h-[calc(100dvh-24px)] flex-col
              overflow-hidden rounded-xl border border-[#a7bad8]
              bg-[#e5efff] shadow-[0_20px_60px_#0b183d50]
              dark:border-[#40536f] dark:bg-[#0f1d30] dark:shadow-[0_20px_70px_#020713cc]
            "
          >

            {/* DIALOG HEADER */}

            <header
              className="
                flex shrink-0 items-center
                justify-between gap-3
                border-b border-[#a7bad8]
                p-3 md:px-5 dark:border-[#40536f]
              "
            >
              <div className="flex items-center gap-3">

                <ProductImage
                  product={selectedProduct}
                />

                <div>
                  <h2
                    id="purchase-dialog-title"
                    className="font-[Georgia,serif] text-xl font-semibold"
                  >
                    {selectedProduct.name}
                  </h2>

                  <p
                    className="
                      mt-1 text-xs
                      text-[#455775] dark:text-[#b6c7df]
                    "
                  >
                    {selectedProduct.pendingMaster ? "Product Master · New purchase item" : "Purchase Product"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeDialog}
                aria-label="Close dialog"
                className={button}
              >
                <X size={20} />
              </button>
            </header>

            {/* DIALOG CONTENT */}

            <div
              className="
                min-h-0 flex-1 space-y-3
                overflow-y-auto overscroll-contain p-3 md:p-4
              "
            >

              <ErrorBox message={dialogError} />
              <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] md:gap-4">
                <div className="min-w-0 space-y-3">
              {/* CURRENT STOCK */}

              <div
                className="
                  flex items-center
                  justify-between
                  rounded-xl bg-[#dce9fc]
                  p-3 dark:bg-[#142237]
                "
              >
                <span className="text-xs text-[#455775] dark:text-[#b6c7df]">
                  {selectedProduct.pendingMaster ? "Product မဖန်တီးရသေးပါ" : "လက်ရှိကုန်ပစ္စည်း လက်ကျန်"}
                </span>

                <span className="text-sm font-semibold">
                  {selectedProduct.pendingMaster ? "—" : Number.isFinite(selectedProduct.stock)
                    ? selectedProduct.stock
                    : "—"}{" "}
                  {selectedProduct.unit}
                </span>
              </div>

              {/* =================================
                  QUANTITY INPUT
              ================================= */}

              <section className="space-y-2">

                <h3 className="text-sm font-semibold">
                  ဝယ်ယူ အရေအတွက်
                </h3>

                {isVissUnit(selectedProduct.unit) ? (
                  <div className="grid grid-cols-2 gap-3">

                    <label className="space-y-1">
                      <span className="text-xs text-[#455775] dark:text-[#b6c7df]">
                        ပိဿာ
                      </span>

                      <input
                        type="number"
                        inputMode="numeric"
                        min="0"
                        step="1"
                        value={dialogViss}
                        onChange={(event) => {
                          setDialogViss(
                            event.target.value
                          );

                          setDialogError("");
                        }}
                        className={`
                          ${input}
                          h-14 text-center
                          text-xl font-semibold
                          tabular-nums
                        `}
                      />
                    </label>

                    <label className="space-y-1">
                      <span className="text-xs text-[#455775] dark:text-[#b6c7df]">
                        ကျပ်သား
                      </span>

                      <input
                        type="number"
                        inputMode="numeric"
                        min="0"
                        max="99"
                        step="1"
                        value={dialogKyattha}
                        onChange={(event) => {
                          setDialogKyattha(
                            event.target.value
                          );

                          setDialogError("");
                        }}
                        className={`
                          ${input}
                          h-14 text-center
                          text-xl font-semibold
                          tabular-nums
                        `}
                      />
                    </label>
                  </div>
                ) : (
                  <input
                    type="number"
                    inputMode={allowsDecimalPurchase(selectedProduct) ? "decimal" : "numeric"}
                    min={purchaseQuantityStep(selectedProduct)}
                    step={purchaseQuantityStep(selectedProduct)}
                    value={dialogQuantity}
                    onChange={(event) => {
                      setDialogQuantity(
                        event.target.value
                      );

                      setDialogError("");
                    }}
                    className={`
                      ${input}
                      h-14 text-center
                      text-xl font-semibold
                      tabular-nums
                    `}
                  />
                )}

                {isPyiUnit(selectedProduct.unit) && (
                  purchasePrecision(selectedProduct) === 3 ? (
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { value: "0.25", label: "¼ ပြည်" },
                        { value: "0.5", label: "ပြည်ဝက်" },
                        { value: "0.75", label: "¾ ပြည်" },
                        { value: "1.5", label: "၁ ပြည်ခွဲ" },
                      ].map(({ value, label }) => (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={Number(dialogQuantity) === Number(value)}
                          onClick={() => {
                            setDialogQuantity(value);
                            setDialogError("");
                          }}
                          className={`min-h-12 rounded-lg px-1 text-xs font-semibold touch-manipulation ${
                            Number(dialogQuantity) === Number(value)
                              ? "bg-blue-600 text-white"
                              : "bg-[#dce9fc] dark:bg-[#203c61]"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-lg bg-amber-500/10 p-2 text-xs text-amber-700 dark:text-amber-300">
                      Backend ပြည်ယူနစ် ဒသမဝယ်ယူမှု မဖွင့်ရသေးပါ။ ပြည်အပြည့်ဖြင့်သာ ဝယ်ယူနိုင်ပါသည်။
                    </p>
                  )
                )}

                <p
                  className="
                    text-right text-xs
                    text-[#455775] dark:text-[#b6c7df]
                  "
                >
                  စုစုပေါင်း{" "}

                  {getQuantity(dialogItem) ?? "—"}{" "}

                  {selectedProduct.unit}
                </p>
              </section>

              {/* =================================
                  PRICE MODE
              ================================= */}

              <section className="space-y-3">
                <h3 className="text-sm font-semibold">
                  ဝယ်ဈေး သတ်မှတ်ရန်
                </h3>

                <div
                  className="
                    grid grid-cols-2 gap-1
                    rounded-xl
                    bg-[#dce9fc] p-1
                    dark:bg-[#142237]
                  "
                >
                  <button
                    type="button"
                    aria-pressed={dialogPriceMode === "unit"}
                    onClick={() => {
                      changePriceMode("unit");
                    }}
                    className={`
                      min-h-12 rounded-lg
                      px-2 text-xs font-semibold
                      transition-colors
                      ${
                        dialogPriceMode === "unit"
                          ? "bg-blue-600 text-white"
                          : "text-[#455775] dark:text-[#b6c7df]"
                      }
                    `}
                  >
                    တစ်ယူနစ် ဝယ်ဈေး
                  </button>

                  <button
                    type="button"
                    aria-pressed={dialogPriceMode === "total"}
                    onClick={() => {
                      changePriceMode("total");
                    }}
                    className={`
                      min-h-12 rounded-lg
                      px-2 text-xs font-semibold
                      transition-colors
                      ${
                        dialogPriceMode === "total"
                          ? "bg-blue-600 text-white"
                          : "text-[#455775] dark:text-[#b6c7df]"
                      }
                    `}
                  >
                    စုစုပေါင်း ဝယ်ဈေး
                  </button>
                </div>

                {/* PRICE INPUT */}

                <label className="block space-y-2">
                  <span className="text-xs text-[#455775] dark:text-[#b6c7df]">
                    {dialogPriceMode === "unit"
                      ? `တစ်ယူနစ် ဝယ်ဈေး (${selectedProduct.unit})`
                      : "စုစုပေါင်း ဝယ်ယူငွေ"}
                  </span>

                  <div className="relative">
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      value={dialogPrice}
                      placeholder="0"
                      onChange={(event) => {
                        setDialogPrice(
                          event.target.value
                        );

                        setDialogError("");
                      }}
                      className={`
                        ${input}
                        h-16 pr-14
                        text-right text-2xl
                        font-bold tabular-nums
                        appearance-none
                        [&::-webkit-inner-spin-button]:appearance-none
                        [&::-webkit-outer-spin-button]:appearance-none
                      `}
                    />

                    <span
                      className="
                        pointer-events-none
                        absolute right-3 top-1/2
                        -translate-y-1/2
                        text-sm text-[#455775] dark:text-[#b6c7df]
                      "
                    >
                      {shopCurrency.currencySymbol}
                    </span>
                  </div>
                </label>

                {/* EXISTING PURCHASE COST */}

                {typeof selectedProduct.unitCost === "number" &&
                  Number.isFinite(selectedProduct.unitCost) &&
                  selectedProduct.unitCost >= 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setDialogPriceMode("unit");

                        setDialogPrice(
                          selectedProduct.unitCost!.toFixed(2)
                        );

                        setDialogError("");
                      }}
                      className="
                        text-xs font-medium
                        text-[#0750ed]
                        dark:text-[#73b5ff]
                      "
                    >
                      မူလအရင်းဈေး{" "}
                      {money(selectedProduct.unitCost)}
                      {" "}အသုံးပြုမည်
                    </button>
                  )}
              </section>

                </div>
                <div className="min-w-0 space-y-3">
              {/* =================================
                  CALCULATED RESULT
              ================================= */}

              <section
                className="
                  space-y-3 rounded-xl border border-[#8caddf]
                  bg-[#d6e5ff] p-4 dark:border-[#3f6092] dark:bg-[#142a47]
                "
              >

                <div className="flex justify-between gap-2">
                  <span className="text-xs text-[#455775] dark:text-[#b6c7df]">
                    ဝယ်ယူအရေအတွက်
                  </span>

                  <span className="text-sm font-medium">
                    {dialogResult?.quantity ?? "—"}{" "}
                    {selectedProduct.unit}
                  </span>
                </div>

                <div className="flex justify-between gap-2">
                  <span className="text-xs text-[#455775] dark:text-[#b6c7df]">
                    တစ်ယူနစ် ဝယ်ဈေး
                  </span>

                  <span className="text-sm font-medium tabular-nums">
                    {dialogResult
                      ? money(dialogResult.unitCost)
                      : "—"}
                  </span>
                </div>

                <div
                  className="
                    border-t border-blue-500/15
                    pt-3
                  "
                >
                  <p className="text-xs text-[#455775] dark:text-[#b6c7df]">
                    စုစုပေါင်း ဝယ်ယူငွေ
                  </p>

                  <p
                    className="
                      mt-2 font-[Georgia,serif] text-3xl font-semibold
                      tabular-nums text-[#0750ed]
                      dark:text-[#85bfff]
                    "
                  >
                    {dialogResult
                      ? money(dialogResult.amount)
                      : "—"}
                  </p>
                </div>
              </section>

              {dialogResult && dialogPriceMode === "total" && (
                <p className="text-xs text-[#455775] dark:text-[#b6c7df]">
                  တစ်ယူနစ်ဝယ်ဈေးသည် ခန့်မှန်းဖော်ပြချက်ဖြစ်ပြီး
                  ထည့်သွင်းထားသော စုစုပေါင်းဝယ်ဈေးအတိုင်း သိမ်းဆည်းပါမည်။
                </p>
              )}
                </div>
              </div>
            </div>

            {/* =================================
                DIALOG FOOTER
            ================================= */}

            <footer
              className="
                grid shrink-0
                grid-cols-[1fr_2fr] gap-3
                border-t border-[#a7bad8]
                px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]
                dark:border-[#40536f]
              "
            >
              <button
                type="button"
                onClick={closeDialog}
                className={`${button} min-h-12 touch-manipulation`}
              >
                ပယ်ဖျက်မည်
              </button>

              <button
                type="button"
                disabled={
                  locked ||
                  !dialogResult
                }
                onClick={confirmProduct}
                className={`${primary} min-h-12 touch-manipulation`}
              >
                {editingLineId !== null ? (
                  <CheckCircle2 size={18} />
                ) : (
                  <Plus size={18} />
                )}

                {editingLineId !== null
                  ? "ပြင်ဆင်မည်"
                  : "စာရင်းထည့်မည်"}
              </button>
            </footer>
          </section>
        </div>
      )}
      {/* QUICK CREATE SUPPLIER DIALOG */}
      {supplierDialogOpen && (
        <CreateSupplierDialog
          open={supplierDialogOpen}
          horizon
          onClose={() => setSupplierDialogOpen(false)}
          onCreated={handleSupplierCreated}
        />
      )}
    </div>
  );
}
