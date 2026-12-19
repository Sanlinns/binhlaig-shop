"use client";
import { useShopCurrency } from "@/components/currency/CurrencyProvider";
import { getShopDateKey } from "@/lib/currency/timezone";

import {
  useState,
  useMemo,
  useRef,
} from "react";

import Link from "next/link";

import {
  ChartNoAxesCombined,
  ShoppingCart,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  ReceiptText,
  X,
} from "lucide-react";

import SalesSummaryCards from "./SalesSummaryCards";
import SalesFilters from "./SalesFilters";
import SalesTable from "./SalesTable";
import ReceiptDetails from "./ReceiptDetails";
import DeleteReceiptDialog from "./DeleteReceiptDialog";

import type {
  SalesReceipt,
  SalesResponse,
  SalesFilter,
} from "@/lib/sales/types";

import {
  calculateSalesSummary,
  filterSales,
  exportSalesCSV,
} from "@/lib/sales/utils";

interface Props {
  initialData: SalesResponse;
}

const paginationButton = `
  flex size-7 items-center
  justify-center rounded-md
  bg-neutral-500/10
  transition-colors
  hover:bg-neutral-500/20
  disabled:cursor-not-allowed
  disabled:opacity-30
`;

export default function SalesDashboard({
  initialData,
}: Props) {
  const currency = useShopCurrency();
  const dateKey = (value: string | Date) => getShopDateKey(value, currency);
  const [receipts, setReceipts] = useState(
    initialData.receipts
  );

  const [scope, setScope] = useState(
    initialData.scope
  );

  const [filter, setFilter] = useState<SalesFilter>(
    () => ({
      query: "",
      period: "TODAY",
      payment: "ALL",
      from: dateKey(new Date()),
      to: dateKey(new Date()),
    })
  );

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [selectedReceipt, setSelectedReceipt] =
    useState<SalesReceipt | null>(null);

  const [printMode, setPrintMode] = useState(false);

  const refreshingRef = useRef(false);

  const [deleteReceipt, setDeleteReceipt] =
    useState<SalesReceipt | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const deletingRef = useRef(false);

  /* ===================================
     FILTERED RECEIPTS
  =================================== */

  const filteredReceipts = useMemo(() => {
    return filterSales(receipts, filter, currency.timezone)
      .filter((receipt) => receipt.status !== "VOIDED")
      .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime()
    );
  }, [receipts, filter, currency.timezone]);

  /* ===================================
     SUMMARY
  =================================== */

  const summary = useMemo(() => {
    return calculateSalesSummary(filteredReceipts);
  }, [filteredReceipts]);

  /* ===================================
     PAGINATION
  =================================== */

  const totalPages = Math.max(
    1,
    Math.ceil(filteredReceipts.length / pageSize)
  );

  const currentPage = Math.min(page, totalPages);

  const start = (currentPage - 1) * pageSize;

  const visibleReceipts = filteredReceipts.slice(
    start,
    start + pageSize
  );

  function handleFilterChange(next: SalesFilter) {
    setFilter(next);
    setPage(1);
  }

  /* ===================================
     REFRESH SALES
  =================================== */

  async function refreshSales() {
    if (refreshingRef.current || deletingRef.current) return;

    refreshingRef.current = true;

    setRefreshing(true);
    setError("");

    try {
      const response = await fetch("/api/sales", {
        method: "GET",
        cache: "no-store",
        credentials: "same-origin",
      });

      const data = await response.json();

      if (response.status === 401) {
        window.location.assign("/sign-in");
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.message || "အရောင်းစာရင်း ရယူ၍ မရပါ။"
        );
      }

      if (
        !Array.isArray(data.receipts) ||
        !["SHOP", "MY"].includes(data.scope)
      ) {
        throw new Error(
          "Sales response format မှားနေပါသည်။"
        );
      }

      setReceipts(data.receipts);
      setScope(data.scope);
      setPage(1);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Refresh လုပ်၍ မရပါ။"
      );
    } finally {
      refreshingRef.current = false;
      setRefreshing(false);
    }
  }

  /* ===================================
     RECEIPT ACTIONS
  =================================== */

  function handleView(receipt: SalesReceipt) {
    setPrintMode(false);
    setSelectedReceipt(receipt);
  }

  function handlePrint(receipt: SalesReceipt) {
    setPrintMode(true);
    setSelectedReceipt(receipt);
  }

  function closeReceipt() {
    setSelectedReceipt(null);
    setPrintMode(false);
  }

  /* ===================================
     DELETE RECEIPT
  =================================== */

  function handleDelete(receipt: SalesReceipt) {
    if (
      scope !== "SHOP" ||
      receipt.status !== "COMPLETED" ||
      refreshingRef.current ||
      deletingRef.current
    ) return;

    setDeleteError("");
    setDeleteReceipt(receipt);
  }

  function closeDeleteDialog() {
    if (deletingRef.current) return;
    setDeleteReceipt(null);
    setDeleteError("");
  }

  async function confirmDelete() {
    if (
      !deleteReceipt ||
      scope !== "SHOP" ||
      deleteReceipt.status !== "COMPLETED" ||
      deletingRef.current ||
      refreshingRef.current
    ) return;

    const receiptNo = deleteReceipt.receiptNo;
    deletingRef.current = true;
    setDeleting(true);
    setDeleteError("");

    try {
      const response = await fetch(
        `/api/sales/${encodeURIComponent(receiptNo)}`,
        {
          method: "DELETE",
          credentials: "same-origin",
          cache: "no-store",
        }
      );

      if (response.status === 401) {
        window.location.assign("/sign-in");
        return;
      }

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        const message = data?.message ||
          "အရောင်းစာရင်း ဖျက်၍ မရပါ။";
        throw new Error(
          `${message} (HTTP ${response.status}${data?.code ? ` | ${data.code}` : ""})`
        );
      }

      if (data?.receiptNo !== receiptNo || data?.status !== "VOIDED") {
        throw new Error(
          "Receipt အခြေအနေကို အတည်ပြု၍ မရပါ။ Dialog ပိတ်ပြီး Refresh လုပ်ပေးပါ။"
        );
      }

      // Update only after the backend confirms the void.
      setReceipts((previous) =>
        previous.map((receipt) =>
          receipt.receiptNo === receiptNo
            ? { ...receipt, status: "VOIDED" }
            : receipt
        )
      );
      setDeleteReceipt(null);
      setDeleteError("");
    } catch (error) {
      setDeleteError(
        error instanceof Error
          ? error.message
          : "Delete အခြေအနေကို အတည်ပြု၍ မရပါ။ Refresh ပြန်လုပ်ပေးပါ။"
      );
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  }

  return (
    <main
      className="
        flex min-w-0 w-full flex-col
        gap-2.5 p-2 pb-24
        sm:px-3 sm:pt-2
        lg:px-4
      "
    >
      {/* =================================
          COMPACT HEADER
      ================================= */}

      <header className="flex min-h-9 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <div
            className="
              flex size-7 shrink-0
              items-center justify-center
              rounded-lg bg-blue-500/10
              text-blue-600 dark:text-blue-400
            "
          >
            <ChartNoAxesCombined
              size={16}
              strokeWidth={1.8}
            />
          </div>

          <h1 className="truncate text-sm font-semibold tracking-tight">
            Sales Management
          </h1>

          <span
            className="
              hidden rounded-md
              bg-neutral-500/10 px-1.5 py-0.5
              text-[9px] text-neutral-500
              sm:inline-flex
            "
          >
            {scope === "SHOP"
              ? "Shop Sales"
              : "My Sales"}
          </span>
        </div>

        <Link
          href="/dashboard/pos"
          className="
            inline-flex h-8 shrink-0
            items-center justify-center
            gap-1.5 rounded-lg
            bg-blue-600 px-3
            text-[11px] font-medium
            text-white transition-colors
            hover:bg-blue-700
          "
        >
          <ShoppingCart size={14} />
          POS
        </Link>
      </header>

      {/* =================================
          ERROR MESSAGE
      ================================= */}

      {error && (
        <div
          role="alert"
          className="
            flex items-center gap-2
            rounded-lg bg-red-500/10
            px-3 py-2 text-xs
            text-red-600 dark:text-red-400
          "
        >
          <AlertCircle size={15} />

          <span className="flex-1">
            {error}
          </span>

          <button
            type="button"
            aria-label="Close error"
            onClick={() => setError("")}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* =================================
          MINI SUMMARY CARDS
      ================================= */}

      <SalesSummaryCards summary={summary} />

      {/* =================================
          MAIN TABLE AREA
      ================================= */}

      <section
        className="
          flex min-w-0 flex-col
          overflow-hidden rounded-xl
          bg-white/70 backdrop-blur-xl
          dark:bg-neutral-900/60
        "
      >
        {/* Compact Toolbar */}

        <div className="px-2.5 py-2">
          <SalesFilters
            filter={filter}
            onChange={handleFilterChange}
            onRefresh={refreshSales}
            onExport={() =>
              exportSalesCSV(filteredReceipts, currency.timezone)
            }
            refreshing={refreshing || deleting}
            exportDisabled={
              filteredReceipts.length === 0
            }
          />
        </div>

        {/* Table Header */}

        <div
          className="
            flex min-h-9 flex-wrap
            items-center justify-between
            gap-2 px-3 py-1.5
          "
        >
          <div className="flex items-center gap-2">
            <ReceiptText
              size={14}
              className="text-blue-500"
            />

            <h2 className="text-xs font-semibold">
              အရောင်းစာရင်း
            </h2>

            <span
              className="
                rounded-md bg-blue-500/10
                px-1.5 py-0.5 text-[10px]
                font-medium text-blue-600
                dark:text-blue-400
              "
            >
              {filteredReceipts.length}
            </span>
          </div>

          <select
            aria-label="Receipts per page"
            value={pageSize}
            onChange={(event) => {
              setPageSize(Number(event.target.value));
              setPage(1);
            }}
            className="
              h-7 rounded-md
              bg-neutral-100 px-2
              text-[11px] outline-none
              dark:bg-neutral-800
            "
          >
            <option value={10}>10 / page</option>
            <option value={25}>25 / page</option>
            <option value={50}>50 / page</option>
            <option value={100}>100 / page</option>
          </select>
        </div>

        {/* Sales Table */}

        <SalesTable
          receipts={visibleReceipts}
          onView={handleView}
          onPrint={handlePrint}
          onDelete={handleDelete}
          canDelete={scope === "SHOP" && !refreshing && !deleting}
        />

        {/* Compact Pagination */}

        <footer
          className="
            flex min-h-10 flex-wrap
            items-center justify-between
            gap-2 px-3 py-1.5
          "
        >
          <p className="text-[11px] text-neutral-500">
            Showing{" "}
            {filteredReceipts.length === 0
              ? 0
              : start + 1}

            {" – "}

            {Math.min(
              start + pageSize,
              filteredReceipts.length
            )}

            {" of "}

            {filteredReceipts.length}
          </p>

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Previous page"
              disabled={currentPage <= 1}
              onClick={() =>
                setPage(Math.max(1, currentPage - 1))
              }
              className={paginationButton}
            >
              <ChevronLeft size={15} />
            </button>

            <span
              className="
                min-w-12 text-center
                text-[11px] tabular-nums
              "
            >
              {currentPage} / {totalPages}
            </span>

            <button
              type="button"
              aria-label="Next page"
              disabled={currentPage >= totalPages}
              onClick={() =>
                setPage(
                  Math.min(totalPages, currentPage + 1)
                )
              }
              className={paginationButton}
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </footer>
      </section>

      {/* =================================
          RECEIPT DETAILS
      ================================= */}

      <ReceiptDetails
        receipt={selectedReceipt}
        onClose={closeReceipt}
        printMode={printMode}
      />

      <DeleteReceiptDialog
        receipt={deleteReceipt}
        deleting={deleting}
        error={deleteError}
        onClose={closeDeleteDialog}
        onConfirm={confirmDelete}
      />
    </main>
  );
}