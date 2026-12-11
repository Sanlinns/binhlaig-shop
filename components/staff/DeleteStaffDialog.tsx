"use client";

import {
  useEffect,
  useRef,
} from "react";

import {
  Trash2,
  X,
  Loader2,
  AlertTriangle,
} from "lucide-react";

import type {
  Staff,
} from "@/lib/staff/types";

import StaffAvatar from "./StaffAvatar";

/* ========================================
   TYPES
======================================== */

type Props = {
  staff: Staff;
  busy: boolean;
  error?: string;
  uncertain?: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
};

/* ========================================
   DELETE STAFF DIALOG
======================================== */

export default function DeleteStaffDialog({
  staff,
  busy,
  error = "",
  uncertain = false,
  onClose,
  onConfirm,
}: Props) {
  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const cancelRef =
    useRef<HTMLButtonElement>(null);

  /* ======================================
     OPEN DIALOG
  ====================================== */

  useEffect(() => {
    const dialog =
      dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    cancelRef.current?.focus();

    return () => {
      if (dialog?.open) {
        dialog.close();
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="delete-staff-title"
      aria-describedby="delete-staff-description"
      onCancel={(event) => {
        event.preventDefault();

        if (!busy) {
          onClose();
        }
      }}
      className="
        fixed inset-0 m-auto
        w-[94vw] max-w-md
        max-h-[90dvh]
        overflow-y-auto
        rounded-2xl
        bg-white p-0
        text-neutral-950
        shadow-2xl
        backdrop:bg-black/50
        backdrop:backdrop-blur-sm
        dark:bg-neutral-900
        dark:text-neutral-50
      "
    >
      {/* =================================
          HEADER
      ================================= */}

      <header
        className="
          flex items-center
          justify-between
          border-b border-neutral-500/10
          px-4 py-3
        "
      >
        <h2
          id="delete-staff-title"
          className="
            flex items-center gap-2
            text-sm font-semibold
            text-red-500
          "
        >
          <Trash2 size={18} />

          Delete Staff
        </h2>

        <button
          type="button"
          disabled={busy}
          onClick={onClose}
          aria-label="Close"
          className="
            grid size-9 place-items-center
            rounded-lg
            hover:bg-neutral-500/10
            disabled:opacity-40
          "
        >
          <X size={18} />
        </button>
      </header>

      {/* =================================
          CONTENT
      ================================= */}

      <div className="space-y-4 p-5">

        <div
          className="
            mx-auto flex size-16
            items-center justify-center
            rounded-full bg-red-500/10
            text-red-500
          "
        >
          <Trash2 size={28} />
        </div>

        <div className="space-y-2 text-center">
          <h3 className="text-base font-bold">
            ဝန်ထမ်းကို ဖျက်သိမ်းမည်
          </h3>

          <p
            id="delete-staff-description"
            className="
              text-xs leading-relaxed
              text-neutral-500
            "
          >
            အောက်ပါဝန်ထမ်းကို ဖျက်သိမ်းရန်
            သေချာပါသလား။
          </p>
        </div>

        {/* =================================
            STAFF PROFILE
        ================================= */}

        <section
          className="
            flex items-center gap-4
            rounded-xl
            bg-neutral-500/5 p-4
          "
        >
          <StaffAvatar
            key={`${staff.id}:${staff.imageUrl ?? ""}`}
            name={staff.fullName}
            imageUrl={staff.imageUrl}
            size={64}
            className="shadow-sm"
          />

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">
              {staff.fullName}
            </p>

            <p className="mt-1 text-xs text-blue-500">
              Staff ID: {staff.staffId ?? "—"}
            </p>

            <div className="mt-2 flex flex-wrap gap-2">
              <span
                className="
                  rounded-md bg-blue-500/10
                  px-2 py-1 text-[10px]
                  text-blue-500
                "
              >
                {staff.role || "STAFF"}
              </span>

              <span
                className="
                  rounded-md bg-neutral-500/10
                  px-2 py-1 text-[10px]
                  text-neutral-500
                "
              >
                {staff.branch || "Main Branch"}
              </span>
            </div>
          </div>
        </section>

        {/* =================================
            WARNING
        ================================= */}

        <div
          className="
            flex items-start gap-3
            rounded-xl
            bg-amber-500/10 p-3
            text-amber-600
            dark:text-amber-400
          "
        >
          <AlertTriangle
            size={19}
            className="shrink-0"
          />

          <p className="text-xs leading-relaxed">
            ဖျက်သိမ်းပြီးနောက် ဤဝန်ထမ်း၏
            POS အသုံးပြုခွင့်ကို ပိတ်သိမ်းရပါမည်။
          </p>
        </div>

        {/* =================================
            ERROR
        ================================= */}

        {error && (
          <div
            role="alert"
            className="
              whitespace-pre-wrap
              rounded-xl bg-red-500/10
              p-3 text-xs leading-relaxed
              text-red-500
            "
          >
            {error}
          </div>
        )}

        {uncertain && (
          <p className="text-xs text-amber-600">
            Dialog ကိုပိတ်ပြီး Staff List ကို
            Refresh လုပ်ပါ။
          </p>
        )}
      </div>

      {/* =================================
          FOOTER
      ================================= */}

      <footer
        className="
          grid grid-cols-2 gap-3
          border-t border-neutral-500/10
          p-4
        "
      >
        <button
          ref={cancelRef}
          type="button"
          disabled={busy}
          onClick={onClose}
          className="
            flex min-h-11
            items-center justify-center
            rounded-xl bg-neutral-500/10
            text-sm font-semibold
            hover:bg-neutral-500/20
            disabled:opacity-40
          "
        >
          {uncertain ? "Close" : "Cancel"}
        </button>

        <button
          type="button"
          disabled={busy || uncertain}
          onClick={() => {
            void onConfirm();
          }}
          className="
            flex min-h-11
            touch-manipulation
            items-center justify-center
            gap-2 rounded-xl
            bg-red-600 px-3
            text-sm font-semibold
            text-white
            hover:bg-red-700
            disabled:opacity-40
          "
        >
          {busy ? (
            <Loader2
              size={17}
              className="animate-spin"
            />
          ) : (
            <Trash2 size={17} />
          )}

          {busy
            ? "Deleting..."
            : "Delete Staff"}
        </button>
      </footer>
    </dialog>
  );
}