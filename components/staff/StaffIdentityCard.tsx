"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";

import JsBarcode from "jsbarcode";

/* ========================================
   STAFF CARD TYPES
======================================== */

export type StaffCardData = {
  id: number;
  staffId: number;
  fullName: string;
  role: string | null;
  branch: string | null;
  status: string | null;
  imageUrl: string | null;
};

export type CardDesign =
  | "photo"
  | "no-photo";

type Props = {
  staff: StaffCardData;
  design: CardDesign;
};

/* ========================================
   ROLE LABELS
======================================== */

const roleLabels: Record<string, string> = {
  OWNER: "Owner",
  ADMIN: "Admin",
  MANAGER: "Manager",
  CASHIER: "Cashier",
  STAFF: "Staff",
  STOCK: "Stock",
  KITCHEN: "Kitchen",
};

/* ========================================
   CARD CONFIGURATION
======================================== */

const CARD_WIDTH = "85.6mm";
const CARD_HEIGHT = "54mm";

const cardBaseStyle: CSSProperties = {
  width: CARD_WIDTH,
  height: CARD_HEIGHT,

  boxSizing: "border-box",

  border: "0.3mm solid #a3b8d8",
  borderRadius: "3mm",

  color: "#182334",

  padding: "3mm",

  overflow: "hidden",
  flexShrink: 0,

  display: "flex",
  flexDirection: "column",

  fontFamily:
    '"Noto Sans Myanmar", "Pyidaungsu", "Myanmar Text", Arial, sans-serif',

  margin: "0 auto",

  printColorAdjust: "exact",
  WebkitPrintColorAdjust: "exact",
};

/* ========================================
   STAFF AVATAR
======================================== */

function StaffAvatar({
  src,
  name,
}: {
  src: string | null;
  name: string;
}) {
  const [failed, setFailed] =
    useState(false);

  const initials =
    Array.from(name.trim())
      .slice(0, 2)
      .join("")
      .toUpperCase() || "ST";

  const imageStyle: CSSProperties = {
    display: "block",
    width: "100%",
    height: "100%",
    objectFit: "cover",
  };

  /* ======================================
     FALLBACK AVATAR
  ====================================== */

  if (!src || failed) {
    return (
      <div
        style={{
          width: "100%",
          height: "100%",

          display: "flex",
          alignItems: "center",
          justifyContent: "center",

          background: "#dce9fb",
          color: "#1658cb",

          fontWeight: 700,
          fontSize: "16pt",

          userSelect: "none",
        }}
      >
        {initials}
      </div>
    );
  }

  /* ======================================
     PROFILE IMAGE
  ====================================== */

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={name}
      draggable={false}
      style={imageStyle}
      onError={() => {
        setFailed(true);
      }}
    />
  );
}

/* ========================================
   STAFF BARCODE
======================================== */

function StaffBarcode({
  staffId,
}: {
  staffId: number;
}) {
  const barcodeRef =
    useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = barcodeRef.current;

    if (!svg) return;

    svg.dataset.ready = "false";

    try {
      if (
        !Number.isSafeInteger(staffId) ||
        staffId <= 0
      ) {
        throw new Error(
          "Invalid Staff ID"
        );
      }

      JsBarcode(
        svg,
        String(staffId),
        {
          format: "CODE128",

          width: 2,

          height: 40,

          displayValue: false,

          margin: 10,

          marginTop: 2,

          marginBottom: 2,

          background: "#ffffff",

          lineColor: "#000000",
        }
      );

      svg.dataset.ready = "true";
    } catch (error) {
      svg.replaceChildren();

      svg.dataset.ready = "false";

      console.error(
        "[Staff Barcode Error]",
        error
      );
    }

    return () => {
      svg.dataset.ready = "false";
    };
  }, [staffId]);

  return (
    <div
      style={{
        width: "100%",

        height: "11mm",

        display: "flex",

        alignItems: "center",

        justifyContent: "center",

        overflow: "hidden",
      }}
    >
      <svg
        ref={barcodeRef}
        data-staff-barcode="true"
        role="img"
        aria-label={`Staff ID barcode ${staffId}`}
        style={{
          display: "block",

          width: "auto",

          maxWidth: "100%",

          height: "auto",

          maxHeight: "11mm",
        }}
      />
    </div>
  );
}

/* ========================================
   STAFF IDENTITY CARD
======================================== */

