"use client";

import {
  Search,
  RefreshCw,
  Download,
  X,
} from "lucide-react";

import type {
  SalesFilter,
  SalesPeriod,
  PaymentFilter,
} from "@/lib/sales/types";

interface Props {
  filter: SalesFilter;
  onChange: (filter: SalesFilter) => void;
  onRefresh: () => void;
  onExport: () => void;
  refreshing: boolean;
  exportDisabled: boolean;
}

const control = `
  h-8 rounded-lg
  bg-neutral-100/80
  px-2.5 text-xs
  outline-none
  transition-colors
  focus:ring-1 focus:ring-blue-500/50
  dark:bg-neutral-800/70
  dark:text-neutral-200
`;

const iconButton = `
  flex size-8 shrink-0
  items-center justify-center
  rounded-lg
  transition-colors
  disabled:cursor-not-allowed
  disabled:opacity-40
`;

export default function SalesFilters({
  filter,
  onChange,
  onRefresh,
  onExport,
  refreshing,
  exportDisabled,
}: Props) {
  function update(patch: Partial<SalesFilter>) {
    onChange({
      ...filter,
      ...patch,
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {/* Search */}

        <div className="relative min-w-[150px] flex-1 sm:max-w-[280px]">
          <Search
            size={13}
            className="
              pointer-events-none absolute left-2.5
              top-1/2 -translate-y-1/2
              text-neutral-400
            "
          />

          <input
            aria-label="Search sales"
            value={filter.query}
            onChange={(event) =>
              update({
                query: event.target.value,
              })
            }
            placeholder="ဘောင်ချာ၊ ပစ္စည်း ရှာရန်"
            className={`${control} w-full pl-8 pr-7`}
          />

          {filter.query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => update({ query: "" })}
              className="
                absolute right-2 top-1/2
                -translate-y-1/2 text-neutral-400
              "
            >
              <X size={13} />
            </button>
          )}
        </div>

        {/* Period */}

        <select
          aria-label="Sales period"
          value={filter.period}
          onChange={(event) =>
            update({
              period: event.target.value as SalesPeriod,
            })
          }
          className={control}
        >
          <option value="TODAY">ယနေ့</option>
          <option value="WEEK">၇ ရက်</option>
          <option value="MONTH">ယခုလ</option>
          <option value="ALL">အားလုံး</option>
          <option value="CUSTOM">ရက်စွဲရွေးရန်</option>
        </select>

        {/* Payment */}

        <select
          aria-label="Payment method"
          value={filter.payment}
          onChange={(event) =>
            update({
              payment: event.target.value as PaymentFilter,
            })
          }
          className={control}
        >
          <option value="ALL">All Payments</option>
          <option value="CASH">Cash</option>
          <option value="MOBILE_PAY">Mobile</option>
        </select>

        {/* Refresh */}

        <button
          type="button"
          title="Refresh sales"
          aria-label="Refresh sales"
          onClick={onRefresh}
          disabled={refreshing}
          className={`
            ${iconButton}
            bg-blue-500/10 text-blue-600
            hover:bg-blue-500/20
            dark:text-blue-400
          `}
        >
          <RefreshCw
            size={14}
            className={refreshing ? "animate-spin" : ""}
          />
        </button>

        {/* CSV Export */}

        <button
          type="button"
          title="Export CSV"
          aria-label="Export CSV"
          onClick={onExport}
          disabled={exportDisabled}
          className={`
            ${iconButton}
            bg-emerald-500/10 text-emerald-600
            hover:bg-emerald-500/20
            dark:text-emerald-400
          `}
        >
          <Download size={14} />
        </button>

        {/* Custom Dates */}

        {filter.period === "CUSTOM" && (
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="date"
              aria-label="Start date"
              value={filter.from}
              max={filter.to || undefined}
              onChange={(event) =>
                update({
                  from: event.target.value,
                })
              }
              className={control}
            />

            <span className="text-xs text-neutral-400">
              —
            </span>

            <input
              type="date"
              aria-label="End date"
              value={filter.to}
              min={filter.from || undefined}
              onChange={(event) =>
                update({
                  to: event.target.value,
                })
              }
              className={control}
            />
          </div>
        )}
      </div>
    </div>
  );
}