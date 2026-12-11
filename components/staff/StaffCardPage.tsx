"use client";

import {
  useState,
  useRef,
  useMemo,
} from "react";

import Link from "next/link";

import {
  Printer,
  X,
  ArrowLeft,
  Image,
  ContactRound,
  Loader2,
  AlertCircle,
} from "lucide-react";

import StaffIdentityCard, {
  type StaffCardData,
  type CardDesign,
} from "./StaffIdentityCard";

type Props = {
  initialStaff: StaffCardData[];
  initialStaffId?: string;
};

/* ========================================
   STAFF CARD PAGE
======================================== */

export default function StaffCardPage({
  initialStaff,
  initialStaffId = "",
}: Props) {
  const cardRef =
    useRef<HTMLDivElement>(null);

  const printingRef = useRef(false);

  const [selectedId, setSelectedId] =
    useState(
      initialStaffId ||
        String(initialStaff[0]?.staffId || "")
    );

  const [design, setDesign] =
    useState<CardDesign>("photo");

  const [printing, setPrinting] =
    useState(false);

  const [printError, setPrintError] =
    useState("");

  /* ======================================
     SELECTED STAFF
  ====================================== */

  const member = useMemo(
    () =>
      initialStaff.find(
        (staff) =>
          String(staff.staffId) ===
          selectedId
      ) || null,
    [initialStaff, selectedId]
  );

  /* ======================================
     PRINT CARD
  ====================================== */

  async function printCard() {
    if (
      !cardRef.current ||
      !member ||
      printingRef.current
    ) {
      return;
    }

    setPrintError("");

    const barcode =
      cardRef.current.querySelector<SVGSVGElement>(
        "[data-staff-barcode]"
      );

    if (
      !barcode ||
      barcode.dataset.ready !== "true"
    ) {
      setPrintError(
        "Barcode Generate လုပ်၍ မရသေးပါ။"
      );

      return;
    }

    const popup = window.open(
      "",
      "_blank",
      "width=720,height=600"
    );

    if (!popup) {
      setPrintError(
        "Print Window ဖွင့်၍ မရပါ။ Browser Pop-ups ကို Allow လုပ်ပေးပါ။"
      );

      return;
    }

    printingRef.current = true;

    setPrinting(true);

    try {
      popup.opener = null;

      const doc = popup.document;

      doc.open();

      doc.write(`
        <!doctype html>
        <html lang="my">
          <head>
            <meta charset="utf-8">

            <title>Binhlaig Staff Member Card</title>

            <style>
              @page {
                size: A4;
                margin: 12mm;
              }

              * {
                box-sizing: border-box;
              }

              body {
                margin: 0;
                padding: 0;
                background: white;
                color: black;
                font-family: Arial, sans-serif;
              }

              .staff-member-card {
                margin: 0 !important;
                break-inside: avoid;
                page-break-inside: avoid;
                print-color-adjust: exact;
                -webkit-print-color-adjust: exact;
              }

              img {
                display: block;
              }

              svg {
                max-width: 100%;
              }
            </style>
          </head>

          <body></body>
        </html>
      `);

      doc.close();

      const card =
        cardRef.current.querySelector<HTMLElement>(
          "[data-staff-card]"
        );

      if (!card) {
        throw new Error(
          "Staff Card မတွေ့ပါ။"
        );
      }

      const clone = doc.importNode(
        card,
        true
      );

      const originals =
        card.querySelectorAll("img");

      clone
        .querySelectorAll("img")
        .forEach((image, index) => {
          const original =
            originals[index];

          if (original) {
            image.src =
              original.currentSrc ||
              original.src;
          }
        });

      doc.body.appendChild(clone);

      // Wait until all card photos are loaded.
      await Promise.all(
        Array.from(
          doc.images,
          (image) => image.decode()
        )
      );

      await doc.fonts.ready;

      if (popup.closed) return;

      popup.addEventListener(
        "afterprint",
        () => popup.close(),
        { once: true }
      );

      popup.focus();

      popup.print();
    } catch (error) {
      console.error(
        "[Staff Card Print Error]",
        error
      );

      if (!popup.closed) {
        popup.close();
      }

      setPrintError(
        "Staff Card Print ထုတ်၍ မရပါ။ ပြန်ကြိုးစားပေးပါ။"
      );
    } finally {
      printingRef.current = false;

      setPrinting(false);
    }
  }

  /* ======================================
     RENDER
  ====================================== */

  return (
    <main className="w-full min-w-0">
      {/* Back Button */}
      <Link
        href="/dashboard/staff"
        className="
          inline-flex min-h-10
          items-center gap-2
          rounded-xl bg-neutral-500/10
          px-4 text-sm font-medium
        "
      >
        <ArrowLeft size={17} />

        Staff Page
      </Link>

      <div
        className="
          flex min-h-[70dvh]
          items-center justify-center
          p-3 sm:p-5
        "
      >
        <section
          className="
            w-full max-w-lg
            space-y-4 rounded-3xl
            bg-white p-4
            ring-1 ring-black/5
            dark:bg-neutral-900
            dark:ring-white/10
            sm:p-6
          "
        >
          {/* Header */}
          <header
            className="
              flex items-center
              justify-between gap-3
            "
          >
            <div>
              <h1 className="text-lg font-bold">
                Staff Member Card
              </h1>

              <p className="text-xs text-neutral-500">
                Binhlaig Shop
              </p>
            </div>

            <Link
              href="/dashboard/staff"
              aria-label="Close Staff Card"
              className="
                grid size-10
                place-items-center
                rounded-xl
                bg-neutral-500/10
              "
            >
              <X size={20} />
            </Link>
          </header>

          {/* Staff Selection */}
          <div className="space-y-2">
            <label
              htmlFor="staff-select"
              className="text-sm font-semibold"
            >
              Select Staff
            </label>

            <select
              id="staff-select"
              value={selectedId}
              disabled={printing}
              onChange={(event) => {
                setSelectedId(
                  event.target.value
                );

                setPrintError("");
              }}
              className="
                h-12 w-full
                rounded-xl border
                border-neutral-200
                bg-neutral-50 px-3
                text-sm outline-none
                focus:border-amber-500
                dark:border-white/10
                dark:bg-neutral-950
              "
            >
              <option value="">
                Select Staff Member
              </option>

              {initialStaff.map((staff) => (
                <option
                  key={staff.id}
                  value={String(staff.staffId)}
                >
                  {staff.staffId}
                  {" — "}
                  {staff.fullName}
                </option>
              ))}
            </select>
          </div>

          {/* Design Selection */}
          <div className="grid grid-cols-2 gap-3">
            {(
              ["photo", "no-photo"] as const
            ).map((option) => {
              const selected =
                design === option;

              const Icon =
                option === "photo"
                  ? Image
                  : ContactRound;

              return (
                <button
                  key={option}
                  type="button"
                  disabled={printing}
                  aria-pressed={selected}
                  onClick={() => {
                    setDesign(option);

                    setPrintError("");
                  }}
                  className={`
                    min-h-24 space-y-2
                    rounded-2xl border-2
                    p-3 text-left
                    transition-colors
                    ${
                      selected
                        ? "border-amber-500 bg-amber-500/10"
                        : "border-neutral-200 dark:border-white/10"
                    }
                  `}
                >
                  <Icon
                    size={21}
                    className={
                      selected
                        ? "text-amber-600"
                        : "text-neutral-500"
                    }
                  />

                  <span className="block text-sm font-bold">
                    {option === "photo"
                      ? "Design 1 · ဓာတ်ပုံပါ"
                      : "Design 2 · ဓာတ်ပုံမပါ"}
                  </span>

                  <span className="block text-xs text-neutral-500">
                    {option === "photo"
                      ? "Photo + Staff Information"
                      : "Name + Staff Information"}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Card Preview */}
          {member ? (
            <div
              className="
                overflow-x-auto
                rounded-xl bg-slate-100
                p-3 sm:p-5
                dark:bg-neutral-950
              "
            >
              <div
                ref={cardRef}
                className="min-w-max"
              >
                <StaffIdentityCard
                  staff={member}
                  design={design}
                />
              </div>
            </div>
          ) : (
            <div
              className="
                flex min-h-52
                flex-col items-center
                justify-center gap-3
                rounded-xl bg-neutral-500/5
              "
            >
              <ContactRound
                size={38}
                className="text-neutral-400"
              />

              <p className="text-sm text-neutral-500">
                Staff Member ရွေးချယ်ပါ။
              </p>
            </div>
          )}

          {/* Missing Photo Warning */}
          {member &&
            design === "photo" &&
            !member.imageUrl && (
              <p
                className="
                  rounded-lg bg-amber-500/10
                  p-3 text-xs leading-relaxed
                  text-amber-600
                "
              >
                ဒီဝန်ထမ်းမှာ ဓာတ်ပုံမရှိသေးပါ။
                နာမည်အတိုကောက်ကို ဖော်ပြပေးပါမယ်။
                ဓာတ်ပုံမပါချင်ရင် Design 2 ကို
                ရွေးချယ်ပါ။
              </p>
            )}

          {/* Print Information */}
          <div className="space-y-2 text-xs leading-relaxed text-neutral-500">
            <p>
              Card Size: 85.6 × 54 mm
            </p>

            <p>
              Print Scale ကို 100% / Actual Size
              ရွေးချယ်ပြီး Headers / Footers
              ပိတ်ပေးပါ။
            </p>

            <p>
              Barcode မှာ Staff ID အစစ်ပါဝင်ပြီး
              POS Lock Screen မှာ Scan ဖတ်နိုင်ပါသည်။
            </p>
          </div>

          {/* Print Error */}
          {printError && (
            <div
              role="alert"
              className="
                flex items-start gap-2
                rounded-xl bg-red-500/10
                p-3 text-sm text-red-500
              "
            >
              <AlertCircle
                size={18}
                className="shrink-0"
              />

              {printError}
            </div>
          )}

          {/* Print Button */}
          <button
            type="button"
            disabled={!member || printing}
            onClick={() => {
              void printCard();
            }}
            className="
              flex min-h-12 w-full
              touch-manipulation
              items-center justify-center
              gap-2 rounded-xl
              bg-amber-600 px-4
              font-bold text-white
              hover:bg-amber-700
              active:scale-[0.98]
              disabled:opacity-40
            "
          >
            {printing ? (
              <Loader2
                size={21}
                className="animate-spin"
              />
            ) : (
              <Printer size={21} />
            )}

            {printing
              ? "Preparing..."
              : design === "photo"
                ? "Print · ဓာတ်ပုံပါ"
                : "Print · ဓာတ်ပုံမပါ"}
          </button>
        </section>
      </div>
    </main>
  );
}