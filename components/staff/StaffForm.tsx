"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from "react";

import {
  UserRoundPlus,
  Save,
  X,
  LoaderCircle,
} from "lucide-react";

import type {
  Staff,
  StaffInput,
} from "@/lib/staff/types";

interface Props {
  staff: Staff | null;
  onClose: () => void;
  onSave: (
    input: StaffInput
  ) => Promise<void>;
}

const field = `
  h-9 w-full rounded-lg
  border border-neutral-500/15
  bg-neutral-500/5 px-3 text-xs
  outline-none
  focus:border-blue-500
  dark:bg-neutral-800/70
`;

const labelStyle = `
  mb-1 block text-[11px]
  font-medium text-neutral-500
`;

const roles = [
  "STAFF",
  "CASHIER",
  "MANAGER",
  "KITCHEN",
];

function initialForm(staff: Staff | null) {
  return {
    fullName: staff?.fullName ?? "",
    staffId: String(staff?.staffId ?? ""),
    email: staff?.email ?? "",
    phone: staff?.phone ?? "",
    nrc: staff?.nrc ?? "",

    dateOfBirth: staff?.dateOfBirth ?? "",

    role: staff?.role?.toUpperCase() ?? "STAFF",
    branch: staff?.branch ?? "",
    status: staff?.status?.toUpperCase() ?? "ACTIVE",

    startDate: staff?.startDate ?? "",
    salary: String(staff?.salary ?? ""),

    address: staff?.address ?? "",

    emergencyContact:
      staff?.emergencyContact ?? "",

    emergencyPhone:
      staff?.emergencyPhone ?? "",

    note: staff?.note ?? "",
    password: "",
  };
}

