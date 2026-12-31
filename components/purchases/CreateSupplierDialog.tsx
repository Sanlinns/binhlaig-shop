"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import {
  Truck,
  X,
  Save,
  Loader2,
  UserRound,
  Phone,
  MapPin,
  Hash,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";

import {
  api,
  PurchaseError,
} from "@/lib/purchases/client";

import type {
  Supplier,
} from "@/lib/purchases/types";

import {
  ErrorBox,
  input,
  button,
  primary,
} from "./ui";

/* ========================================
   TYPES
======================================== */

type SupplierWithAddress = Supplier & { address?: string | null };

type Props = {
  open: boolean;
  horizon?: boolean;

  onClose: () => void;

  onCreated: (supplier: Supplier) => void;
};

type SupplierForm = {
  name: string;

  supplierCode: string;

  phone: string;

  address: string;
};

type CreateSupplierRequest = {
  name: string;

  supplierCode: string;

  phone: string;

  address: string;

  status: "ACTIVE";
};

/* ========================================
   DEFAULT FORM
======================================== */

const initialForm: SupplierForm = {
  name: "",
  supplierCode: "",
  phone: "",
  address: "",
};

/* ========================================
   RESPONSE VALIDATION
======================================== */

function asObject(
  value: unknown
): Record<string, unknown> | null {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return null;
  }

  return value as Record<string, unknown>;
}

function readSupplier(
  value: unknown
): SupplierWithAddress | null {
  const root = asObject(value);

  if (!root) return null;

  const data =
    asObject(root.data) ??
    root;

  const supplier =
    asObject(data.supplier) ??
    data;

  const id =
    typeof supplier.id === "string" &&
    /^\d+$/.test(supplier.id)
      ? Number(supplier.id)
      : supplier.id;

  if (
    typeof id !== "number" ||
    !Number.isSafeInteger(id) ||
    id <= 0 ||
    typeof supplier.name !== "string" ||
    !supplier.name.trim()
  ) {
    return null;
  }

  return {
    id,

    name: supplier.name,

    supplierCode:
      typeof supplier.supplierCode === "string"
        ? supplier.supplierCode
        : undefined,

    phone:
      typeof supplier.phone === "string"
        ? supplier.phone
        : null,

    address:
      typeof supplier.address === "string"
        ? supplier.address
        : null,

    status:
      typeof supplier.status === "string"
        ? supplier.status
        : undefined,
  };
}

/* ========================================
   CREATE SUPPLIER DIALOG
======================================== */

