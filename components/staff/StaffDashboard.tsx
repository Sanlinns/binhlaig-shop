"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";

import {
  Users,
  UserPlus,
  UserCheck,
  UserX,
  Search,
  RefreshCw,
  Pencil,
  Eye,
  ContactRound,
  ScanFace,
  Trash2,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";

import type {
  Staff,
  StaffInput,
} from "@/lib/staff/types";

import StaffForm from "./StaffForm";
import StaffAvatar from "./StaffAvatar";
import DeleteStaffDialog from "./DeleteStaffDialog";

const FaceRegisterDialog = dynamic(() => import("@/components/face/FaceRegisterDialog"), { ssr: false });

/* ========================================
   COMMON STYLES
======================================== */

const panel = `
  min-w-0 rounded-xl
  bg-white/75 p-3 shadow-sm
  backdrop-blur-xl
  dark:bg-neutral-900/70
`;

const control = `
  h-9 rounded-lg
  bg-neutral-500/5
  px-3 text-xs outline-none
  ring-1 ring-neutral-500/10
  focus:ring-blue-500
`;

const action = `
  inline-flex size-10
  items-center justify-center
  rounded-lg transition-colors
  hover:bg-neutral-500/10
  disabled:opacity-40
`;

/* ========================================
   HELPERS
======================================== */

const statusOf = (staff: Staff) =>
  staff.status?.trim().toUpperCase() ||
  "UNKNOWN";

function canPrintCard(staff: Staff) {
  return statusOf(staff) === "ACTIVE" &&
    typeof staff.staffId === "number" &&
    Number.isSafeInteger(staff.staffId) && staff.staffId > 0;
}

function cardHref(staff: Staff) {
  return `/dashboard/staff/cards?staffId=${encodeURIComponent(String(staff.staffId))}`;
}

const roleOf = (staff: Staff) =>
  staff.role?.trim().toUpperCase() ||
  "UNKNOWN";

const money = (value: number) =>
  new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
  }).format(value);

function getRoleColor(role: string) {
  switch (role.toUpperCase()) {
    case "ADMIN":
    case "OWNER":
      return "bg-amber-500/10 text-amber-600 dark:text-amber-400";

    case "MANAGER":
      return "bg-violet-500/10 text-violet-600 dark:text-violet-400";

    case "CASHIER":
      return "bg-blue-500/10 text-blue-600 dark:text-blue-400";

    case "KITCHEN":
      return "bg-orange-500/10 text-orange-600 dark:text-orange-400";

    default:
      return "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400";
  }
}

/* ========================================
   STAFF DASHBOARD
======================================== */

