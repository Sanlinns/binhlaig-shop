import type {
  SalesReceipt,
  SalesFilter,
  SalesSummary,
} from "./types";

export const SHOP_TIMEZONE = "Asia/Yangon";

export function formatMoney(value: number) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

export function formatQuantity(value: number) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 3,
  }).format(Number(value) || 0);
}

export function dateKey(value: string | Date) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: SHOP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value || "—";
  }

  return new Intl.DateTimeFormat("en-GB", {
    timeZone: SHOP_TIMEZONE,
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function getCashier(receipt: SalesReceipt) {
  return (
    receipt.createdByName ||
    receipt.staffName ||
    receipt.createdByUsername ||
    "—"
  );
}

export function getPaymentLabel(method: string) {
  switch (method) {
    case "CASH":
      return "ငွေသား";
    case "MOBILE_PAY":
      return "Mobile Pay";
    default:
      return method || "—";
  }
}

export function filterSales(
  receipts: SalesReceipt[],
  filter: SalesFilter
) {
  const now = new Date();
  const today = dateKey(now);

  const sevenDaysAgo = dateKey(
    new Date(now.getTime() - 6 * 86400000)
  );

  const monthStart = `${today.slice(0, 7)}-01`;

  const query = filter.query.trim().toLowerCase();

  return receipts.filter((receipt) => {
    const day = dateKey(receipt.createdAt);

    if (
      filter.period !== "ALL" &&
      !day
    ) {
      return false;
    }

    if (
      filter.period === "TODAY" &&
      day !== today
    ) {
      return false;
    }

    if (
      filter.period === "WEEK" &&
      (day < sevenDaysAgo || day > today)
    ) {
      return false;
    }

    if (
      filter.period === "MONTH" &&
      (day < monthStart || day > today)
    ) {
      return false;
    }

    if (filter.period === "CUSTOM") {
      if (filter.from && day < filter.from) {
        return false;
      }

      if (filter.to && day > filter.to) {
        return false;
      }
    }

    if (
      filter.payment !== "ALL" &&
      receipt.paymentMethod !== filter.payment
    ) {
      return false;
    }

    if (query) {
      const searchable = [
        receipt.receiptNo,
        getCashier(receipt),
        receipt.paymentMethod,
        ...(receipt.items ?? []).flatMap((item) => [
          item.productName,
          item.barcode,
          item.sku,
        ]),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      if (!searchable.includes(query)) {
        return false;
      }
    }

    return true;
  });
}

export function calculateSalesSummary(
  receipts: SalesReceipt[]
): SalesSummary {
  const summary: SalesSummary = {
    revenue: 0,
    transactions: 0,
    cashRevenue: 0,
    mobileRevenue: 0,
    otherRevenue: 0,
  };

  for (const receipt of receipts) {
    if (receipt.status !== "COMPLETED") {
      continue;
    }

    const amount = Number(receipt.grandTotal);

    if (!Number.isFinite(amount)) {
      continue;
    }

    summary.transactions += 1;
    summary.revenue += amount;

    if (receipt.paymentMethod === "CASH") {
      summary.cashRevenue += amount;
    } else if (
      receipt.paymentMethod === "MOBILE_PAY"
    ) {
      summary.mobileRevenue += amount;
    } else {
      summary.otherRevenue += amount;
    }
  }

  return summary;
}

function escapeCSV(value: unknown) {
  let text = String(value ?? "");

  // Prevent spreadsheet formula injection.
  if (/^[\s]*[=+\-@]/.test(text)) {
    text = `'${text}`;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

export function exportSalesCSV(
  receipts: SalesReceipt[]
) {
  const columns = [
    "Receipt No",
    "Date",
    "Cashier",
    "Payment",
    "Subtotal",
    "Tax",
    "Grand Total",
    "Status",
  ];

  const rows = receipts.map((receipt) => [
    receipt.receiptNo,
    formatDate(receipt.createdAt),
    getCashier(receipt),
    receipt.paymentMethod,
    receipt.subtotal,
    receipt.taxAmount,
    receipt.grandTotal,
    receipt.status,
  ]);

  const csv = [columns, ...rows]
    .map((row) => row.map(escapeCSV).join(","))
    .join("\r\n");

  const blob = new Blob(
    ["\uFEFF", csv],
    { type: "text/csv;charset=utf-8;" }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;
  link.download = `binhlaig-sales-${dateKey(new Date())}.csv`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}