export default function CreateSupplierDialog({
  open,
  horizon = false,
  onClose,
  onCreated,
}: Props) {

  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const nameRef =
    useRef<HTMLInputElement>(null);

  const savingRef = useRef(false);

  const [form, setForm] =
    useState<SupplierForm>({
      ...initialForm,
    });

  const [busy, setBusy] =
    useState(false);

  const [uncertain, setUncertain] =
    useState(false);

  const [error, setError] =
    useState("");

  const [completed, setCompleted] =
    useState<Supplier | null>(null);

  const locked =
    busy ||
    uncertain ||
    completed !== null;

  /* ======================================
     NATIVE DIALOG
  ====================================== */

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (!open) {
      if (dialog.open) {
        dialog.close();
      }

      return;
    }

    const previousFocus =
      document.activeElement;

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow =
      "hidden";

    if (!dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog.open) {
        dialog.close();
      }

      document.body.style.overflow =
        previousOverflow;

      if (
        previousFocus instanceof HTMLElement &&
        previousFocus.isConnected
      ) {
        previousFocus.focus({
          preventScroll: true,
        });
      }
    };
  }, [open]);

  /* ======================================
     TABLET KEYBOARD SUPPORT
  ====================================== */

  useEffect(() => {
    if (!open) return;

    const dialog = dialogRef.current;

    const viewport =
      window.visualViewport;

    if (!dialog || !viewport) {
      return;
    }

    function resize() {
      if (!dialog || !viewport) return;

      dialog.style.setProperty(
        "--supplier-dialog-height",

        `${Math.max(
          0,
          viewport.height - 16
        )}px`
      );

      dialog.style.setProperty(
        "--supplier-dialog-top",

        `${viewport.offsetTop}px`
      );
    }

    resize();

    viewport.addEventListener(
      "resize",
      resize
    );

    viewport.addEventListener(
      "scroll",
      resize
    );

    return () => {
      viewport.removeEventListener(
        "resize",
        resize
      );

      viewport.removeEventListener(
        "scroll",
        resize
      );

      dialog.style.removeProperty(
        "--supplier-dialog-height"
      );

      dialog.style.removeProperty(
        "--supplier-dialog-top"
      );
    };
  }, [open]);

  /* ======================================
     PREVENT ACCIDENTAL RELOAD
  ====================================== */

  useEffect(() => {
    if (!busy && !uncertain) {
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
  }, [busy, uncertain]);

  /* ======================================
     UPDATE FORM
  ====================================== */

  function updateForm(
    field: keyof SupplierForm,
    value: string
  ) {
    if (locked) return;

    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setError("");
  }

  /* ======================================
     RESET FORM
  ====================================== */

  function resetForm() {
    setForm({
      ...initialForm,
    });

    setError("");

    setUncertain(false);

    setCompleted(null);
  }

  /* ======================================
     CLOSE DIALOG
  ====================================== */

  function closeDialog() {
    if (
      savingRef.current ||
      busy ||
      uncertain
    ) {
      return;
    }

    resetForm();

    onClose();
  }

  /* ======================================
     VALIDATE FORM
  ====================================== */

  function createPayload():
    CreateSupplierRequest | null {

    const name = form.name.trim();

    const supplierCode =
      form.supplierCode.trim();

    const phone = form.phone.trim();

    const address = form.address.trim();

    /* SUPPLIER NAME */

    if (!name) {
      setError(
        "ရောင်းသွင်းသူ သို့မဟုတ် ဆိုင်အမည် ထည့်သွင်းပါ။"
      );

      nameRef.current?.focus();

      return null;
    }

    if (name.length > 120) {
      setError(
        "ဆိုင်အမည် စာလုံး ၁၂၀ ထက် မကျော်ရပါ။"
      );

      return null;
    }

    /* SUPPLIER CODE */

    if (!supplierCode) {
      setError(
        "Supplier Code ထည့်သွင်းပါ။"
      );

      return null;
    }

    if (supplierCode.length > 50) {
      setError(
        "Supplier Code စာလုံး ၅၀ ထက် မကျော်ရပါ။"
      );

      return null;
    }

    /* PHONE */

    if (
      phone &&
      (
        phone.length > 40 ||
        !/^[0-9၀-၉+()\-\s]+$/.test(phone)
      )
    ) {
      setError(
        "ဖုန်းနံပါတ်ကို ပြန်လည်စစ်ဆေးပါ။"
      );

      return null;
    }

    /* ADDRESS */

    if (address.length > 500) {
      setError(
        "လိပ်စာ စာလုံး ၅၀၀ ထက် မကျော်ရပါ။"
      );

      return null;
    }

    return {
      name,

      supplierCode,

      phone,

      address,

      status: "ACTIVE",
    };
  }

  /* ======================================
     SAVE SUPPLIER
  ====================================== */

  async function saveSupplier(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      savingRef.current ||
      locked
    ) {
      return;
    }

    setError("");

    const payload = createPayload();

    if (!payload) return;

    savingRef.current = true;

    setBusy(true);

    let created: Supplier | null = null;

    try {

      /* ==================================
         CHECK EXISTING SUPPLIER CODE
      ================================== */

      const existingResponse =
        await api<unknown>(
          "suppliers?" +
            new URLSearchParams({
              page: "0",
              size: "100",
              search: payload.supplierCode,
            }).toString()
        );

      const root =
        asObject(existingResponse);

      const source =
        asObject(root?.data) ??
        root;

      const existingRows =
        Array.isArray(existingResponse)
          ? existingResponse
          : source?.content;

      if (!Array.isArray(existingRows)) {
        setError(
          "Supplier စာရင်း စစ်ဆေး၍ မရပါ။"
        );

        return;
      }

      const duplicate =
        existingRows
          .map(readSupplier)
          .find((supplier) =>
            supplier?.supplierCode
              ?.trim()
              .toLowerCase() ===
            payload.supplierCode.toLowerCase()
          );

      if (duplicate) {
        setError(
          "ဒီ Supplier Code ကို အသုံးပြုပြီးဖြစ်ပါသည်။ မူလ Supplier ကို ရွေးချယ်ပါ သို့မဟုတ် Code ပြောင်းပါ။"
        );

        return;
      }

      /* ==================================
         CREATE SUPPLIER API
      ================================== */

      try {
        const response =
          await api<unknown>(
            "suppliers",
            payload
          );

        const supplier =
          readSupplier(response);

        if (!supplier) {
          throw new PurchaseError(
            "Supplier သိမ်းဆည်းမှုကို အတည်မပြုနိုင်ပါ။",
            true,
            502
          );
        }

        created = supplier;

        setCompleted(supplier);

        setUncertain(false);

      } catch (err) {
        const unknown =
          !(err instanceof PurchaseError) ||
          err.uncertain;

        setUncertain(unknown);

        setError(
          err instanceof Error
            ? err.message
            : "Supplier သိမ်း၍ မရပါ။"
        );
      }

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Supplier စာရင်း စစ်ဆေး၍ မရပါ။"
      );

    } finally {
      savingRef.current = false;

      setBusy(false);
    }

    /* ====================================
       RETURN CREATED SUPPLIER TO PARENT
    ==================================== */

    if (created) {
      onCreated(created);

      resetForm();

      onClose();
    }
  }

  /* ======================================
     RECOVER UNCERTAIN SUPPLIER

     GET only. Never duplicate POST blindly.
  ====================================== */

  async function checkExistingSupplier() {
    if (savingRef.current || busy) {
      return;
    }

    savingRef.current = true;

    setBusy(true);

    setError("");

    let recovered: Supplier | null = null;

    try {
      const response =
        await api<unknown>(
          "suppliers?" +
            new URLSearchParams({
              page: "0",
              size: "100",
              search: form.supplierCode.trim(),
            }).toString()
        );

      const root = asObject(response);

      const source =
        asObject(root?.data) ??
        root;

      const rows =
        Array.isArray(response)
          ? response
          : source?.content;

      if (!Array.isArray(rows)) {
        throw new Error(
          "Supplier Response မမှန်ပါ။"
        );
      }

      const matches = rows
        .map(readSupplier)
        .filter(
          (supplier): supplier is SupplierWithAddress =>
            supplier !== null &&
            supplier.supplierCode
              ?.trim()
              .toLowerCase() ===
            form.supplierCode
              .trim()
              .toLowerCase()
        );

      if (
        matches.length === 1 &&
        matches[0].name.trim() ===
          form.name.trim() &&
        (matches[0].phone ?? "") ===
          form.phone.trim() &&
        (matches[0].address ?? "") ===
          form.address.trim() &&
        (
          matches[0].status === undefined ||
          matches[0].status === "ACTIVE"
        )
      ) {
        recovered = matches[0];

        setCompleted(recovered);

        setUncertain(false);

      } else {
        setError(
          "Supplier သိမ်းဆည်းမှုကို အတည်မပြုနိုင်သေးပါ။ Supplier Management မှာ စစ်ဆေးပါ။ Request အသစ် ထပ်မပို့ပါနှင့်။"
        );
      }

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Supplier အခြေအနေ စစ်ဆေး၍ မရပါ။"
      );

    } finally {
      savingRef.current = false;

      setBusy(false);
    }

    if (recovered) {
      onCreated(recovered);

      resetForm();

      onClose();
    }
  }

  /* ======================================
     RENDER
  ====================================== */

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="supplier-dialog-title"

      onCancel={(event) => {
        event.preventDefault();

        closeDialog();
      }}

      className={`
        fixed inset-0 m-auto

        w-[calc(100%-16px)]
        max-w-md min-w-0

        max-h-[var(--supplier-dialog-height,calc(100dvh-16px))]

        overflow-hidden
        rounded-2xl border-0
        bg-white p-0

        text-neutral-950
        shadow-2xl

        backdrop:bg-black/60
        backdrop:backdrop-blur-sm

        sm:w-[calc(100%-32px)]
        sm:max-w-lg

        md:max-w-2xl

        dark:bg-neutral-900
        dark:text-neutral-50
       ${horizon ? "border border-[#a7bad8]! bg-[#e5efff]! text-[#101e37]! dark:border-[#40536f]! dark:bg-[#0f1d30]! dark:text-[#f0f4fc]! [&_header]:border-[#a7bad8]! [&_footer]:border-[#a7bad8]! [&_footer]:bg-[#e5efff]! dark:[&_header]:border-[#40536f]! dark:[&_footer]:border-[#40536f]! dark:[&_footer]:bg-[#0f1d30]! [&_h2]:font-[Georgia,serif] [&_input]:border-[#a7bad8]! [&_textarea]:border-[#a7bad8]! [&_input]:bg-[#edf3ff]! [&_textarea]:bg-[#edf3ff]! dark:[&_input]:border-[#40536f]! dark:[&_textarea]:border-[#40536f]! dark:[&_input]:bg-[#142237]! dark:[&_textarea]:bg-[#142237]! dark:[&_p]:text-slate-200" : ""}
      `}
    >

      <form
        onSubmit={saveSupplier}

        className="
          flex min-h-0 w-full

          max-h-[var(--supplier-dialog-height,calc(100dvh-16px))]

          flex-col overflow-hidden
        "
      >

        {/* =================================
            FIXED HEADER
        ================================= */}

        <header
          className="
            flex shrink-0
            items-center justify-between
            gap-3

            border-b border-neutral-200

            px-3 py-3
            md:px-5 md:py-4

            dark:border-white/10
          "
        >

          <div className="flex min-w-0 items-center gap-3">

            <div
              className="
                grid size-12 shrink-0
                place-items-center
                rounded-xl

                bg-blue-500/10
                text-blue-600

                md:size-14

                dark:text-blue-400
              "
            >
              <Truck size={26} />
            </div>

            <div className="min-w-0">
              <h2
                id="supplier-dialog-title"

                className="
                  text-base font-bold
                  md:text-xl
                "
              >
                New Supplier
              </h2>

              <p
                className="
                  mt-1 text-xs
                  text-neutral-500
                "
              >
                Binhlaig Shop · ရောင်းသွင်းသူအသစ်
              </p>
            </div>

          </div>

          <button
            type="button"

            disabled={
              busy || uncertain
            }

            onClick={closeDialog}

            aria-label="Close supplier dialog"

            className="
              grid size-11 shrink-0
              place-items-center

              touch-manipulation
              rounded-xl

              bg-neutral-100

              hover:bg-neutral-200
              disabled:opacity-40

              dark:bg-white/10
              dark:hover:bg-white/15
            "
          >
            <X size={22} />
          </button>

        </header>

        {/* =================================
            SCROLLABLE BODY
        ================================= */}

        <div
          className="
            min-h-0 flex-1
            space-y-4

            overflow-y-auto
            overscroll-contain

            p-3 sm:p-4 md:p-5
          "
        >

          <ErrorBox message={error} />

          {/* =================================
              UNCERTAIN REQUEST WARNING
          ================================= */}

          {uncertain && (
            <div
              role="alert"

              className="
                flex items-start gap-3

                rounded-xl
                bg-amber-500/10

                p-3
                text-amber-700

                dark:text-amber-300
              "
            >
              <AlertTriangle
                className="size-5 shrink-0"
              />

              <div className="space-y-2">

                <p className="text-sm font-semibold">
                  Supplier အခြေအနေ မသေချာပါ။
                </p>

                <p className="text-xs leading-relaxed">
                  Supplier အသစ် ထပ်မသိမ်းပါနှင့်။
                  မူလ Supplier Code ဖြင့်
                  သိမ်းဆည်းပြီးခြင်း ရှိမရှိ
                  စစ်ဆေးပါ။
                </p>

                <p className="text-xs font-mono">
                  Code: {form.supplierCode}
                </p>

                <a
                  href="/dashboard/suppliers"
                  target="_blank"
                  rel="noopener noreferrer"

                  className="
                    text-xs font-medium
                    text-blue-600 underline
                    dark:text-blue-400
                  "
                >
                  Supplier Management ဖွင့်ရန်
                </a>

              </div>
            </div>
          )}

          {/* =================================
              SUPPLIER NAME
          ================================= */}

          <label className="block space-y-2">

            <span className="text-sm font-medium">
              ရောင်းသွင်းသူ / ဆိုင်အမည်

              <span className="ml-1 text-red-500">
                *
              </span>
            </span>

            <div className="relative">

              <UserRound
                size={19}

                className="
                  pointer-events-none
                  absolute left-3 top-1/2

                  -translate-y-1/2
                  text-neutral-400
                "
              />

              <input
                ref={nameRef}

                type="text"

                value={form.name}

                disabled={locked}

                required

                maxLength={120}

                autoComplete="organization"

                placeholder="ဥပမာ - မြို့မ ဆန်ပွဲရုံ"

                onChange={(event) => {
                  updateForm(
                    "name",
                    event.target.value
                  );
                }}

                className={`
                  ${input}

                  min-h-12
                  pl-10 text-base

                  md:min-h-14
                `}
              />

            </div>

          </label>

          {/* =================================
              SUPPLIER CODE & PHONE
          ================================= */}

          <div
            className="
              grid min-w-0
              grid-cols-1 gap-4

              sm:grid-cols-2
            "
          >

            {/* SUPPLIER CODE */}

            <label className="min-w-0 space-y-2">

              <span className="text-sm font-medium">
                Supplier Code

                <span className="ml-1 text-red-500">
                  *
                </span>
              </span>

              <div className="relative">

                <Hash
                  size={18}

                  className="
                    pointer-events-none
                    absolute left-3 top-1/2

                    -translate-y-1/2
                    text-neutral-400
                  "
                />

                <input
                  type="text"

                  required

                  autoComplete="off"

                  value={form.supplierCode}

                  disabled={locked}

                  maxLength={50}

                  placeholder="SUP-001"

                  onChange={(event) => {
                    updateForm(
                      "supplierCode",
                      event.target.value
                    );
                  }}

                  className={`
                    ${input}

                    min-h-12
                    pl-10 text-base

                    md:min-h-14
                  `}
                />

              </div>

              <span
                className="
                  block text-[11px]
                  text-neutral-500
                "
              >
                Supplier တစ်ခုစီအတွက် Code မတူရပါ။
              </span>

            </label>

            {/* PHONE NUMBER */}

            <label className="min-w-0 space-y-2">

              <span className="text-sm font-medium">
                ဖုန်းနံပါတ်
              </span>

              <div className="relative">

                <Phone
                  size={18}

                  className="
                    pointer-events-none
                    absolute left-3 top-1/2

                    -translate-y-1/2
                    text-neutral-400
                  "
                />

                <input
                  type="tel"

                  inputMode="tel"

                  value={form.phone}

                  disabled={locked}

                  autoComplete="tel"

                  maxLength={40}

                  placeholder="09xxxxxxxxx"

                  onChange={(event) => {
                    updateForm(
                      "phone",
                      event.target.value
                    );
                  }}

                  className={`
                    ${input}

                    min-h-12
                    pl-10 text-base

                    md:min-h-14
                  `}
                />

              </div>

              <span className="text-[11px] text-neutral-500">
                Optional
              </span>

            </label>

          </div>

          {/* =================================
              ADDRESS
          ================================= */}

          <label className="block space-y-2">

            <span className="text-sm font-medium">
              ဆိုင်လိပ်စာ
            </span>

            <div className="relative">

              <MapPin
                size={19}

                className="
                  pointer-events-none
                  absolute left-3 top-3
                  text-neutral-400
                "
              />

              <textarea
                rows={3}

                value={form.address}

                disabled={locked}

                maxLength={500}

                autoComplete="street-address"

                placeholder="ဆိုင်လိပ်စာ ထည့်သွင်းရန်"

                onChange={(event) => {
                  updateForm(
                    "address",
                    event.target.value
                  );
                }}

                className={`
                  ${input}

                  min-h-24
                  resize-y pl-10 pt-3
                  text-base
                `}
              />

            </div>

          </label>

          {/* =================================
              NEW SUPPLIER INFORMATION
          ================================= */}

          <div
            className="
              flex items-center
              justify-between gap-3

              rounded-xl
              bg-blue-500/5

              p-3

              dark:bg-blue-500/10
            "
          >

            <div className="flex items-center gap-2">

              <CheckCircle2
                size={19}
                className="text-emerald-500"
              />

              <div>

                <p className="text-xs font-semibold">
                  Supplier အသစ်
                </p>

                <p className="mt-1 text-[10px] text-neutral-500">
                  သိမ်းပြီးပါက Purchase Page တွင်
                  ရွေးချယ်နိုင်ပါမည်။
                </p>

              </div>

            </div>

            <span
              className="
                shrink-0 rounded-lg
                bg-blue-500/10

                px-3 py-1.5

                text-[10px] font-semibold
                text-blue-600

                dark:text-blue-400
              "
            >
              NEW
            </span>

          </div>

        </div>

        {/* =================================
            FIXED FOOTER
        ================================= */}

        <footer
          className="
            grid shrink-0

            grid-cols-[1fr_2fr]
            gap-3

            border-t border-neutral-200

            bg-white
            px-3 pt-3

            pb-[max(12px,env(safe-area-inset-bottom))]

            md:px-5

            dark:border-white/10
            dark:bg-neutral-900
          "
        >

          {/* CANCEL BUTTON */}

          <button
            type="button"

            disabled={
              busy || uncertain
            }

            onClick={closeDialog}

            className={`
              ${button}

              min-h-12

              touch-manipulation

              md:min-h-14
            `}
          >
            <X size={18} />

            ပယ်ဖျက်မည်
          </button>

          {/* SAVE / CHECK BUTTON */}

          {uncertain ? (
            <button
              type="button"

              disabled={busy}

              onClick={() => {
                void checkExistingSupplier();
              }}

              className={`
                ${primary}

                min-h-12
                touch-manipulation

                md:min-h-14
              `}
            >

              {busy ? (
                <Loader2
                  className="size-5 animate-spin"
                />
              ) : (
                <CheckCircle2 size={20} />
              )}

              Supplier အခြေအနေ စစ်ဆေးမည်

            </button>
          ) : (
            <button
              type="submit"

              disabled={
                locked ||
                !form.name.trim() ||
                !form.supplierCode.trim()
              }

              className={`
                ${primary}

                min-h-12
                touch-manipulation

                md:min-h-14

                shadow-lg
                shadow-blue-600/10
              `}
            >

              {busy ? (
                <Loader2
                  className="size-5 animate-spin"
                />
              ) : (
                <Save size={20} />
              )}

              {busy
                ? "Saving..."
                : "Supplier သိမ်းမည်"}

            </button>
          )}

        </footer>

      </form>

    </dialog>
  );
}