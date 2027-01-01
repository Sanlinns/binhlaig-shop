"use client";

import {
  useState,
  useRef,
  useMemo,
} from "react";

import Link from "next/link";

import {
  Printer,
  ArrowLeft,
  Image,
  ContactRound,
  Loader2,
  AlertCircle,
  Check,
  ScanBarcode,
  CreditCard,
  Ruler,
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

  const panel = "min-w-0 rounded-2xl bl-surface-frame p-4 sm:p-5";
  const control = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-bl-blue disabled:opacity-50";
  const roleLabel = (role: string|null) => {
    const value=role?.trim().toUpperCase()||"UNKNOWN";
    return ({OWNER:"ဆိုင်ပိုင်ရှင်",ADMIN:"စီမံခန့်ခွဲသူ",MANAGER:"မန်နေဂျာ",CASHIER:"ငွေရှင်းဝန်ထမ်း",STAFF:"ဝန်ထမ်း",STOCK:"ကုန်လက်ကျန်ဝန်ထမ်း",KITCHEN:"မီးဖိုချောင်ဝန်ထမ်း",UNKNOWN:"မသတ်မှတ်ရသေး"} as Record<string,string>)[value]??role??"—";
  };

  return <div lang="my" className="mx-auto flex w-full min-w-0 max-w-[1440px] flex-col gap-4 text-bl-ink sm:gap-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <Link href="/dashboard/staff" aria-label="ဝန်ထမ်းစာရင်းသို့ ပြန်သွားရန်" className="grid size-11 shrink-0 place-items-center rounded-xl bl-field text-bl-ink hover:bg-bl-accent focus-visible:outline-2 focus-visible:outline-bl-blue"><ArrowLeft size={21}/></Link>
        <div className="min-w-0">
          <h1 className="text-[clamp(1.5rem,2.6vw,2.4rem)] font-bold leading-relaxed tracking-tight">ဝန်ထမ်းကတ် ထုတ်ရန်</h1>
          <p className="mt-1 text-sm text-bl-muted">ဝန်ထမ်း {initialStaff.length.toLocaleString("en-US")} ဦး · ကတ်ပုံနှိပ်နိုင်</p>
        </div>
      </div>
      <button type="button" disabled={!member||printing} onClick={()=>{void printCard();}} className={control+" bl-action hover:brightness-95 touch-manipulation"}>
        {printing?<Loader2 size={20} className="motion-safe:animate-spin"/>:<Printer size={19}/>}
        {printing?"ပြင်ဆင်နေပါသည်…":"ကတ်ပုံနှိပ်ရန်"}
      </button>
    </header>

    {printError&&<div role="alert" className="flex items-start gap-2 rounded-xl border border-bl-border bg-bl-danger/10 p-3 text-sm text-bl-danger">
      <AlertCircle size={19} className="shrink-0"/><span className="min-w-0 break-words">{printError}</span>
    </div>}

    <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <div className="min-w-0 space-y-4">
        <section className={panel}>
          <header className="mb-4 flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bl-selected text-bl-blue"><ContactRound size={21}/></span>
            <h2 className="font-semibold">ဝန်ထမ်း ရွေးချယ်ရန်</h2>
          </header>
          <label htmlFor="staff-select" className="mb-1.5 block text-xs font-medium text-bl-muted">ဝန်ထမ်းအမည် / ID</label>
          <select id="staff-select" value={selectedId} disabled={printing||!initialStaff.length}
            onChange={event=>{setSelectedId(event.target.value);setPrintError("");}}
            className="min-h-12 w-full min-w-0 rounded-xl bl-field px-3 text-sm focus-visible:outline-2 focus-visible:outline-bl-blue disabled:opacity-60">
            <option value="">ဝန်ထမ်း ရွေးချယ်ပါ</option>
            {initialStaff.map(staff=><option key={staff.id} value={String(staff.staffId)}>{staff.staffId} — {staff.fullName}</option>)}
          </select>
          {!initialStaff.length&&<p role="status" className="mt-3 rounded-xl bl-field p-3 text-sm text-bl-muted">ကတ်ပုံနှိပ်နိုင်သော ဝန်ထမ်း မရှိသေးပါ။</p>}
          {member&&<dl className="mt-4 divide-y divide-bl-border rounded-xl bl-field px-3 text-sm">
            {([["ဝန်ထမ်းအမည်",member.fullName],["ဝန်ထမ်း ID",member.staffId],["ရာထူး",roleLabel(member.role)],["ဌာနခွဲ",member.branch||"—"]] as const).map(([label,value])=><div key={label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-2 py-3"><dt className="text-xs text-bl-muted">{label}</dt><dd className="min-w-0 break-words text-right font-medium tabular-nums">{value}</dd></div>)}
          </dl>}
        </section>

        <section className={panel}>
          <header className="mb-4 flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bl-selected text-bl-violet"><CreditCard size={21}/></span>
            <h2 className="font-semibold">ကတ်ပုံစံ ရွေးချယ်ရန်</h2>
          </header>
          <div role="group" aria-label="ကတ်ပုံစံ" className="grid grid-cols-2 gap-3">
            {(["photo","no-photo"] as const).map(option=>{
              const selected=design===option;
              const Icon=option==="photo"?Image:ContactRound;
              return <button key={option} type="button" disabled={printing} aria-pressed={selected} onClick={()=>{setDesign(option);setPrintError("");}}
                className={"relative flex min-h-28 min-w-0 flex-col items-start gap-2 rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-bl-blue disabled:opacity-50 "+(selected?"border-bl-blue bl-selected":"border-bl-border bl-field hover:bg-bl-accent")}>
                <div className="flex w-full items-center justify-between gap-1"><Icon size={22} className={selected?"text-bl-blue":"text-bl-muted"}/>{selected&&<span className="grid size-5 place-items-center rounded-full bg-bl-blue text-white dark:text-bl-canvas"><Check size={13}/></span>}</div>
                <span className="text-sm font-semibold leading-relaxed">{option==="photo"?"ဓာတ်ပုံပါ":"ဓာတ်ပုံမပါ"}</span>
                <span className="text-xs leading-relaxed text-bl-muted">{option==="photo"?"ဓာတ်ပုံနှင့် ဝန်ထမ်းအချက်အလက်":"အမည်နှင့် ဝန်ထမ်းအချက်အလက်"}</span>
              </button>;
            })}
          </div>
          {member&&design==="photo"&&!member.imageUrl&&<p role="status" className="mt-3 rounded-xl border border-bl-border bg-bl-warning/10 p-3 text-xs leading-relaxed text-bl-warning">ဤဝန်ထမ်းတွင် ဓာတ်ပုံ မရှိသေးပါ။ အမည်အတိုကောက်ကို အစားထိုးဖော်ပြပါမည်။ ဓာတ်ပုံမပါသော ကတ်ကိုလည်း ရွေးချယ်နိုင်ပါသည်။</p>}
        </section>
      </div>

      <section className={panel}>
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bl-selected text-bl-blue"><CreditCard size={21}/></span><h2 className="font-semibold">ပုံနှိပ်မည့်ကတ် နမူနာ</h2></div>
          <span className="inline-flex items-center gap-1.5 rounded-lg bl-field px-2.5 py-1.5 text-xs tabular-nums text-bl-muted"><Ruler size={15}/> 85.6 × 54 mm</span>
        </header>

        <div className="mt-4 min-w-0 overflow-x-auto rounded-2xl border border-bl-border bg-bl-canvas/60 p-3 sm:p-5">
          {member?
            <div className="flex min-h-[270px] min-w-max items-center justify-center">
              {/* Keep actual millimetre dimensions. Only the surrounding preview scrolls. */}
              <div ref={cardRef} className="w-max rounded-xl shadow-bl-glass">
                <StaffIdentityCard key={member.id+":"+design} staff={member} design={design}/>
              </div>
            </div>:
            <div className="flex min-h-[270px] flex-col items-center justify-center gap-3 px-3 text-center text-bl-muted">
              <span className="grid size-16 place-items-center rounded-2xl bl-selected text-bl-blue"><ContactRound size={35}/></span>
              <p className="text-sm">ကတ်နမူနာ ကြည့်ရန် ဝန်ထမ်းကို ရွေးချယ်ပါ။</p>
            </div>}
        </div>

        <div className="mt-4 flex items-start gap-3 rounded-xl bl-field p-4">
          <ScanBarcode size={23} className="shrink-0 text-bl-blue"/>
          <div className="min-w-0"><p className="text-sm font-semibold">POS အသုံးပြုရန် Barcode</p><p className="mt-1 text-xs leading-relaxed text-bl-muted">CODE128 barcode တွင် ဝန်ထမ်း ID အစစ် ပါဝင်ပါသည်။ POS Lock Screen ၏ scanner ဖြင့် ဖတ်ရန် အသုံးပြုနိုင်ပါသည်။</p></div>
        </div>
        <dl className="mt-4 divide-y divide-bl-border border-y border-bl-border text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 py-3"><dt className="text-bl-muted">ကတ်အရွယ်အစား</dt><dd className="font-medium tabular-nums">85.6 × 54 mm</dd></div>
          <div className="flex flex-wrap items-center justify-between gap-2 py-3"><dt className="text-bl-muted">စက္ကူအရွယ်အစား</dt><dd className="font-medium">A4</dd></div>
          <div className="flex flex-wrap items-center justify-between gap-2 py-3"><dt className="text-bl-muted">ပုံနှိပ်အချိုး</dt><dd className="font-medium">100% / Actual size</dd></div>
          <div className="flex flex-wrap items-center justify-between gap-2 py-3"><dt className="text-bl-muted">Headers &amp; footers</dt><dd className="font-medium">ပိတ်ထားရန်</dd></div>
        </dl>
        <p className="mt-3 text-xs leading-relaxed text-bl-muted">Light / Dark mode ပြောင်းလဲသော်လည်း ပုံနှိပ်ကတ်၏ အရောင်နှင့် barcode အရွယ်အစား မပြောင်းလဲပါ။</p>
        <button type="button" disabled={!member||printing} onClick={()=>{void printCard();}} className={control+" mt-4 min-h-12 w-full bl-action font-semibold hover:brightness-95 touch-manipulation"}>
          {printing?<Loader2 size={20} className="motion-safe:animate-spin"/>:<Printer size={20}/>}
          {printing?"ပုံနှိပ်ရန် ပြင်ဆင်နေပါသည်…":design==="photo"?"ဓာတ်ပုံပါ ကတ်ပုံနှိပ်ရန်":"ဓာတ်ပုံမပါ ကတ်ပုံနှိပ်ရန်"}
        </button>
      </section>
    </div>
  </div>;
}