export default function StaffDashboard({
  initialStaff,
}: {
  initialStaff: Staff[];
}) {
  const [staff, setStaff] =
    useState(initialStaff);

  const [query, setQuery] =
    useState("");

  const [role, setRole] =
    useState("ALL");

  const [status, setStatus] =
    useState("ALL");

  const [page, setPage] =
    useState(1);

  const [pageSize, setPageSize] =
    useState(15);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [blocked, setBlocked] =
    useState(false);

  const [editing, setEditing] =
    useState<Staff | null>(null);

  const [viewing, setViewing] =
    useState<Staff | null>(null);

  const [faceStaff, setFaceStaff] = useState<Staff | null>(null);
  const [deleting, setDeleting] = useState<Staff | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deleteUncertain, setDeleteUncertain] = useState(false);

  const pendingRef = useRef(false);

  const detailRef =
    useRef<HTMLDialogElement>(null);

  /* ========================================
     STAFF SUMMARY
  ======================================== */

  const activeCount = staff.filter(
    (item) => statusOf(item) === "ACTIVE"
  ).length;

  const inactiveCount = staff.filter(
    (item) => statusOf(item) === "INACTIVE"
  ).length;

  const summaries = [
    {
      label: "စုစုပေါင်းဝန်ထမ်း",
      value: staff.length,
      icon: Users,
      color:
        "text-blue-600 dark:text-blue-400",
      background: "bg-blue-500/10",
    },
    {
      label: "Active Staff",
      value: activeCount,
      icon: UserCheck,
      color:
        "text-emerald-600 dark:text-emerald-400",
      background: "bg-emerald-500/10",
    },
    {
      label: "Inactive Staff",
      value: inactiveCount,
      icon: UserX,
      color:
        "text-red-600 dark:text-red-400",
      background: "bg-red-500/10",
    },
  ];

  /* ========================================
     ROLE OPTIONS
  ======================================== */

  const roles = Array.from(
    new Set(
      staff
        .map(roleOf)
        .filter((item) => item !== "UNKNOWN")
    )
  ).sort();

  /* ========================================
     SEARCH & FILTER
  ======================================== */

  const search = query.trim().toLowerCase();

  const filtered = staff.filter((item) => {
    const searchable = [
      item.fullName,
      item.staffId,
      item.phone,
      item.email,
      item.branch,
      item.role,
    ]
      .join(" ")
      .toLowerCase();

    const matchesSearch =
      !search ||
      searchable.includes(search);

    const matchesRole =
      role === "ALL" ||
      roleOf(item) === role;

    const matchesStatus =
      status === "ALL" ||
      statusOf(item) === status;

    return (
      matchesSearch &&
      matchesRole &&
      matchesStatus
    );
  });

  /* ========================================
     PAGINATION
  ======================================== */

  const totalPages = Math.max(
    1,
    Math.ceil(filtered.length / pageSize)
  );

  const currentPage = Math.min(
    page,
    totalPages
  );

  const start =
    (currentPage - 1) * pageSize;

  const visibleStaff = filtered.slice(
    start,
    start + pageSize
  );

  /* ========================================
     AUTHORIZATION
  ======================================== */

  function handleDenied(code: number) {
    if (code !== 401 && code !== 403) {
      return;
    }

    setBlocked(true);

    setStaff([]);
    setViewing(null);
    setEditing(null);
    setDeleting(null);
    setDeleteError("");

    detailRef.current?.close();

    if (code === 401) {
      window.location.assign("/sign-in");
    }
  }

  /* ========================================
     REFRESH STAFF
  ======================================== */

  async function refresh() {
    if (pendingRef.current) return;

    pendingRef.current = true;

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        "/api/staff",
        {
          method: "GET",
          cache: "no-store",
          credentials: "same-origin",
        }
      );

      const result = await response
        .json()
        .catch(() => null);

      handleDenied(response.status);

      if (
        !response.ok ||
        !Array.isArray(result?.staff)
      ) {
        throw new Error(
          result?.message ||
            `Staff API Error (${response.status})`
        );
      }

      setStaff(result.staff);
      setDeleteUncertain(false);
      setDeleteError("");
      setDeleting(null);

      setSuccess(
        "ဝန်ထမ်းစာရင်း Update လုပ်ပြီးပါပြီ။"
      );
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "ဝန်ထမ်းစာရင်း ရယူ၍ မရပါ။"
      );
    } finally {
      pendingRef.current = false;
      setBusy(false);
    }
  }

  /* ========================================
     UPDATE STAFF
  ======================================== */

  async function saveStaff(
    input: StaffInput
  ) {
    if (!editing) {
      throw new Error(
        "ပြင်ဆင်မည့် Staff မတွေ့ပါ။"
      );
    }

    if (pendingRef.current) {
      throw new Error(
        "အခြား Request လုပ်ဆောင်နေပါသည်။"
      );
    }

    pendingRef.current = true;

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/staff/${editing.id}`,
        {
          method: "PUT",

          credentials: "same-origin",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify(input),
        }
      );

      const result = await response
        .json()
        .catch(() => null);

      handleDenied(response.status);

      if (
        !response.ok ||
        !result?.staff ||
        !Number.isSafeInteger(result.staff.id)
      ) {
        throw new Error(
          result?.message ||
            "ဝန်ထမ်းအချက်အလက် ပြင်ဆင်၍ မရပါ။"
        );
      }

      const saved = result.staff as Staff;

      setStaff((prev) =>
        prev
          .map((item) =>
            item.id === saved.id
              ? saved
              : item
          )
          .sort((a, b) =>
            a.fullName.localeCompare(
              b.fullName
            )
          )
      );

      setEditing(null);

      setSuccess(
        `${saved.fullName} ၏ အချက်အလက် ပြင်ဆင်ပြီးပါပြီ။`
      );
    } finally {
      pendingRef.current = false;
      setBusy(false);
    }
  }

  /* ========================================
     VIEW & EDIT ACTIONS
  ======================================== */

  function canDeleteStaff(item: Staff) {
    return Number.isSafeInteger(item.id) && item.id > 0 &&
      !["OWNER", "ADMIN", "UNKNOWN"].includes(roleOf(item));
  }

  function openDelete(item: Staff) {
    if (busy || pendingRef.current || deleteUncertain || !canDeleteStaff(item)) return;
    setDeleteError("");
    setDeleting(item);
  }

  function closeDelete() {
    if (pendingRef.current) return;
    if (deleteUncertain) {
      setError("ဖျက်သိမ်းမှု အခြေအနေ မသေချာပါ။ Staff List ကို Refresh လုပ်ပြီး ပြန်စစ်ဆေးပါ။");
    }
    setDeleting(null);
    setDeleteError("");
  }

  async function handleDeleteStaff() {
    if (!deleting || pendingRef.current || deleteBusy || deleteUncertain || !canDeleteStaff(deleting)) return;
    const target = deleting;
    pendingRef.current = true;
    setBusy(true);
    setDeleteBusy(true);
    setDeleteError("");
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`/api/staff/${target.id}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      const result = await response.json().catch(() => null);

      // A forbidden deletion need not mean the entire staff list is forbidden.
      if (response.status === 401 ||
          (response.status === 403 && result?.code === "STAFF_PERMISSION_DENIED")) {
        handleDenied(response.status);
        return;
      }

      if (!response.ok || result?.ok !== true || result?.id !== target.id) {
        const uncertain = result?.uncertain === true || response.status >= 500 || response.ok || response.status === 404;
        if (uncertain) setDeleteUncertain(true);
        setDeleteError(
          (typeof result?.message === "string" ? result.message : `Staff Delete Failed (${response.status})`) +
          (uncertain ? "\nStaff List ကို Refresh လုပ်ပြီး ပြန်စစ်ဆေးပါ။" : "")
        );
        return;
      }

      setStaff(previous => previous.filter(item => item.id !== target.id));
      setDeleting(null);
      setSuccess(`${target.fullName} ကို ဖျက်သိမ်းပြီးပါပြီ။`);
    } catch {
      setDeleteUncertain(true);
      setDeleteError("ဖျက်သိမ်းမှု အခြေအနေ မသေချာပါ။ Staff List ကို Refresh လုပ်ပြီး ပြန်စစ်ဆေးပါ။");
    } finally {
      pendingRef.current = false;
      setDeleteBusy(false);
      setBusy(false);
    }
  }

  function openEdit(item: Staff) {
    if (busy) return;

    setError("");
    setSuccess("");

    setEditing(item);
  }

  function openView(item: Staff) {
    setViewing(item);

    detailRef.current?.showModal();
  }

  function closeView() {
    detailRef.current?.close();

    setViewing(null);
  }

  function resetFilters() {
    setQuery("");
    setRole("ALL");
    setStatus("ALL");
    setPage(1);
  }

  /* ========================================
     BLOCKED
  ======================================== */

  if (blocked) {
    return (
      <section
        className="
          m-3 rounded-xl
          bg-red-500/10 p-4
          text-sm text-red-500
        "
      >
        <p>
          ဝန်ထမ်းစာရင်း ကြည့်ရှုခွင့်မရှိပါ။
        </p>

        <Link
          href="/dashboard"
          className="
            mt-3 inline-block
            text-xs underline
          "
        >
          Back to Dashboard
        </Link>
      </section>
    );
  }

  /* ========================================
     RENDER
  ======================================== */

  return (
    <main
      className="
        mx-auto flex w-full min-w-0
        flex-col gap-3 px-2
        pb-28 pt-2 sm:px-4
      "
    >

      {/* =================================
          HEADER
      ================================= */}

      <header
        className="
          flex flex-wrap items-center
          justify-between gap-2
        "
      >
        <div>
          <h1
            className="
              flex items-center gap-2
              text-sm font-semibold
              tracking-tight
            "
          >
            <Users
              size={18}
              className="text-blue-500"
            />

            Staff Management
          </h1>

          <p className="mt-1 text-[11px] text-neutral-500">
            Binhlaig Shop · ဝန်ထမ်းစီမံခန့်ခွဲမှု
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/dashboard/staff/cards"
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-amber-500/10 px-3 text-xs font-semibold text-amber-700 hover:bg-amber-500/20 dark:text-amber-400"
          >
            <ContactRound size={17} />
            Staff Cards
          </Link>
        <Link
          href="/dashboard/staff/create"
          className="
            flex h-9 items-center
            justify-center gap-2
            rounded-lg bg-blue-600
            px-4 text-xs font-medium
            text-white transition-all
            hover:bg-blue-700
            active:scale-95
          "
        >
          <UserPlus size={16} />

          New Staff
        </Link>
        </div>
      </header>

      {/* =================================
          ERROR MESSAGE
      ================================= */}

      {error && (
        <div
          role="alert"
          className="
            flex items-center
            justify-between gap-2
            rounded-lg bg-red-500/10
            p-3 text-xs text-red-500
          "
        >
          <span>{error}</span>

          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* =================================
          SUCCESS MESSAGE
      ================================= */}

      {success && (
        <div
          role="status"
          className="
            flex items-center
            justify-between gap-2
            rounded-lg bg-emerald-500/10
            p-3 text-xs
            text-emerald-600
            dark:text-emerald-400
          "
        >
          <span>{success}</span>

          <button
            type="button"
            onClick={() => setSuccess("")}
            aria-label="Dismiss message"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* =================================
          SUMMARY CARDS
      ================================= */}

      <div className="grid grid-cols-3 gap-2">

        {summaries.map((item) => (
          <section
            key={item.label}
            className={`
              ${panel}
              relative overflow-hidden
            `}
          >
            <div
              className={`
                pointer-events-none
                absolute -right-8 -top-8
                size-24 rounded-full
                blur-2xl
                ${item.background}
              `}
            />

            <div
              className="
                relative flex flex-wrap
                items-center
                justify-between gap-2
              "
            >
              <p className="text-[10px] text-neutral-500">
                {item.label}
              </p>

              <div
                className={`
                  flex size-8 items-center
                  justify-center rounded-lg
                  ${item.background}
                  ${item.color}
                `}
              >
                <item.icon size={16} />
              </div>
            </div>

            <p
              className={`
                relative mt-2
                text-xl font-semibold
                tabular-nums sm:text-2xl
                ${item.color}
              `}
            >
              {item.value}

              <span className="ml-1 text-[10px] font-normal">
                ဦး
              </span>
            </p>
          </section>
        ))}

      </div>

      {/* =================================
          STAFF TABLE
      ================================= */}

      <section className={panel}>

        {/* SEARCH & FILTER */}

        <div
          className="
            mb-3 flex flex-wrap
            items-center gap-2
          "
        >
          <div
            className="
              relative min-w-[180px]
              flex-1
            "
          >
            <Search
              size={15}
              className="
                pointer-events-none
                absolute left-3 top-1/2
                -translate-y-1/2
                text-neutral-400
              "
            />

            <input
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="အမည်၊ Staff ID၊ ဖုန်း ရှာရန်"
              aria-label="Search staff"
              className={`
                ${control}
                w-full pl-9
              `}
            />
          </div>

          {/* ROLE FILTER */}

          <select
            value={role}
            aria-label="Filter by role"
            onChange={(event) => {
              setRole(event.target.value);
              setPage(1);
            }}
            className={control}
          >
            <option value="ALL">
              All Roles
            </option>

            {roles.map((item) => (
              <option
                key={item}
                value={item}
              >
                {item}
              </option>
            ))}
          </select>

          {/* STATUS FILTER */}

          <select
            value={status}
            aria-label="Filter by status"
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className={control}
          >
            <option value="ALL">
              All Status
            </option>

            <option value="ACTIVE">
              Active
            </option>

            <option value="INACTIVE">
              Inactive
            </option>

            <option value="UNKNOWN">
              Unknown
            </option>
          </select>

          {/* PAGE SIZE */}

          <select
            value={pageSize}
            aria-label="Staff per page"
            onChange={(event) => {
              setPageSize(
                Number(event.target.value)
              );

              setPage(1);
            }}
            className={control}
          >
            <option value={15}>15 Rows</option>
            <option value={30}>30 Rows</option>
            <option value={50}>50 Rows</option>
          </select>

          {/* REFRESH BUTTON */}

          <button
            type="button"
            disabled={busy}
            onClick={refresh}
            title="Refresh staff"
            aria-label="Refresh staff"
            className="
              flex size-9 items-center
              justify-center rounded-lg
              bg-blue-500/10
              text-blue-500
              hover:bg-blue-500/20
              disabled:opacity-50
            "
          >
            <RefreshCw
              size={16}
              className={
                busy ? "animate-spin" : ""
              }
            />
          </button>
        </div>

        {/* =================================
            TABLE
        ================================= */}

        <div className="overflow-x-auto">

          <table
            className="
              w-full min-w-[960px]
              border-collapse text-xs
            "
          >
            <thead
              className="
                bg-neutral-500/5
                text-left text-[11px]
                text-neutral-500
              "
            >
              <tr>
                {[
                  "No.",
                  "Staff",
                  "Staff ID",
                  "Phone",
                  "Role",
                  "Branch",
                  "Status",
                  "Action",
                ].map((label) => (
                  <th
                    key={label}
                    className="
                      whitespace-nowrap
                      px-3 py-3
                      font-medium
                    "
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>

              {visibleStaff.map(
                (item, index) => (
                  <tr
                    key={item.id}
                    className="
                      border-b
                      border-neutral-500/10
                      transition-colors
                      hover:bg-blue-500/5
                    "
                  >

                    {/* ROW NUMBER */}

                    <td
                      className="
                        px-3 py-2
                        tabular-nums
                        text-neutral-500
                      "
                    >
                      {start + index + 1}
                    </td>

                    {/* =================================
                        STAFF PHOTO + NAME
                    ================================= */}

                    <td className="px-3 py-2">

                      <button
                        type="button"
                        onClick={() =>
                          openView(item)
                        }
                        className="
                          flex items-center
                          gap-3 text-left
                        "
                      >
                        <StaffAvatar
                          key={`${item.id}:${item.imageUrl ?? ""}`}
                          name={item.fullName}
                          imageUrl={item.imageUrl}
                          size={48}
                          className="
                            ring-1
                            ring-neutral-500/10
                            shadow-sm
                          "
                        />

                        <div className="min-w-0">

                          <p
                            className="
                              max-w-52 truncate
                              text-xs font-semibold
                            "
                          >
                            {item.fullName}
                          </p>

                          <p
                            className="
                              mt-1 max-w-48
                              truncate
                              text-[10px]
                              text-neutral-500
                            "
                          >
                            {item.email || "—"}
                          </p>

                        </div>
                      </button>
                    </td>

                    {/* STAFF ID */}

                    <td className="px-3 py-2">
                      <span
                        className="
                          whitespace-nowrap
                          rounded-md
                          bg-blue-500/10
                          px-2 py-1
                          font-mono
                          text-[11px]
                          text-blue-500
                        "
                      >
                        {item.staffId ?? "—"}
                      </span>
                    </td>

                    {/* PHONE */}

                    <td
                      className="
                        whitespace-nowrap
                        px-3 py-2
                        tabular-nums
                      "
                    >
                      {item.phone || "—"}
                    </td>

                    {/* ROLE */}

                    <td className="px-3 py-2">
                      <span
                        className={`
                          whitespace-nowrap
                          rounded-md px-2 py-1
                          text-[10px] font-medium
                          ${getRoleColor(
                            roleOf(item)
                          )}
                        `}
                      >
                        {roleOf(item)}
                      </span>
                    </td>

                    {/* BRANCH */}

                    <td
                      className="
                        whitespace-nowrap
                        px-3 py-2
                        text-neutral-500
                      "
                    >
                      {item.branch || "—"}
                    </td>

                    {/* STATUS */}

                    <td className="px-3 py-2">
                      <span
                        className={`
                          inline-flex items-center
                          gap-1.5 rounded-md
                          px-2 py-1
                          text-[10px] font-medium
                          ${
                            statusOf(item) ===
                            "ACTIVE"
                              ? `
                                bg-emerald-500/10
                                text-emerald-600
                                dark:text-emerald-400
                              `
                              : statusOf(item) ===
                                  "INACTIVE"
                                ? `
                                  bg-red-500/10
                                  text-red-500
                                `
                                : `
                                  bg-neutral-500/10
                                  text-neutral-500
                                `
                          }
                        `}
                      >
                        <span className="size-1.5 rounded-full bg-current" />

                        {statusOf(item)}
                      </span>
                    </td>

                    {/* ACTION BUTTONS */}

                    <td className="px-3 py-2">

                      <div className="flex items-center gap-1">

                        <button
                          type="button"
                          title="View Staff"
                          aria-label={`View ${item.fullName}`}
                          onClick={() =>
                            openView(item)
                          }
                          className={`
                            ${action}
                            text-neutral-500
                            hover:text-blue-500
                          `}
                        >
                          <Eye size={16} />
                        </button>

                        <button type="button" disabled={busy} title="Face Registration" aria-label={`Face Registration for ${item.fullName}`} onClick={() => setFaceStaff(item)} className={`${action} text-cyan-600`}><ScanFace size={18} /></button>

                        {canPrintCard(item) ? (
                          <Link
                            href={cardHref(item)}
                            title="Print Staff Card"
                            aria-label={`Print card for ${item.fullName}`}
                            className={`${action} !size-10 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:text-amber-400`}
                          >
                            <ContactRound size={18} />
                          </Link>
                        ) : (
                          <button
                            type="button"
                            disabled
                            title="Only active staff with a valid Staff ID can print cards"
                            aria-label="Staff card unavailable"
                            className={`${action} !size-10 text-neutral-400`}
                          >
                            <ContactRound size={18} />
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={busy}
                          title="Edit Staff"
                          aria-label={`Edit ${item.fullName}`}
                          onClick={() =>
                            openEdit(item)
                          }
                          className={`
                            ${action}
                            text-blue-500
                          `}
                        >
                          <Pencil size={15} />
                        </button>

                        <button
                          type="button"
                          disabled={busy || deleteUncertain || !canDeleteStaff(item)}
                          title={canDeleteStaff(item) ? "Delete Staff" : "Protected Staff"}
                          aria-label={`Delete ${item.fullName}`}
                          onClick={() => openDelete(item)}
                          className={`${action} text-red-500 hover:bg-red-500/10 hover:text-red-600`}
                        >
                          <Trash2 size={17} />
                        </button>

                      </div>

                    </td>

                  </tr>
                )
              )}

              {/* EMPTY STATE */}

              {!visibleStaff.length && (
                <tr>
                  <td
                    colSpan={8}
                    className="py-16 text-center"
                  >
                    <div
                      className="
                        flex flex-col
                        items-center gap-3
                      "
                    >
                      <div
                        className="
                          flex size-14 items-center
                          justify-center
                          rounded-full
                          bg-neutral-500/10
                          text-neutral-400
                        "
                      >
                        <Users size={26} />
                      </div>

                      <p className="text-xs font-medium">
                        ဝန်ထမ်းစာရင်း မတွေ့ပါ။
                      </p>

                      {staff.length > 0 ? (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="
                            rounded-lg
                            bg-blue-500/10
                            px-3 py-2
                            text-[11px]
                            text-blue-500
                          "
                        >
                          Clear Filters
                        </button>
                      ) : (
                        <Link
                          href="/dashboard/staff/create"
                          className="
                            rounded-lg
                            bg-blue-500/10
                            px-3 py-2
                            text-[11px]
                            text-blue-500
                          "
                        >
                          Create New Staff
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              )}

            </tbody>
          </table>
        </div>

        {/* =================================
            PAGINATION
        ================================= */}

        <footer
          className="
            mt-3 flex flex-wrap
            items-center justify-between
            gap-2 text-[11px]
            text-neutral-500
          "
        >
          <span>
            Showing{" "}

            {filtered.length
              ? start + 1
              : 0}

            {" – "}

            {Math.min(
              start + pageSize,
              filtered.length
            )}

            {" of "}

            {filtered.length} Staff
          </span>

          <div className="flex items-center gap-2">

            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() =>
                setPage(currentPage - 1)
              }
              aria-label="Previous page"
              className={action}
            >
              <ChevronLeft size={16} />
            </button>

            <span
              className="
                min-w-14 text-center
                font-medium tabular-nums
              "
            >
              {currentPage} / {totalPages}
            </span>

            <button
              type="button"
              disabled={
                currentPage >= totalPages
              }
              onClick={() =>
                setPage(currentPage + 1)
              }
              aria-label="Next page"
              className={action}
            >
              <ChevronRight size={16} />
            </button>

          </div>

        </footer>

      </section>

      {/* =================================
          EDIT STAFF DIALOG
      ================================= */}

      {editing && (
        <StaffForm
          key={editing.id}
          staff={editing}
          onSave={saveStaff}
          onClose={() => {
            if (!pendingRef.current) {
              setEditing(null);
            }
          }}
        />
      )}

      {deleting && (
        <DeleteStaffDialog
          key={deleting.id}
          staff={deleting}
          busy={deleteBusy}
          error={deleteError}
          uncertain={deleteUncertain}
          onClose={closeDelete}
          onConfirm={handleDeleteStaff}
        />
      )}

      {/* =================================
          VIEW STAFF DETAILS DIALOG
      ================================= */}

      <dialog
        ref={detailRef}
        aria-label="Staff Details"
        onCancel={(event) => {
          event.preventDefault();
          closeView();
        }}
        className="
          fixed inset-0 m-auto
          max-h-[90dvh] w-[94vw]
          max-w-xl overflow-y-auto
          rounded-2xl bg-white
          p-0 text-neutral-900
          shadow-2xl
          backdrop:bg-black/50
          backdrop:backdrop-blur-sm
          dark:bg-neutral-900
          dark:text-neutral-100
        "
      >

        {viewing && (
          <>

            {/* DIALOG HEADER */}

            <header
              className="
                sticky top-0 z-20
                flex items-center
                justify-between
                border-b
                border-neutral-500/10
                bg-white/95
                px-4 py-3
                backdrop-blur-xl
                dark:bg-neutral-900/95
              "
            >
              <h2
                className="
                  flex items-center gap-2
                  text-sm font-semibold
                "
              >
                <Users
                  size={17}
                  className="text-blue-500"
                />

                Staff Details
              </h2>

              <button
                type="button"
                onClick={closeView}
                aria-label="Close staff details"
                className={action}
              >
                <X size={18} />
              </button>
            </header>

            <div className="space-y-4 p-4">

              {/* =================================
                  STAFF PROFILE PHOTO
              ================================= */}

              <section
                className="
                  relative overflow-hidden
                  rounded-xl
                  bg-gradient-to-br
                  from-blue-500/10
                  via-violet-500/5
                  to-cyan-500/10
                  p-5
                "
              >
                <div
                  className="
                    pointer-events-none
                    absolute -right-12 -top-12
                    size-44 rounded-full
                    bg-blue-500/10 blur-3xl
                  "
                />

                <div
                  className="
                    relative flex flex-col
                    items-center text-center
                  "
                >
                  <div className="relative">

                    <StaffAvatar
                      key={`${viewing.id}:${viewing.imageUrl ?? ""}`}
                      name={viewing.fullName}
                      imageUrl={viewing.imageUrl}
                      size={112}
                      className="
                        shadow-xl
                        ring-4 ring-blue-500/15
                      "
                    />

                    <span
                      className={`
                        absolute bottom-1 right-1
                        size-4 rounded-full
                        border-2 border-white
                        dark:border-neutral-900
                        ${
                          statusOf(viewing) ===
                          "ACTIVE"
                            ? "bg-emerald-500"
                            : statusOf(viewing) ===
                                "INACTIVE"
                              ? "bg-red-500"
                              : "bg-neutral-500"
                        }
                      `}
                    />

                  </div>

                  <h3 className="mt-4 text-lg font-semibold">
                    {viewing.fullName}
                  </h3>

                  <p className="mt-1 text-xs text-neutral-500">
                    {viewing.email || "—"}
                  </p>

                  <div
                    className="
                      mt-3 flex flex-wrap
                      items-center
                      justify-center gap-2
                    "
                  >

                    <span
                      className="
                        rounded-md
                        bg-blue-500/10
                        px-2.5 py-1
                        font-mono text-xs
                        text-blue-500
                      "
                    >
                      ID: {viewing.staffId ?? "—"}
                    </span>

                    <span
                      className={`
                        rounded-md
                        px-2.5 py-1 text-xs
                        ${getRoleColor(
                          roleOf(viewing)
                        )}
                      `}
                    >
                      {roleOf(viewing)}
                    </span>

                    <span
                      className={`
                        rounded-md
                        px-2.5 py-1 text-xs
                        ${
                          statusOf(viewing) ===
                          "ACTIVE"
                            ? "bg-emerald-500/10 text-emerald-500"
                            : statusOf(viewing) ===
                                "INACTIVE"
                              ? "bg-red-500/10 text-red-500"
                              : "bg-neutral-500/10 text-neutral-500"
                        }
                      `}
                    >
                      {statusOf(viewing)}
                    </span>

                  </div>

                </div>
              </section>

              {/* =================================
                  PERSONAL INFORMATION
              ================================= */}

              <section className="space-y-2">

                <h3 className="text-xs font-semibold">
                  Personal Information
                </h3>

                <div className="rounded-xl bg-neutral-500/5 px-3">

                  {[
                    ["Full Name", viewing.fullName],
                    ["Email", viewing.email],
                    ["Phone", viewing.phone],
                    ["NRC", viewing.nrc],
                    [
                      "Date of Birth",
                      viewing.dateOfBirth,
                    ],
                    ["Address", viewing.address],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="
                        flex items-start
                        justify-between gap-3
                        border-b
                        border-neutral-500/10
                        py-2.5 text-xs
                        last:border-0
                      "
                    >
                      <span className="shrink-0 text-neutral-500">
                        {label}
                      </span>

                      <span className="break-words text-right font-medium">
                        {value || "—"}
                      </span>
                    </div>
                  ))}

                </div>
              </section>

              {/* =================================
                  WORK INFORMATION
              ================================= */}

              <section className="space-y-2">

                <h3 className="text-xs font-semibold">
                  Work Information
                </h3>

                <div className="rounded-xl bg-neutral-500/5 px-3">

                  {[
                    ["Staff ID", viewing.staffId],
                    ["Shop Code", viewing.shopCode],
                    ["Role", viewing.role],
                    ["Branch", viewing.branch],
                    ["Status", viewing.status],
                    ["Start Date", viewing.startDate],
                    [
                      "Salary",
                      viewing.salary == null
                        ? "—"
                        : `${money(
                            viewing.salary
                          )} ကျပ်`,
                    ],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="
                        flex items-start
                        justify-between gap-3
                        border-b
                        border-neutral-500/10
                        py-2.5 text-xs
                        last:border-0
                      "
                    >
                      <span className="shrink-0 text-neutral-500">
                        {label}
                      </span>

                      <span className="break-words text-right font-medium">
                        {value ?? "—"}
                      </span>
                    </div>
                  ))}

                </div>

              </section>

              {/* =================================
                  EMERGENCY CONTACT
              ================================= */}

              <section className="space-y-2">

                <h3 className="text-xs font-semibold">
                  Emergency & Notes
                </h3>

                <div className="rounded-xl bg-neutral-500/5 px-3">

                  {[
                    [
                      "Emergency Contact",
                      viewing.emergencyContact,
                    ],
                    [
                      "Emergency Phone",
                      viewing.emergencyPhone,
                    ],
                    ["Note", viewing.note],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="
                        flex items-start
                        justify-between gap-3
                        border-b
                        border-neutral-500/10
                        py-2.5 text-xs
                        last:border-0
                      "
                    >
                      <span className="shrink-0 text-neutral-500">
                        {label}
                      </span>

                      <span className="whitespace-pre-wrap break-words text-right font-medium">
                        {value || "—"}
                      </span>
                    </div>
                  ))}

                </div>

              </section>

            </div>

            {/* =================================
                DIALOG FOOTER
            ================================= */}

            <footer
              className="
                sticky bottom-0
                flex flex-wrap items-center
                justify-end gap-2
                border-t
                border-neutral-500/10
                bg-white/95
                px-4 py-3
                backdrop-blur-xl
                dark:bg-neutral-900/95
              "
            >
              <button
                type="button"
                onClick={closeView}
                className="
                  rounded-lg
                  bg-neutral-500/10
                  px-4 py-2
                  text-xs font-medium
                  hover:bg-neutral-500/20
                "
              >
                Close
              </button>

              {canPrintCard(viewing) && (
                <Link
                  href={cardHref(viewing)}
                  onClick={closeView}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-amber-500/10 px-3 text-xs font-semibold text-amber-700 hover:bg-amber-500/20 dark:text-amber-400"
                >
                  <ContactRound size={17} />
                  Staff Card
                </Link>
              )}

              <button
                type="button"
                disabled={busy || deleteUncertain || !canDeleteStaff(viewing)}
                onClick={() => {
                  const selected = viewing;
                  closeView();
                  openDelete(selected);
                }}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-red-500/10 px-3 text-xs font-semibold text-red-600 hover:bg-red-500/20 disabled:opacity-40 dark:text-red-400"
              >
                <Trash2 size={16} />
                Delete Staff
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  const selected = viewing;

                  closeView();

                  openEdit(selected);
                }}
                className="
                  flex items-center gap-2
                  rounded-lg bg-blue-600
                  px-4 py-2
                  text-xs font-medium
                  text-white
                  hover:bg-blue-700
                  disabled:opacity-50
                "
              >
                <Pencil size={14} />

                Edit Staff
              </button>
            </footer>

          </>
        )}

      </dialog>

      {/* =================================
          FOOTER
      ================================= */}

      <p className="text-right text-[10px] text-neutral-500">
        Binhlaig Shop · Staff Management
      </p>

      {faceStaff && <FaceRegisterDialog staff={faceStaff} onClose={() => setFaceStaff(null)} />}
    </main>
  );
}