export default function StaffForm({
  staff,
  onClose,
  onSave,
}: Props) {
  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const titleId = useId();

  const [form, setForm] = useState(
    () => initialForm(staff)
  );

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const savingRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;

    dialog?.showModal();

    return () => {
      dialog?.close();
    };
  }, []);

  function update(
    key: keyof typeof form,
    value: string
  ) {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();

    if (savingRef.current) return;

    const staffId = Number(form.staffId);

    if (
      !Number.isSafeInteger(staffId) ||
      staffId <= 0
    ) {
      setError("Staff ID မမှန်ပါ။");
      return;
    }

    savingRef.current = true;

    setBusy(true);
    setError("");

    const nullable = (value: string) =>
      value.trim() || null;

    try {
      await onSave({
        fullName: form.fullName.trim(),
        staffId,
        email: form.email.trim(),

        phone: nullable(form.phone),
        nrc: nullable(form.nrc),

        role: form.role,
        branch: nullable(form.branch),
        status: form.status,

        dateOfBirth:
          form.dateOfBirth || null,

        startDate:
          form.startDate || null,

        salary:
          form.salary === ""
            ? null
            : Number(form.salary),

        address: nullable(form.address),

        emergencyContact:
          nullable(form.emergencyContact),

        emergencyPhone:
          nullable(form.emergencyPhone),

        note: nullable(form.note),

        ...(form.password
          ? { password: form.password }
          : {}),
      });
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Staff Save Error"
      );
    } finally {
      savingRef.current = false;
      setBusy(false);
    }
  }

  const fields = [
    {
      key: "fullName",
      label: "ဝန်ထမ်းအမည်",
      type: "text",
      required: true,
    },
    {
      key: "staffId",
      label: "Staff ID",
      type: "number",
      required: true,
    },
    {
      key: "email",
      label: "Email",
      type: "email",
      required: true,
    },
    {
      key: "phone",
      label: "ဖုန်းနံပါတ်",
      type: "tel",
    },
    {
      key: "nrc",
      label: "မှတ်ပုံတင်အမှတ်",
      type: "text",
    },
    {
      key: "dateOfBirth",
      label: "မွေးသက္ကရာဇ်",
      type: "date",
    },
    {
      key: "branch",
      label: "Branch",
      type: "text",
    },
    {
      key: "startDate",
      label: "အလုပ်စဝင်သည့်ရက်",
      type: "date",
    },
    {
      key: "salary",
      label: "လစာ",
      type: "number",
    },
    {
      key: "password",
      label: staff
        ? "Password အသစ် (Optional)"
        : "Password",
      type: "password",
      required: !staff,
    },
    {
      key: "emergencyContact",
      label: "အရေးပေါ် ဆက်သွယ်ရန်အမည်",
      type: "text",
    },
    {
      key: "emergencyPhone",
      label: "အရေးပေါ် ဖုန်းနံပါတ်",
      type: "tel",
    },
  ] as const;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      className="
        fixed inset-0 m-auto
        max-h-[92dvh] w-[95vw]
        max-w-2xl overflow-y-auto
        rounded-2xl bg-white
        p-0 text-neutral-900 shadow-2xl
        backdrop:bg-black/40
        backdrop:backdrop-blur-sm
        dark:bg-neutral-900
        dark:text-neutral-100
      "
    >
      <form onSubmit={submit}>
        <header
          className="
            sticky top-0 z-10 flex
            items-center justify-between
            border-b border-neutral-500/10
            bg-white px-4 py-3
            dark:bg-neutral-900
          "
        >
          <h2
            id={titleId}
            className="flex items-center gap-2 text-sm font-semibold"
          >
            <UserRoundPlus
              size={18}
              className="text-blue-500"
            />

            {staff
              ? "Edit Staff"
              : "Create New Staff"}
          </h2>

          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-2 hover:bg-neutral-500/10"
          >
            <X size={18} />
          </button>
        </header>

        <fieldset
          disabled={busy}
          className="space-y-3 p-4"
        >
          {error && (
            <p
              role="alert"
              className="rounded-lg bg-red-500/10 p-2 text-xs text-red-500"
            >
              {error}
            </p>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map((item) => (
              <label key={item.key}>
                <span className={labelStyle}>
                  {item.label}
                </span>

                <input
                  type={item.type}
                  value={form[item.key]}
                  required={
                    "required" in item
                      ? item.required
                      : false
                  }
                  min={
                    item.key === "staffId"
                      ? 1
                      : item.key === "salary"
                        ? 0
                        : undefined
                  }
                  step={
                    item.key === "salary"
                      ? "any"
                      : undefined
                  }
                  minLength={
                    item.key === "password"
                      ? 8
                      : undefined
                  }
                  maxLength={
                    item.key === "password"
                      ? 72
                      : undefined
                  }
                  autoComplete={
                    item.key === "password"
                      ? "new-password"
                      : undefined
                  }
                  onChange={(e) =>
                    update(
                      item.key,
                      e.target.value
                    )
                  }
                  className={field}
                />
              </label>
            ))}

            <label>
              <span className={labelStyle}>
                Staff Role
              </span>

              <select
                value={form.role}
                onChange={(e) =>
                  update("role", e.target.value)
                }
                className={field}
                required
              >
                {!roles.includes(form.role) && (
                  <option value={form.role}>
                    {form.role} (Select new role)
                  </option>
                )}

                {roles.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span className={labelStyle}>
                Status
              </span>

              <select
                value={form.status}
                onChange={(e) =>
                  update("status", e.target.value)
                }
                className={field}
              >
                {!["ACTIVE", "INACTIVE"].includes(
                  form.status
                ) && (
                  <option value={form.status}>
                    {form.status}
                  </option>
                )}

                <option value="ACTIVE">
                  Active
                </option>

                <option value="INACTIVE">
                  Inactive
                </option>
              </select>
            </label>
          </div>

          <label className="block">
            <span className={labelStyle}>
              နေရပ်လိပ်စာ
            </span>

            <textarea
              value={form.address}
              onChange={(e) =>
                update("address", e.target.value)
              }
              rows={2}
              className={`${field} h-auto py-2`}
            />
          </label>

          <label className="block">
            <span className={labelStyle}>
              မှတ်ချက်
            </span>

            <textarea
              value={form.note}
              onChange={(e) =>
                update("note", e.target.value)
              }
              rows={2}
              className={`${field} h-auto py-2`}
            />
          </label>
        </fieldset>

        <footer
          className="
            sticky bottom-0 flex justify-end
            gap-2 border-t border-neutral-500/10
            bg-white px-4 py-3
            dark:bg-neutral-900
          "
        >
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="rounded-lg bg-neutral-500/10 px-4 py-2 text-xs"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={busy}
            className="
              flex items-center gap-2
              rounded-lg bg-blue-600
              px-4 py-2 text-xs font-medium
              text-white hover:bg-blue-700
              disabled:opacity-50
            "
          >
            {busy ? (
              <LoaderCircle
                size={15}
                className="animate-spin"
              />
            ) : (
              <Save size={15} />
            )}

            {busy ? "Saving..." : "Save Staff"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}