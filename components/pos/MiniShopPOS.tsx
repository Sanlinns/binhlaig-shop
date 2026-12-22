"use client";

import { useMoneyFormatter } from "@/components/currency/CurrencyProvider";
import { isMoneyEditingValue, parseCashInput } from "@/lib/currency/money";
import { terminalUrl } from "./terminal-url";
import Image from "next/image";

import { useState, useRef, useMemo, useEffect, useLayoutEffect, type FormEvent } from "react";
import { Search, Camera, ScanBarcode, ScanLine, ShoppingCart, Package, Pencil, Trash2, Wallet, Banknote, Smartphone, RefreshCw, Loader2, CheckCircle2, AlertCircle, Printer, X, ChevronLeft, ChevronRight, LockKeyhole, Star, History, SlidersHorizontal } from "lucide-react";
import { type POSProduct, type CartItem, type PaymentMethod, type CheckoutReceipt, type CheckoutRequest,  getCartTotal, getLineTotal, moneyToMinor, moneyFromMinor, getOriginalLineTotal, hasPriceOverride, getEffectiveUnitPrice, getQuantityPolicy, getCartQuantityLabel, getReservedQuantityMinor, isValidCartItemQuantity, toCheckoutItems } from "@/lib/pos/types";
import {
  isPyiUnit, toQuantityMinor, fromQuantityMinor,
  getMinimumQuantityMinor, validateSaleSelection, formatQuantity,
} from "@/lib/pos/sale-weight";
import { readPrintOptions, type ReceiptSetting, type ReceiptPrintOptions } from "@/lib/receipt-settings/types";
import { printPOSReceipt } from "@/lib/receipt-settings/print";
import POSReceipt from "./POSReceipt";
import ProductBarcodeScanner from "./ProductBarcodeScanner";
import ProductSaleDialog, { type ProductSaleSelection } from "./ProductSaleDialog";
import POSHeader from "./POSHeader";
import POSStaffGuard, { type POSStaffGuardControls } from "./POSStaffGuard";

type Props = { initialProducts: POSProduct[]; cashierName: string };
type WorkspaceProps = Pick<Props, "initialProducts"> & POSStaffGuardControls;
type POSCartLine = CartItem & { lineId: number };
type CompletedSale = {
  receipt: CheckoutReceipt;
  items: POSCartLine[];
  paymentMethod: PaymentMethod;
  cashGiven: number;
  changeAmount: number;
  cashierName: string;
};
const BRAND_LOGO = "/bg_darkmode.png";
const CART_PAGE_SIZE = 5;
type ToolbarMode = "browse" | "search" | "barcode" | "filters";
type ProductView = "all" | "favorites" | "recent";
type StockFilter = "all" | "available" | "unavailable";
type CatalogPreferences = { key: string; favorites: number[]; recent: number[] };
const toolbarButton = "grid size-11 shrink-0 place-items-center rounded-lg border border-neutral-200 bg-white text-neutral-600 hover:bg-blue-50 hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-blue-500 disabled:opacity-40 dark:border-white/10 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-blue-950 touch-manipulation";

function readProductIds(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((id): id is number => typeof id === "number" && Number.isSafeInteger(id) && id > 0))];
}
const PAGE_SIZES = [24, 48, 72] as const;
const categoryLabels: Record<string, string> = {
  ALL: "အားလုံး", FOOD: "အစားအစာ", VEGETABLE: "ဟင်းသီးဟင်းရွက်", FRESH_FRUIT: "သစ်သီး", MEAT: "အသား", FISH: "ငါး", DRINK: "အချိုရည်", SNACK: "မုန့်", HOUSEHOLD: "အိမ်သုံးပစ္စည်း", BARCODE_PRODUCT: "Barcode", OTHER: "အခြား",
};
const panel = "rounded-xl bg-linear-to-br from-blue-50/70 via-white to-neutral-100/20 shadow-sm ring-1 ring-black/5 dark:from-blue-950/40 dark:via-neutral-950 dark:to-neutral-800/20 dark:ring-white/10";
const inputClass = "h-12 w-full min-w-0 rounded-xl border border-neutral-200 bg-white px-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 dark:border-white/10 dark:bg-neutral-900";
const buttonClass = "inline-flex min-h-11 touch-manipulation items-center justify-center gap-2 rounded-lg bg-neutral-100 px-3 text-sm font-medium hover:bg-neutral-200 disabled:opacity-40 dark:bg-white/10 dark:hover:bg-white/15";
const primaryButton = "inline-flex min-h-12 touch-manipulation items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 font-semibold text-white hover:bg-blue-700 disabled:opacity-40";