export default function StaffIdentityCard({
  staff,
  design,
}: Props) {
  const hasPhoto =
    design === "photo";

  const status =
    staff.status
      ?.trim()
      .toUpperCase() || "UNKNOWN";

  const role =
    roleLabels[
      staff.role
        ?.trim()
        .toUpperCase() || "STAFF"
    ] ||
    staff.role ||
    "Staff";

  const branch =
    staff.branch?.trim() || "Main Branch";

  const staffName =
    staff.fullName?.trim() || "Staff";

  /* ======================================
     RENDER CARD
  ====================================== */

  return (
    <div
      data-staff-card="true"
      className="staff-member-card"
      style={{
        ...cardBaseStyle,

        background: hasPhoto
          ? "#f0f6ff"
          : "#f8fbff",
      }}
    >
      {/* =================================
          CARD HEADER
      ================================= */}

      <header
        style={{
          display: "flex",

          justifyContent: "space-between",

          alignItems: "center",

          gap: "2mm",

          flexShrink: 0,

          borderBottom:
            "0.3mm solid #c4d3e8",

          paddingBottom: "1.5mm",

          fontSize: "9pt",

          fontWeight: 700,

          lineHeight: 1.3,
        }}
      >
        <span style={{display:"flex",alignItems:"baseline",gap:"1.5mm",minWidth:0,whiteSpace:"nowrap"}}>
          <strong style={{fontSize:"10pt",fontWeight:800,letterSpacing:"-0.15mm",color:"#1658cb"}}>binhlaig.</strong>
          <span style={{fontSize:"6.5pt",fontWeight:600,color:"#53647a"}}>STAFF CARD</span>
        </span>

        <span
          style={{
            fontSize: "7pt",

            fontWeight: 700,

            whiteSpace: "nowrap",

            color:
              status === "ACTIVE"
                ? "#167345"
                : status === "INACTIVE"
                  ? "#a6382a"
                  : "#64748b",
          }}
        >
          {status}
        </span>
      </header>

      {/* =================================
          STAFF INFORMATION
      ================================= */}

      <div
        style={{
          display: "flex",

          alignItems: "center",

          gap: "3mm",

          height: "22mm",

          paddingTop: "2mm",

          paddingBottom: "1mm",

          boxSizing: "border-box",

          flexShrink: 0,
        }}
      >
        {/* =================================
            STAFF PROFILE PHOTO
        ================================= */}

        {hasPhoto && (
          <div
            data-staff-photo="true"
            style={{
              width: "16mm",

              height: "18mm",

              flexShrink: 0,

              borderRadius: "2mm",

              overflow: "hidden",

              background: "#dce9fb",

              border:
                "0.2mm solid #c4d3e8",

              boxSizing: "border-box",
            }}
          >
            <StaffAvatar
              key={`${staff.id}:${staff.imageUrl ?? ""}`}
              src={staff.imageUrl}
              name={staffName}
            />
          </div>
        )}

        {/* =================================
            STAFF NAME / ROLE / ID
        ================================= */}

        <div
          style={{
            minWidth: 0,

            flex: 1,

            display: "flex",

            flexDirection: "column",

            justifyContent: "center",

            gap: "1mm",

            fontSize: "9pt",

            lineHeight: 1.4,
          }}
        >
          {/* Staff Name */}

          <div
            title={staffName}
            style={{
              fontSize: hasPhoto
                ? "12pt"
                : "15pt",

              fontWeight: 700,

              color: "#182334",

              overflow: "hidden",

              textOverflow: "ellipsis",

              whiteSpace: "nowrap",

              lineHeight: 1.4,
            }}
          >
            {staffName}
          </div>

          {/* Staff Role & Branch */}

          <div
            title={`${role} · ${branch}`}
            style={{
              fontSize: "8pt",

              fontWeight: 500,

              color: "#53647a",

              overflow: "hidden",

              textOverflow: "ellipsis",

              whiteSpace: "nowrap",
            }}
          >
            {role}

            {" · "}

            {branch}
          </div>

          {/* Staff ID */}

          <div
            style={{
              display: "flex",

              alignItems: "center",

              gap: "1.5mm",

              fontSize: "9pt",

              whiteSpace: "nowrap",
            }}
          >
            <span
              style={{
                color: "#53647a",
              }}
            >
              Staff ID:
            </span>

            <strong
              style={{
                color: "#182334",

                fontSize: "10pt",

                fontWeight: 800,

                fontVariantNumeric:
                  "tabular-nums",

                letterSpacing: "0.2mm",
              }}
            >
              {staff.staffId}
            </strong>
          </div>
        </div>
      </div>

      {/* =================================
          BARCODE SECTION
      ================================= */}

      <div
        style={{
          marginTop: "auto",

          width: "100%",

          background: "#ffffff",

          borderRadius: "1mm",

          padding: "1mm 3mm",

          boxSizing: "border-box",

          textAlign: "center",

          flexShrink: 0,
        }}
      >
        <StaffBarcode
          staffId={staff.staffId}
        />

        {/* BARCODE STAFF ID NUMBER */}

        <div
          style={{
            marginTop: "0.5mm",

            fontSize: "8pt",

            fontWeight: 600,

            lineHeight: 1.3,

            letterSpacing: "0.4mm",

            fontVariantNumeric:
              "tabular-nums",

            color: "#000000",
          }}
        >
          {staff.staffId}
        </div>
      </div>
    </div>
  );
}