// Quantity scale is independent of money (1000 vs 100).
// Invalid stock/reservations fail closed rather than being rounded.
function stockMinor(stock: number) {
  const minor = toQuantityMinor(stock);
  return Number.isSafeInteger(minor) && minor >= 0 ? minor : 0;
}
function minimumMinor(product: POSProduct) {
  return getMinimumQuantityMinor(product.unit, getQuantityPolicy(product));
}
function quantityLabel(item: CartItem) {
  return getCartQuantityLabel(item);
}
function reservedMinor(items: POSCartLine[], productId: number, excludeLineId?: number | null) {
  const minor = getReservedQuantityMinor(
    items.filter(item => item.lineId !== excludeLineId), productId
  );
  return Number.isSafeInteger(minor) && minor >= 0 ? minor : Infinity;
}
function remainingStockMinor(product: POSProduct, items: POSCartLine[], excludeLineId?: number | null) {
  return Math.max(0, stockMinor(product.stock) - reservedMinor(items, product.id, excludeLineId));
}
function cartValidationError(items: POSCartLine[]) {
  if (!items.length) return "Cart ထဲတွင် ပစ္စည်း မရှိပါ။";
  if (items.length > 100) return "အများဆုံး စာရင်း ၁၀၀ ကြောင်းသာ ထည့်နိုင်ပါသည်။";
  for (const item of items) {
    if (!isValidCartItemQuantity(item)) {
      return `${item.product.name} ရောင်းချမည့် ယူနစ် သို့မဟုတ် အရေအတွက် မှားနေပါသည်။ Cart ကို ပြန်ပြင်ပါ။`;
    }
    if (!item.product.available || reservedMinor(items, item.product.id) > stockMinor(item.product.stock)) {
      return `${item.product.name} လက်ကျန် မလုံလောက်ပါ။ Cart ကို ပြန်ပြင်ပါ။`;
    }
    const minor = moneyToMinor(getLineTotal(item));
    if (!Number.isSafeInteger(minor) || minor <= 0) return "ရောင်းရငွေ မှားနေပါသည်။";
    if (isPyiUnit(item.product.unit) && item.customLineTotal !== undefined && hasPriceOverride(item)) {
      return `${item.product.name} ကို မူလရောင်းဈေးဖြင့်သာ ရောင်းချနိုင်ပါသည်။`;
    }
  }
  const totalMinor = moneyToMinor(getCartTotal(items));
  return Number.isSafeInteger(totalMinor) && totalMinor > 0 ? null : "စုစုပေါင်း ရောင်းရငွေ မှားနေပါသည်။";
}
// B — Bottom Floating Capsule. Its position and size stay fixed while
// only the icon alternates. The existing product scanner handles the click.
function FloatingScanButton({ onClick, disabled }: { onClick: () => void; disabled: boolean }) {
  const [showCamera, setShowCamera] = useState(true);

  useEffect(() => {
    if (disabled) return;
    const timer = window.setInterval(() => {
      setShowCamera(previous => !previous);
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [disabled]);

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label="Camera ဖြင့် Barcode ဖတ်ရန်"
      title="Scan product barcode"
      className="relative isolate inline-flex h-[52px] w-[120px] shrink-0 touch-manipulation items-center justify-center gap-2 overflow-hidden rounded-full border border-white/20 bg-linear-to-br from-blue-500 via-blue-600 to-indigo-600 px-4 text-white shadow-[0_4px_20px_rgba(37,99,235,0.4)] transition-all duration-300 enabled:hover:shadow-[0_6px_26px_rgba(37,99,235,0.55)] enabled:active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:transition-none"
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-1 top-0 h-1/2 rounded-full bg-linear-to-b from-white/20 to-transparent"/>
      <span aria-hidden="true" className="relative size-6 shrink-0">
        <Camera
          size={24}
          strokeWidth={1.9}
          className={`absolute inset-0 transition-all duration-300 ease-in-out motion-reduce:transition-none ${showCamera ? "translate-y-0 scale-100 opacity-100" : "-translate-y-2 scale-75 opacity-0"}`}
        />
        <ScanBarcode
          size={24}
          strokeWidth={1.9}
          className={`absolute inset-0 transition-all duration-300 ease-in-out motion-reduce:transition-none ${showCamera ? "translate-y-2 scale-75 opacity-0" : "translate-y-0 scale-100 opacity-100"}`}
        />
      </span>
      <span className="relative text-sm font-semibold tracking-wide">Scan</span>
    </button>
  );
}

function Pagination({ page, pages, count, disabled, onChange, label }: { page: number; pages: number; count: number; disabled: boolean; onChange: (page: number) => void; label: string }) {
  if (!count) return null;
  return <nav aria-label={label} className="flex shrink-0 items-center justify-between gap-2 border-t border-neutral-200/70 px-3 py-2 dark:border-white/10">
    <button type="button" aria-label="Previous page" disabled={disabled || page === 1} onClick={() => onChange(page - 1)} className={`${buttonClass} min-w-12`}><ChevronLeft size={20}/></button>
    <div aria-live="polite" className="text-center text-xs tabular-nums"><p className="font-semibold">{(page - 1) * CART_PAGE_SIZE + 1}–{Math.min(page * CART_PAGE_SIZE, count)} / {count}</p><p className="text-neutral-500">Page {page} / {pages}</p></div>
    <button type="button" aria-label="Next page" disabled={disabled || page === pages} onClick={() => onChange(page + 1)} className={`${buttonClass} min-w-12`}><ChevronRight size={20}/></button>
  </nav>;
}

// Keep the existing server page Props compatible. The active cashier comes
// exclusively from the verified POS staff session, not the owner name.
export default function MiniShopPOS({ initialProducts }: Props) {
  return <POSStaffGuard>{(controls) => <MiniShopPOSWorkspace initialProducts={initialProducts} {...controls}/>}</POSStaffGuard>;
}

function MiniShopPOSWorkspace({ initialProducts, staff, locked: staffLocked, onLock, setRequiredStaffId }: WorkspaceProps) {
  const { config: currency, formatMoney } = useMoneyFormatter();
  const [products, setProducts] = useState(initialProducts);
  const [cart, setCart] = useState<POSCartLine[]>([]);
  const nextLineId = useRef(1);
  const [cartPage, setCartPage] = useState(1);
  const [paymentPage, setPaymentPage] = useState(1);
  const [selectedProduct, setSelectedProduct] = useState<POSProduct | null>(null);
  const [editingProduct, setEditingProduct] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [toolbarMode, setToolbarMode] = useState<ToolbarMode>("browse");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [productView, setProductView] = useState<ProductView>("all");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const preferenceKey = `binhlaig.pos.catalog.v1.shop.${staff.shopId}`;
  const [preferences, setPreferences] = useState<CatalogPreferences>({ key: "", favorites: [], recent: [] });
  const [category, setCategory] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(24);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [cashGiven, setCashGiven] = useState("");
  const [paymentVerified, setPaymentVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [printError, setPrintError] = useState("");
  const [completed, setCompleted] = useState<CompletedSale | null>(null);
  const [receiptConfig, setReceiptConfig] = useState<{ receiptNo: string; settings: ReceiptSetting; options: ReceiptPrintOptions } | null>(null);
  const [receiptConfigError, setReceiptConfigError] = useState("");
  const [receiptConfigRetry, setReceiptConfigRetry] = useState(0);
  const [uncertain, setUncertain] = useState(false);
  const requestRef = useRef<CheckoutRequest | null>(null);
  const savingRef = useRef(false);
  const refreshingRef = useRef(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const catalogRef = useRef<HTMLDivElement>(null);
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const completedReceiptNo = completed?.receipt.receiptNo;
  const activeReceiptConfig = receiptConfig && receiptConfig.receiptNo === completedReceiptNo ? receiptConfig : null;
  const locked = staffLocked || busy || refreshing || paymentOpen || uncertain || selectedProduct !== null || completed !== null;
  useEffect(() => {
    if (locked && cameraOpen) setCameraOpen(false);
  }, [locked, cameraOpen]);
  const total = getCartTotal(cart);
  const cartPages = Math.max(1, Math.ceil(cart.length / CART_PAGE_SIZE));
  const currentCartPage = Math.min(cartPage, cartPages);
  const currentPaymentPage = Math.min(paymentPage, cartPages);
  const visibleCart = cart.slice((currentCartPage - 1) * CART_PAGE_SIZE, currentCartPage * CART_PAGE_SIZE);
  const visiblePaymentCart = cart.slice((currentPaymentPage - 1) * CART_PAGE_SIZE, currentPaymentPage * CART_PAGE_SIZE);
  const cashAmount = Number(cashGiven || 0);
  const cashValid = Number.isFinite(total) && total > 0 && Number.isFinite(cashAmount) && cashAmount >= total && Number.isSafeInteger(moneyToMinor(cashAmount)) && Math.abs(cashAmount - moneyFromMinor(moneyToMinor(cashAmount))) < 0.000001;
  const change = cashValid ? moneyFromMinor(Math.max(0, moneyToMinor(cashAmount) - moneyToMinor(total))) : 0;
  const editingLine = cart.find(item => item.lineId === editingProduct);

  // Keep the original cashier bound to an unfinished sale, including a
  // completed receipt that has not yet been dismissed. The guard stays mounted.
  useLayoutEffect(() => {
    setRequiredStaffId(cart.length || busy || paymentOpen || uncertain || selectedProduct || completed ? staff.staffId : null);
  }, [cart.length, busy, paymentOpen, uncertain, selectedProduct, completed, staff.staffId, setRequiredStaffId]);

  useEffect(() => {
    if (!(cart.length || busy || uncertain || completed)) return;
    function warn(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = ""; }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [cart.length, busy, uncertain, completed]);

  // Receipt settings failures must never cause checkout to be submitted again.
  useEffect(() => {
    if (!completedReceiptNo || staffLocked) return;
    const controller = new AbortController();
    async function loadConfig() {
      try {
        const response = await fetch(terminalUrl("/api/settings/receipt"), { cache: "no-store", signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data?.message || `Receipt Settings HTTP ${response.status}`);
        if (!Number.isSafeInteger(data?.shopId) || data.shopId <= 0 || !Array.isArray(data.ads)) throw new Error("Receipt Settings response မှားနေပါသည်။");
        if (!controller.signal.aborted && completedReceiptNo) {
          setReceiptConfig({ receiptNo: completedReceiptNo, settings: data, options: readPrintOptions(data.shopId) });
          setReceiptConfigError("");
        }
      } catch (err) {
        if (!controller.signal.aborted) setReceiptConfigError(err instanceof Error ? err.message : "Receipt Settings ဖတ်၍ မရပါ။");
      }
    }
    void loadConfig();
    return () => controller.abort();
  }, [completedReceiptNo, receiptConfigRetry, staffLocked]);

  // Only product IDs are stored locally. Preferences are scoped to shop and browser.
  useEffect(() => {
    let favorites: number[] = [];
    let recent: number[] = [];
    try {
      const raw = window.localStorage.getItem(preferenceKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        favorites = readProductIds(parsed?.favorites);
        recent = readProductIds(parsed?.recent).slice(0, 50);
      }
    } catch { /* Private browsing or invalid storage: use empty preferences. */ }
    setPreferences({ key: preferenceKey, favorites, recent });
  }, [preferenceKey]);

  useEffect(() => {
    if (preferences.key !== preferenceKey) return;
    try {
      window.localStorage.setItem(preferenceKey, JSON.stringify({
        favorites: preferences.favorites,
        recent: preferences.recent,
      }));
    } catch { /* POS remains usable when storage is unavailable. */ }
  }, [preferences, preferenceKey]);

  const favoriteIds = useMemo(() => new Set(preferences.key === preferenceKey ? preferences.favorites : []), [preferences, preferenceKey]);
  const recentIds = useMemo(() => preferences.key === preferenceKey ? preferences.recent : [], [preferences, preferenceKey]);

  function toggleFavorite(id: number) {
    if (locked || preferences.key !== preferenceKey) return;
    setPreferences(previous => ({
      ...previous,
      favorites: previous.favorites.includes(id) ? previous.favorites.filter(value => value !== id) : [...previous.favorites, id],
    }));
  }

  function openToolbar(mode: ToolbarMode) {
    if (locked) return;
    setToolbarMode(mode);
    setQuery("");
    setPage(1);
  }

  function closeToolbar() {
    if (locked) return;
    setToolbarMode("browse");
    setQuery("");
    setPage(1);
    window.requestAnimationFrame(() => searchButtonRef.current?.focus({ preventScroll: true }));
  }

  useEffect(() => {
    if (locked || cameraOpen || (toolbarMode !== "search" && toolbarMode !== "barcode")) return;
    searchRef.current?.focus({ preventScroll: true });
  }, [toolbarMode, locked, cameraOpen]);

  useEffect(() => {
    function onShortcut(event: KeyboardEvent) {
      if (locked || cameraOpen || event.isComposing || event.repeat) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setToolbarMode("search");
        setPage(1);
        searchRef.current?.focus({ preventScroll: true });
      }
    }
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, [locked, cameraOpen]);

  const categories = useMemo(() => ["ALL", ...new Set(products.map(product => product.category).filter(value => value && value !== "ALL"))], [products]);
  const filteredProducts = useMemo(() => {
    const text = query.trim().toLowerCase();
    const recentRank = new Map(recentIds.map((id, index) => [id, index]));
    const result = products.filter(product => {
      const available = product.available && remainingStockMinor(product, cart) >= minimumMinor(product);
      // A text search covers the entire catalog, not just the active category.
      if (stockFilter === "available" && !available) return false;
      if (stockFilter === "unavailable" && available) return false;
      if (text) return [product.name, product.sku, product.barcode].some(value => (value || "").toLowerCase().includes(text));
      if (productView === "favorites") return favoriteIds.has(product.id);
      if (productView === "recent") return recentRank.has(product.id);
      return category === "ALL" || product.category === category;
    });
    if (!text && productView === "recent") result.sort((a, b) => (recentRank.get(a.id) ?? Infinity) - (recentRank.get(b.id) ?? Infinity));
    return result;
  }, [products, category, query, productView, favoriteIds, recentIds, stockFilter, cart]);
  const totalProducts = filteredProducts.length;
  const totalPages = Math.max(1, Math.ceil(totalProducts / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalProducts);
  const paginatedProducts = filteredProducts.slice(startIndex, endIndex);
  const visiblePages = Array.from(new Set([1, currentPage - 1, currentPage, currentPage + 1, totalPages])).filter(value => value >= 1 && value <= totalPages).sort((a,b) => a-b);
  useEffect(() => { catalogRef.current?.scrollTo({ top: 0 }); }, [currentPage, category, query, pageSize, productView, stockFilter]);

  function invalidateRequest() {
    requestRef.current = null;
    setUncertain(false);
  }
  function addProduct(product: POSProduct) {
    if (locked) return;
    if (!product.available || remainingStockMinor(product, cart) < minimumMinor(product)) { setError(`${product.name} လက်ကျန် မလုံလောက်ပါ။`); return; }
    if (cart.length >= 100) { setError("အများဆုံး စာရင်း ၁၀၀ ကြောင်းသာ ထည့်နိုင်ပါသည်။"); return; }
    setRequiredStaffId(staff.staffId);
    setError(""); setEditingProduct(null); setSelectedProduct(product);
  }
  function editProduct(item: POSCartLine) {
    if (locked) return;
    setRequiredStaffId(staff.staffId);
    setError(""); setEditingProduct(item.lineId); setSelectedProduct(item.product);
  }
  function closeProductDialog() {
    if (staffLocked) return;
    setSelectedProduct(null); setEditingProduct(null);
    window.setTimeout(() => searchRef.current?.focus(), 0);
  }
  function confirmProduct(quantity: number, selection: ProductSaleSelection) {
    if (staffLocked || !selectedProduct || busy || refreshing || uncertain || paymentOpen) return;
    const product = selectedProduct;
    const quantityMinor = toQuantityMinor(quantity);
    const validSaleUnit = validateSaleSelection({
      saleUnit: selection.saleUnit,
      saleQuantity: selection.saleQuantity,
      stockQuantity: quantity,
    }, product.unit, getQuantityPolicy(product));
    if (!Number.isSafeInteger(quantityMinor) || quantityMinor < minimumMinor(product) || !validSaleUnit) {
      setError("ရောင်းချမည့် အရေအတွက် သို့မဟုတ် ယူနစ် မှားနေပါသည်။"); return;
    }
    const custom = selection.customLineTotal;
    if (custom !== undefined && (!Number.isFinite(custom) || custom <= 0 || !Number.isSafeInteger(moneyToMinor(custom)) || Math.abs(custom - moneyFromMinor(moneyToMinor(custom))) > 0.000001)) { setError("ရောင်းဈေး မှားနေပါသည်။"); return; }
    const existing = cart.find(item => item.lineId === editingProduct);
    if (!existing && cart.length >= 100) { setError("အများဆုံး စာရင်း ၁၀၀ ကြောင်းသာ ထည့်နိုင်ပါသည်။"); return; }
    if (!product.available || quantityMinor > remainingStockMinor(product, cart, editingProduct)) { setError("ပစ္စည်းလက်ကျန် မလုံလောက်ပါ။"); return; }
    const nextItem: POSCartLine = { lineId: existing?.lineId ?? nextLineId.current++, product, qty: fromQuantityMinor(quantityMinor), saleUnit: selection.saleUnit, saleQuantity: selection.saleQuantity, customLineTotal: custom };
    if (isPyiUnit(product.unit) && custom !== undefined && hasPriceOverride(nextItem)) {
      setError("ပြည်ယူနစ်ကို မူလရောင်းဈေးဖြင့်သာ ရောင်းချနိုင်ပါသည်။"); return;
    }
    const lineMinor = moneyToMinor(getLineTotal(nextItem));
    if (!Number.isSafeInteger(lineMinor) || lineMinor <= 0) { setError("ရောင်းရငွေ မှားနေပါသည်။"); return; }
    setRequiredStaffId(staff.staffId);
    invalidateRequest(); setError("");
    setCart(previous => existing ? previous.map(item => item.lineId === existing.lineId ? nextItem : item) : [...previous, nextItem]);
    if (!existing) setCartPage(Math.ceil((cart.length + 1) / CART_PAGE_SIZE));
    closeProductDialog();
  }
  function removeProduct(id: number) {
    if (locked) return;
    invalidateRequest();
    setCartPage(Math.min(currentCartPage, Math.max(1, Math.ceil((cart.length - 1) / CART_PAGE_SIZE))));
    setCart(previous => previous.filter(item => item.lineId !== id));
  }
  function clearCart() {
    if (locked) return;
    if (cart.length && !window.confirm("Cart ထဲရှိ အရောင်းစာရင်းအားလုံး ဖျက်မည်လား။")) return;
    invalidateRequest(); setCart([]); setCartPage(1); setPaymentPage(1); setError(""); searchRef.current?.focus();
  }
  function openCamera() {
    if (locked || cameraOpen) return;
    setError("");
    setCameraOpen(true);
  }

  function closeCamera() {
    setCameraOpen(false);
  }

  function manualBarcode() {
    setCameraOpen(false);
    openToolbar("barcode");
  }

  function handleCameraBarcode(raw: string): string | null {
    if (!cameraOpen || locked) return "POS အခြေအနေ ပြောင်းသွားပါသည်။ ပြန်စမ်းပါ။";
    const code = raw.trim();
    // UPC-A may be returned as its equivalent leading-zero EAN-13.
    // Only accept exact barcode matches, including that standard equivalence.
    const aliases = new Set([code]);
    if (/^[0-9]{12}$/.test(code)) aliases.add("0" + code);
    if (/^0[0-9]{12}$/.test(code)) aliases.add(code.slice(1));
    const matches = products.filter(product => aliases.has((product.barcode || "").trim()));
    if (matches.length === 0) return `Barcode ${code} နှင့် ကိုက်ညီသော ပစ္စည်း မတွေ့ပါ။`;
    if (matches.length > 1) return "Barcode တစ်ခုတည်းဖြင့် ပစ္စည်းတစ်မျိုးထက်ပိုတွေ့ပါသည်။ Product Barcode ကို ပြင်ဆင်ပါ။";
    const product = matches[0];
    if (!product.available || remainingStockMinor(product, cart) < minimumMinor(product)) return `${product.name} လက်ကျန် မလုံလောက်ပါ။`;
    if (cart.length >= 100) return "အများဆုံး စာရင်း ၁၀၀ ကြောင်းသာ ထည့်နိုင်ပါသည်။";
    setCameraOpen(false);
    setToolbarMode("browse");
    setQuery("");
    setPage(1);
    // Reuse the existing quantity dialog, stock validation and checkout logic.
    addProduct(product);
    return null;
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked) return;
    const text = query.trim();
    if (!text) return;
    const exact = products.filter(product => product.barcode === text || (product.sku || "").toLowerCase() === text.toLowerCase());
    if (exact.length !== 1) {
      // Plain text search filters as you type; Enter does not report a
      // barcode error unless the operator explicitly opened Barcode mode.
      if (exact.length || toolbarMode === "barcode") setError(exact.length ? "Barcode နှင့် ကိုက်ညီသော ပစ္စည်း တစ်မျိုးထက်ပိုနေပါသည်။" : "Barcode နှင့် ကိုက်ညီသော ပစ္စည်း မတွေ့ပါ။");
      return;
    }
    addProduct(exact[0]); setQuery(""); setPage(1);
  }
  async function refreshProducts() {
    if (refreshingRef.current) return;
    refreshingRef.current = true; setRefreshing(true);
    try {
      const response = await fetch(terminalUrl("/api/pos/products"), { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.message || "Product refresh failed.");
      if (!Array.isArray(data.products)) throw new Error("Invalid products.");
      const nextProducts = data.products as POSProduct[];
      setProducts(nextProducts); setPage(1);
      setCategory(current => current === "ALL" || nextProducts.some(product => product.category === current) ? current : "ALL");
      // Never silently resize an agreed sale. Preserve custom totals.
      setCart(previous => previous.map(item => ({ ...item, product: nextProducts.find(entry => entry.id === item.product.id) ?? { ...item.product, available: false } })));
    } catch (err) { setError(err instanceof Error ? err.message : "Refresh failed."); }
    finally { refreshingRef.current = false; setRefreshing(false); }
  }
  const needsCatalog = initialProducts.length === 0;
  useEffect(() => {
    if (!needsCatalog || staffLocked) return;
    const controller = new AbortController();
    void fetch(terminalUrl("/api/pos/products"), { cache: "no-store", signal: controller.signal })
      .then(async res => {
        const result = await res.json();
        if (!res.ok || !Array.isArray(result.products)) throw new Error(result.message || "Products unavailable");
        if (!controller.signal.aborted) setProducts(result.products);
      })
      .catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [needsCatalog, staffLocked, staff.id]);

  function openPayment() {
    if (!cart.length || locked) return;
    const validation = cartValidationError(cart);
    if (validation) { setError(validation); return; }
    setRequiredStaffId(staff.staffId);
    setError(""); setPaymentMethod("CASH"); setCashGiven(String(total)); setPaymentVerified(false); setPaymentPage(1); setPaymentOpen(true); invalidateRequest();
  }
  function closePayment() {
    if (staffLocked || busy || uncertain) return;
    setPaymentOpen(false); setError(""); invalidateRequest();
  }
  function updateCash(value: string) {
    if (staffLocked || busy || uncertain) return;
    if (!isMoneyEditingValue(value, currency)) return;
    setCashGiven(value); invalidateRequest();
  }
  async function checkout() {
    if (staffLocked || savingRef.current || !cart.length || !paymentOpen) return;
    // Validate a new checkout only. An uncertain retry must keep the exact
    // previous request ID and payload, even if product capabilities change.
    if (!requestRef.current) {
      if (paymentMethod === "CASH" && parseCashInput(cashGiven, currency, total) === null) { setError("လက်ခံရရှိငွေ မှန်ကန်စွာ ထည့်ပါ။"); return; }
      const validation = cartValidationError(cart);
      if (validation) { setError(validation); return; }
    }
    if (paymentMethod === "CASH" && !cashValid) { setError("လက်ခံငွေ မလုံလောက်ပါ သို့မဟုတ် ငွေပမာဏ မှားနေပါသည်။"); return; }
    if (paymentMethod === "MOBILE_PAY" && !paymentVerified) { setError("ငွေလွှဲလက်ခံရရှိမှု အတည်ပြုပေးပါ။"); return; }
    setRequiredStaffId(staff.staffId);
    savingRef.current = true; setBusy(true); setError("");
    try {
      // Retain exactly the same payload and request ID when outcome is unknown.
      const payload: CheckoutRequest = requestRef.current ?? {
        requestId: crypto.randomUUID(), paymentMethod,
        cashGiven: paymentMethod === "CASH" ? cashAmount : total,
        expectedTotal: total,
        items: toCheckoutItems(cart),
      };
      requestRef.current = payload;
      const response = await fetch(terminalUrl("/api/pos/checkout"), { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json", "X-POS-Staff-ID": String(staff.id) }, body: JSON.stringify(payload) });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok || !data?.receipt?.receiptNo) {
        const unknown = uncertain || data?.uncertain !== false;
        setUncertain(unknown);
        if (!unknown) requestRef.current = null;
        setError([data?.message || "Checkout ကို အတည်မပြုနိုင်ပါ။", `HTTP ${response.status} | ${data?.code || "CHECKOUT_ERROR"}`, data?.stage ? `Stage: ${data.stage}` : "", `Request ID: ${payload.requestId}`].filter(Boolean).join("\n"));
        if (["POS_STAFF_LOCKED", "POS_STAFF_CHANGED", "OWNER_SESSION_REQUIRED", "SESSION_REQUIRED", "SESSION_EXPIRED"].includes(data?.code)) onLock();
        return;
      }
      setReceiptConfig(null); setReceiptConfigError(""); setPrintError("");
      setCompleted({ receipt: data.receipt, items: cart.map(item => ({ ...item })), paymentMethod: payload.paymentMethod, cashGiven: payload.cashGiven, changeAmount: data.changeAmount ?? 0, cashierName: staff.fullName });
      // Recent means successfully checked out, not merely viewed or selected.
      const soldIds = [...new Set(cart.map(item => item.product.id))];
      setPreferences(previous => previous.key === preferenceKey ? {
        ...previous, recent: [...new Set([...soldIds, ...previous.recent])].slice(0, 50),
      } : previous);
      setCart([]); setCartPage(1); setPaymentPage(1); setPaymentOpen(false); setUncertain(false);
      requestRef.current = null;
      await refreshProducts();
    } catch (err) {
      setUncertain(requestRef.current !== null);
      setError([err instanceof Error ? err.message : "Checkout failed.", requestRef.current ? `Request ID: ${requestRef.current.requestId}` : ""].filter(Boolean).join("\n"));
    } finally { savingRef.current = false; setBusy(false); }
  }
  async function printReceipt() {
    if (staffLocked) return;
    setPrintError("");
    const receipt = document.getElementById("pos-receipt");
    if (!completed || !receipt || !activeReceiptConfig) { setPrintError("Receipt Settings အဆင်သင့် မဖြစ်သေးပါ။"); return; }
    try { await printPOSReceipt(receipt, activeReceiptConfig.options); }
    catch (err) { setPrintError(err instanceof Error ? err.message : "Receipt Print ထုတ်၍မရပါ။"); }
  }

  return (
    <main className="flex h-full min-h-0 w-full min-w-0 flex-col gap-2 overflow-hidden p-2 text-neutral-950 sm:gap-3 sm:p-3 dark:text-neutral-50 print:block print:h-auto print:overflow-visible">
      <POSHeader staff={staff} onLock={onLock}/>
      {error && !paymentOpen && <div role="alert" className="flex shrink-0 items-start gap-2 rounded-xl bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-300 print:hidden"><AlertCircle className="size-5 shrink-0"/><span className="whitespace-pre-line break-words">{error}</span></div>}
      <div className="grid min-h-0 min-w-0 flex-1 gap-3 overflow-y-auto overscroll-contain md:grid-cols-[minmax(0,1fr)_300px] md:grid-rows-[minmax(0,1fr)] md:overflow-hidden lg:grid-cols-[minmax(0,1fr)_350px] xl:grid-cols-[minmax(0,1fr)_400px] print:hidden">
        <section className={`${panel} flex min-h-[320px] min-w-0 flex-col gap-2 overflow-hidden p-2 md:min-h-0`}>
          {/* Smart toolbar: browse, search, barcode and filter occupy one row. */}
          <div className="flex min-h-11 min-w-0 shrink-0 items-center gap-1.5" onKeyDown={event => { if (event.key === "Escape" && toolbarMode !== "browse") { event.preventDefault(); closeToolbar(); } }}>
            {toolbarMode === "browse" ? <>
              <button ref={searchButtonRef} type="button" disabled={locked} onClick={() => openToolbar("search")} aria-label="ပစ္စည်းရှာရန်" title="Search (Ctrl / Cmd + K)" className="grid size-11 shrink-0 place-items-center rounded-lg bg-blue-600 text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-blue-500 disabled:opacity-40 touch-manipulation"><Search size={21}/></button>
              <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto overscroll-x-contain">
                <button type="button" disabled={locked} aria-pressed={productView === "all" && category === "ALL"} onClick={() => { setProductView("all"); setCategory("ALL"); setPage(1); }} className={`min-h-11 shrink-0 rounded-lg px-3 text-xs font-semibold touch-manipulation disabled:opacity-40 ${productView === "all" && category === "ALL" ? "bg-blue-600 text-white" : "bg-neutral-100 dark:bg-white/5"}`}>အားလုံး</button>
                <button type="button" disabled={locked} aria-pressed={productView === "favorites"} onClick={() => { setProductView("favorites"); setPage(1); }} className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold touch-manipulation disabled:opacity-40 ${productView === "favorites" ? "bg-blue-600 text-white" : "bg-neutral-100 dark:bg-white/5"}`}><Star size={16} className={productView === "favorites" ? "fill-current" : "text-amber-500"}/>Favorites</button>
                <button type="button" disabled={locked} aria-pressed={productView === "recent"} onClick={() => { setProductView("recent"); setPage(1); }} className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold touch-manipulation disabled:opacity-40 ${productView === "recent" ? "bg-blue-600 text-white" : "bg-neutral-100 dark:bg-white/5"}`}><History size={16}/>Recent</button>
                {categories.filter(item => item !== "ALL").map(item => <button key={item} type="button" disabled={locked} aria-pressed={productView === "all" && category === item} onClick={() => { setProductView("all"); setCategory(item); setPage(1); }} className={`min-h-11 shrink-0 touch-manipulation rounded-lg px-3 text-xs font-semibold disabled:opacity-50 ${productView === "all" && category === item ? "bg-blue-600 text-white" : "bg-neutral-100 text-neutral-600 hover:bg-blue-100 dark:bg-white/5 dark:text-neutral-300"}`}>{categoryLabels[item] || item}</button>)}
              </div>
              <button type="button" disabled={locked} onClick={() => openToolbar("filters")} aria-label="ကုန်ပစ္စည်း Filter" title="Filter" className={`${toolbarButton} ${stockFilter !== "all" ? "ring-2 ring-blue-500" : ""}`}><SlidersHorizontal size={19}/></button>
            </> : toolbarMode === "filters" ? <>
              <label className="flex min-w-0 flex-1 items-center gap-2 text-xs font-semibold"><SlidersHorizontal className="shrink-0 text-blue-600" size={19}/>
                <select aria-label="Stock filter" value={stockFilter} disabled={locked} onChange={event => { setStockFilter(event.target.value as StockFilter); setPage(1); }} className="h-11 min-w-0 flex-1 rounded-lg border border-neutral-200 bg-white px-2 text-sm dark:border-white/10 dark:bg-neutral-900">
                  <option value="all">လက်ကျန် အားလုံး</option><option value="available">ရောင်းချနိုင်သောပစ္စည်း</option><option value="unavailable">လက်ကျန်မလုံလောက် / မရနိုင်</option>
                </select>
              </label>
              <button type="button" disabled={locked} onClick={closeToolbar} aria-label="Filter ပိတ်ရန်" className={toolbarButton}><X size={20}/></button>
            </> : <>
              <form onSubmit={handleSearch} className="flex min-w-0 flex-1 items-center gap-1.5">
                <div className="relative min-w-0 flex-1">
                  {toolbarMode === "barcode" ? <ScanLine size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-blue-500"/> : <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-blue-500"/>}
                  <input ref={searchRef} value={query} disabled={locked} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-label={toolbarMode === "barcode" ? "Barcode or SKU" : "ပစ္စည်းအမည် သို့မဟုတ် Barcode"} onChange={event => { setQuery(event.target.value); setPage(1); }} placeholder={toolbarMode === "barcode" ? "Barcode / SKU ရိုက်ပါ" : "ပစ္စည်းအမည် / Barcode"} className="h-11 w-full min-w-0 rounded-lg border border-blue-300 bg-white pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 dark:border-blue-500/50 dark:bg-neutral-900"/>
                </div>
                <button type="submit" disabled={locked || !query.trim()} className={toolbarButton} aria-label="Add scanned product" title="Barcode / SKU ဖြင့် ထည့်ရန်"><ScanLine size={20}/></button>
              </form>
              <button type="button" disabled={locked} onClick={closeToolbar} className={toolbarButton} aria-label="Search ပိတ်ရန်"><X size={20}/></button>
            </>}
            <button type="button" disabled={locked} onClick={() => { invalidateRequest(); void refreshProducts(); }} aria-label="Refresh Products" title="Refresh Products" className={toolbarButton}><RefreshCw size={18} className={refreshing ? "animate-spin" : ""}/></button>
          </div>
          <div ref={catalogRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(min(100%,120px),1fr))] min-[1024px]:grid-cols-5 min-[1440px]:grid-cols-7">
              {paginatedProducts.map(product => {
                const inCart = fromQuantityMinor(reservedMinor(cart, product.id));
                const remainingMinor = remainingStockMinor(product, cart);
                const outOfStock = !product.available || stockMinor(product.stock) < minimumMinor(product);
                return <div key={product.id} className="relative min-w-0"><button type="button" disabled={locked || outOfStock || remainingMinor < minimumMinor(product)} title={product.name} aria-label={`${product.name}, ${formatMoney(product.price)} / ${product.unit || "Unit"}`} onClick={() => addProduct(product)} className={`group relative isolate flex min-h-[136px] h-full w-full min-w-0 touch-manipulation flex-col overflow-hidden rounded-xl p-2.5 text-left ring-1 transition-all duration-300 enabled:hover:-translate-y-0.5 enabled:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-blue-500 disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:transition-none ${inCart > 0 ? "bg-blue-50 ring-blue-400/70 shadow-[0_0_26px_rgba(59,130,246,0.35)] dark:bg-blue-950/40 dark:ring-blue-400/70" : "bg-linear-to-b from-white to-blue-50/40 ring-blue-200/70 shadow-[0_0_26px_rgba(59,130,246,0.15)] enabled:hover:ring-blue-400/80 enabled:hover:shadow-[0_0_26px_rgba(59,130,246,0.35)] dark:from-neutral-900 dark:to-blue-950/30 dark:ring-blue-500/40 dark:shadow-[0_0_26px_rgba(59,130,246,0.35)]"}`}>
                  <div aria-hidden="true" className="pointer-events-none absolute -top-10 left-1/2 -z-10 h-28 w-28 -translate-x-1/2 rounded-full bg-blue-400/15 blur-2xl dark:bg-blue-500/25"/>
                  <div className="relative flex h-16 w-full shrink-0 items-center justify-center"><div className="flex size-[52px] items-center justify-center overflow-hidden rounded-lg bg-white/60 dark:bg-white/5">
                    {product.image ? (/* eslint-disable-next-line @next/next/no-img-element */ <img src={product.image} alt="" loading="lazy" draggable={false} className="h-full w-full object-contain drop-shadow-md transition-transform group-enabled:group-hover:scale-[1.08]"/>) : <Package className="size-8 text-blue-500/60"/>}
                  </div>{inCart > 0 && <span className="absolute -left-1 -top-1 max-w-full truncate rounded-md bg-blue-600 px-1.5 py-1 text-[10px] font-semibold text-white">{quantityLabel({ product, qty: inCart })}</span>}</div>
                  <h3 className="mt-1 line-clamp-2 min-h-8 wrap-break-word text-xs font-semibold leading-4">{product.name}</h3>
                  <p className="mt-1 truncate text-sm font-bold tabular-nums text-blue-600 dark:text-blue-400">{formatMoney(product.price)} <span className="text-[10px] font-normal text-neutral-500">/ {product.unit || "Unit"}</span></p>
                  <p className={`mt-auto truncate text-[10px] tabular-nums ${outOfStock || remainingMinor < minimumMinor(product) ? "text-red-500" : "text-neutral-500 dark:text-neutral-400"}`}>{outOfStock ? "Out of Stock" : `Stock: ${formatQuantity(fromQuantityMinor(remainingMinor))} ${product.unit || ""}`}</p>
                </button>
                <button type="button" disabled={locked || preferences.key !== preferenceKey} aria-pressed={favoriteIds.has(product.id)} aria-label={`${favoriteIds.has(product.id) ? "Remove favorite" : "Add favorite"}: ${product.name}`} title={favoriteIds.has(product.id) ? "Remove favorite" : "Add favorite"} onClick={() => toggleFavorite(product.id)} className="absolute right-0 top-0 z-10 grid size-11 place-items-center rounded-xl text-amber-500 hover:bg-amber-500/10 focus-visible:outline-2 focus-visible:outline-blue-500 disabled:opacity-40 touch-manipulation"><Star size={17} fill={favoriteIds.has(product.id) ? "currentColor" : "none"}/></button>
                </div>;
              })}
            </div>
            {!totalProducts && <div className="flex flex-col items-center gap-3 py-12 text-neutral-400"><Package size={32}/><p className="text-sm">{!query && productView === "favorites" ? "နှစ်သက်သောပစ္စည်း မရှိသေးပါ။" : !query && productView === "recent" ? "ရောင်းချခဲ့သောပစ္စည်း မရှိသေးပါ။" : "ကုန်ပစ္စည်း မတွေ့ပါ။"}</p><button type="button" disabled={locked} className={buttonClass} onClick={() => { setQuery(""); setCategory("ALL"); setProductView("all"); setStockFilter("all"); setPage(1); }}>အားလုံးပြရန်</button></div>}
          </div>
          {/* Reserved catalog footer: always visible below the scrollable product grid. */}
          <div className="flex shrink-0 items-center gap-2 border-t border-neutral-200/70 px-1 pt-2 pb-1 dark:border-white/10">
            <nav aria-label="Product pagination" className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <span aria-live="polite" className="text-xs tabular-nums text-neutral-500 dark:text-neutral-400">{totalProducts ? startIndex + 1 : 0}–{endIndex} / {totalProducts}</span>
              <div className="flex items-center gap-1">
                <button type="button" aria-label="Previous product page" disabled={locked || currentPage === 1} onClick={() => setPage(currentPage - 1)} className={toolbarButton}><ChevronLeft size={18}/></button>
                <span className="min-w-14 text-center text-xs font-semibold tabular-nums xl:hidden">{currentPage} / {totalPages}</span>
                <div className="hidden items-center gap-1 xl:flex">{visiblePages.map((value, index) => <span key={value} className="flex items-center gap-1">{index > 0 && value - visiblePages[index - 1] > 1 && <span className="text-xs text-neutral-400">…</span>}<button type="button" aria-current={value === currentPage ? "page" : undefined} disabled={locked} onClick={() => setPage(value)} className={`min-h-11 min-w-11 rounded-lg px-2 text-xs font-semibold tabular-nums disabled:opacity-50 ${value === currentPage ? "bg-blue-600 text-white" : "bg-neutral-100 dark:bg-white/10"}`}>{value}</button></span>)}</div>
                <button type="button" aria-label="Next product page" disabled={locked || currentPage === totalPages} onClick={() => setPage(currentPage + 1)} className={toolbarButton}><ChevronRight size={18}/></button>
              </div>
              <label className="flex items-center gap-1 text-xs text-neutral-500 dark:text-neutral-400"><span className="hidden lg:inline">Per page</span><select aria-label="Products per page" value={pageSize} disabled={locked} onChange={event => { setPageSize(Number(event.target.value)); setPage(1); }} className="h-11 rounded-lg border border-neutral-200 bg-white px-2 dark:border-white/10 dark:bg-neutral-900 dark:text-neutral-100">{PAGE_SIZES.map(size => <option key={size} value={size}>{size}</option>)}</select></label>
            </nav>
            <FloatingScanButton onClick={openCamera} disabled={locked || cameraOpen}/>
          </div>
        </section>
        <aside className={`${panel} flex min-h-[420px] min-w-0 flex-col overflow-hidden md:min-h-0`}>
          <div className="flex shrink-0 items-center justify-between border-b border-neutral-200/70 p-3 dark:border-white/10"><div className="flex items-center gap-2"><ShoppingCart size={21} className="text-blue-600"/><h2 className="font-semibold">Current Sale</h2></div><span className="rounded-lg bg-blue-500/10 px-3 py-1.5 text-xs font-semibold text-blue-600">{cart.length} Items</span></div>
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain p-3">
            {visibleCart.map(item => <div key={item.lineId} className="rounded-xl bg-white p-3 ring-1 ring-black/5 dark:bg-white/5 dark:ring-white/5"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="truncate text-sm font-semibold">{item.product.name}</h3>{hasPriceOverride(item) && <p className="mt-1 text-xs text-neutral-500 line-through">မူလစုစုပေါင်း {formatMoney(getOriginalLineTotal(item))}</p>}<p className={`mt-1 text-xs ${hasPriceOverride(item) ? "font-semibold text-amber-600 dark:text-amber-400" : "text-neutral-500"}`}>{formatMoney(getEffectiveUnitPrice(item))} / {item.product.unit || "Unit"}</p>{hasPriceOverride(item) && <p className="text-xs text-amber-600">စိတ်ကြိုက်ရောင်းဈေး</p>}</div><button type="button" disabled={locked} aria-label={`Remove ${item.product.name}`} onClick={() => removeProduct(item.lineId)} className="grid size-11 shrink-0 place-items-center rounded-lg text-red-500 hover:bg-red-500/10 disabled:opacity-30"><Trash2 size={18}/></button></div><div className="mt-2 flex items-center justify-between gap-2"><button type="button" disabled={locked} onClick={() => editProduct(item)} aria-label={`Edit ${item.product.name}`} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-blue-500/10 px-3 text-sm font-semibold text-blue-600 disabled:opacity-40 dark:text-blue-400"><Pencil size={16}/>{quantityLabel(item)}</button><p className="text-sm font-semibold tabular-nums">{formatMoney(getLineTotal(item))}</p></div></div>)}
            {!cart.length && <div className="flex min-h-32 flex-col items-center justify-center gap-3 text-neutral-400"><ShoppingCart className="size-12 opacity-40"/><p className="text-sm">Cart is empty</p><p className="text-xs">ကုန်ပစ္စည်း ရွေးချယ်ပေးပါ။</p></div>}
          </div>
          <Pagination page={currentCartPage} pages={cartPages} count={cart.length} disabled={locked} onChange={setCartPage} label="Cart pagination"/>
          <div className="shrink-0 space-y-2 border-t border-neutral-200/70 p-3 dark:border-white/10"><div className="flex justify-between text-xs text-neutral-500"><span>Subtotal</span><span className="tabular-nums">{formatMoney(total)}</span></div><div className="flex justify-between text-xs text-neutral-500"><span>Tax</span><span>0</span></div><div className="rounded-xl bg-blue-500/5 p-3 dark:bg-blue-500/10"><p className="text-xs text-neutral-500">စုစုပေါင်းကျသင့်ငွေ</p><p className="mt-1 break-all text-3xl font-bold tracking-tight tabular-nums text-blue-600 dark:text-blue-400">{formatMoney(total)}</p></div><button type="button" disabled={!cart.length || locked} onClick={openPayment} className={`${primaryButton} min-h-14 w-full`}><Wallet size={21}/>ငွေရှင်းမည်</button><button type="button" disabled={!cart.length || locked} onClick={clearCart} className={`${buttonClass} w-full`}><Trash2 size={16}/>Clear Cart</button></div>
        </aside>
      </div>
      {/* Keep dialog state mounted under the guard's inert, invisible wrapper. */}
      {cameraOpen && !locked && <ProductBarcodeScanner onClose={closeCamera} onManual={manualBarcode} onRead={handleCameraBarcode}/>}
      {selectedProduct && <ProductSaleDialog key={`${selectedProduct.id}-${editingProduct ?? "new"}`} product={selectedProduct} availableStock={fromQuantityMinor(remainingStockMinor(selectedProduct, cart, editingProduct))} initialQuantity={editingLine?.qty} initialSaleUnit={editingLine?.saleUnit} initialCustomLineTotal={editingLine?.customLineTotal} onClose={closeProductDialog} onConfirm={confirmProduct}/>}
      {paymentOpen && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-black/60 p-2 backdrop-blur-sm sm:p-4 print:hidden"><section role="dialog" aria-modal={!staffLocked} aria-labelledby="payment-title" className="flex max-h-[calc(100dvh-1rem)] w-full max-w-[960px] min-w-0 flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-blue-500/20 dark:bg-neutral-950 sm:max-h-[calc(100dvh-2rem)]" onKeyDown={event => { if (event.key === "Escape") closePayment(); }}>
        <header className="flex shrink-0 items-center justify-between border-b border-neutral-200/70 px-4 py-3 dark:border-white/10"><div className="flex min-w-0 items-center gap-3"><Image src={BRAND_LOGO} alt="Binhlaig" width={44} height={44} className="size-11 shrink-0 rounded-xl object-contain"/><div className="min-w-0"><h2 id="payment-title" className="text-xl font-semibold">Payment</h2><p className="text-xs text-neutral-500">ငွေပေးချေမှု</p></div></div><div className="flex gap-2"><button type="button" onClick={onLock} aria-label="Lock POS" className={buttonClass}><LockKeyhole size={20}/></button><button type="button" disabled={staffLocked || busy || uncertain} onClick={closePayment} aria-label="Close payment" className={buttonClass}><X size={20}/></button></div></header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-5"><div className="grid min-w-0 items-start gap-3 md:grid-cols-2">
          <div className="min-w-0 space-y-3"><div className="rounded-xl bg-blue-500/10 p-4 text-center"><p className="text-sm text-neutral-500">Amount Due</p><p className="mt-1 break-all text-4xl font-bold tabular-nums text-blue-600 dark:text-blue-400">{formatMoney(total)}</p></div><div className="grid grid-cols-2 gap-2">{([ ["CASH","Cash",Banknote], ["MOBILE_PAY","Mobile Pay",Smartphone] ] as const).map(([value,label,Icon]) => <button key={value} type="button" disabled={staffLocked || busy || uncertain} onClick={() => { setPaymentMethod(value); setPaymentVerified(false); invalidateRequest(); }} aria-pressed={paymentMethod === value} className={`flex min-h-16 items-center justify-center gap-2 rounded-xl touch-manipulation ring-1 disabled:opacity-50 ${paymentMethod === value ? "bg-blue-500/10 text-blue-600 ring-blue-500" : "bg-neutral-100 ring-transparent dark:bg-white/5"}`}><Icon size={24}/><span className="text-sm font-semibold">{label}</span></button>)}</div><div className="rounded-xl bg-neutral-100 p-3 dark:bg-white/5"><p className="mb-2 text-xs font-semibold text-neutral-500">Current Sale · {cart.length} Items</p><div className="max-h-[220px] space-y-2 overflow-y-auto">{visiblePaymentCart.map(item => <div key={item.lineId} className="flex items-start justify-between gap-2 text-sm"><div className="min-w-0"><p className="break-words font-medium">{item.product.name}</p><p className="text-xs text-neutral-500">{quantityLabel(item)}</p></div><span className="shrink-0 tabular-nums">{formatMoney(getLineTotal(item))}</span></div>)}</div><Pagination page={currentPaymentPage} pages={cartPages} count={cart.length} disabled={staffLocked || busy} onChange={setPaymentPage} label="Payment items"/></div></div>
          <div className="min-w-0 rounded-xl bg-neutral-50 p-3 ring-1 ring-neutral-200/70 dark:bg-white/5 dark:ring-white/10">{paymentMethod === "CASH" ? <div className="space-y-3"><label htmlFor="cash-received" className="text-sm font-medium">လက်ခံရရှိငွေ ({currency.currencySymbol})</label><div className="relative"><input id="cash-received" type="text" inputMode={currency.currencyDecimalDigits ? "decimal" : "numeric"} disabled={staffLocked || busy || uncertain} value={cashGiven} onChange={event => updateCash(event.target.value)} className={`${inputClass} h-14 pr-16 text-right text-2xl font-semibold tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}/><span aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-neutral-500">{currency.currencySymbol}</span></div><div className="grid grid-cols-3 gap-2">{currency.quickCashAmounts.map(amount => <button key={amount} type="button" disabled={staffLocked || busy || uncertain} onClick={() => updateCash(String(amount))} className={`${buttonClass} tabular-nums`}>{formatMoney(amount)}</button>)}<button type="button" disabled={staffLocked || busy || uncertain} onClick={() => { setCashGiven(String(total)); invalidateRequest(); }} className={`${buttonClass} text-blue-600`}>Exact</button></div><div className="flex items-center justify-between rounded-xl bg-emerald-500/10 p-4"><span className="text-sm font-medium text-emerald-700 dark:text-emerald-300">ပြန်အမ်းငွေ</span><span className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{formatMoney(change)}</span></div></div> : <label className="flex items-start gap-3 rounded-xl bg-neutral-100 p-4 text-sm dark:bg-white/5"><input type="checkbox" disabled={staffLocked || busy || uncertain} checked={paymentVerified} onChange={event => setPaymentVerified(event.target.checked)} className="mt-1 size-6 shrink-0"/>Mobile Banking မှ ငွေလွှဲရရှိပြီးကြောင်း အတည်ပြုပါသည်။</label>}</div>
        </div><div className="mt-3 space-y-2">{error && <p role="alert" className="whitespace-pre-line break-words rounded-xl bg-red-500/10 p-3 text-sm text-red-500">{error}</p>}{uncertain && <p className="text-xs leading-relaxed text-amber-600">Receipt သိမ်းဆည်းမှုကို အတည်မပြုနိုင်သေးပါ။ Receipt စာရင်းကို စစ်ဆေးပါ။ ပြန်စမ်းပါက မူလ Request ID ကိုသာ အသုံးပြုပါမည်။ Page ကို မပိတ်ပါနှင့်။</p>}</div></div>
        <footer className="grid shrink-0 grid-cols-[1fr_2fr] gap-2 border-t border-neutral-200/70 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-white/10 dark:bg-neutral-950"><button type="button" disabled={staffLocked || busy || uncertain} onClick={closePayment} className={`${buttonClass} min-h-14`}>ပယ်ဖျက်မည်</button><button type="button" disabled={staffLocked || busy || (paymentMethod === "CASH" && !cashValid) || (paymentMethod === "MOBILE_PAY" && !paymentVerified)} onClick={() => void checkout()} className={`${primaryButton} min-h-14 w-full`}>{busy ? <Loader2 className="size-5 animate-spin"/> : <CheckCircle2 size={21}/>} {busy ? "Processing..." : uncertain ? "Retry Same Payment" : "ငွေရှင်းမှု အတည်ပြုမည်"}</button></footer>
      </section></div>}
      {completed && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-3 backdrop-blur-sm print:static print:bg-transparent print:p-0"><section role="dialog" aria-modal={!staffLocked} aria-label="Payment successful" className="max-h-[92dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl bg-white p-5 text-neutral-950 shadow-xl print:max-h-none print:max-w-none print:overflow-visible print:p-0 print:shadow-none"><div className="space-y-3 text-center print:hidden"><Image src={BRAND_LOGO} alt="Binhlaig" width={48} height={48} className="mx-auto size-12 rounded-xl object-contain"/><CheckCircle2 className="mx-auto size-14 text-emerald-500"/><h2 className="text-xl font-semibold">Payment Successful</h2><p className="text-sm text-neutral-500">ငွေရှင်းပြီးပါပြီ။</p></div>
        {activeReceiptConfig ? <POSReceipt settings={activeReceiptConfig.settings} options={activeReceiptConfig.options} receipt={completed.receipt} cashierName={completed.cashierName} paymentMethod={completed.paymentMethod} cashGiven={completed.cashGiven} changeAmount={completed.changeAmount} items={completed.items.map(item => ({ id: item.lineId, name: item.product.name, quantity: quantityLabel(item), unitPrice: `${formatMoney(getEffectiveUnitPrice(item))} / ${item.product.unit || "Unit"}`, total: getLineTotal(item) }))}/> : <div className="space-y-3 rounded-xl bg-neutral-100 p-4 text-sm" role="status"><p>Receipt: {completed.receipt.receiptNo}</p><p>Total: {formatMoney(completed.receipt.grandTotal)}</p>{receiptConfigError ? <><p className="text-red-600">{receiptConfigError}</p><button type="button" disabled={staffLocked} className="rounded-lg bg-neutral-200 p-3 text-sm" onClick={() => { setReceiptConfigError(""); setReceiptConfigRetry(value => value + 1); }}>Retry Receipt Settings</button></> : <p>Receipt Settings loading...</p>}</div>}
        {printError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{printError}</p>}
        <div className="grid grid-cols-2 gap-3 print:hidden"><button type="button" disabled={staffLocked || !activeReceiptConfig} onClick={() => void printReceipt()} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-neutral-100 px-3 text-sm font-medium disabled:opacity-40"><Printer size={18}/>Print Receipt</button><button type="button" disabled={staffLocked || busy || refreshing} onClick={() => { setPrintError(""); setReceiptConfig(null); setReceiptConfigError(""); setCompleted(null); window.setTimeout(() => searchRef.current?.focus(), 0); }} className={primaryButton}>New Sale</button></div>
      </section></div>}
    </main>
  );
}

