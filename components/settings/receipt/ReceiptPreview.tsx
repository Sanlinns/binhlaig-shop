"use client";
import { formatMoney as money } from "@/lib/currency/format";
import { useMoneyFormatter } from "@/components/currency/CurrencyProvider";

import { useEffect, useRef } from "react";

import Image from "next/image";
import JsBarcode from "jsbarcode";

import type {
  ReceiptSetting,
  ReceiptPrintOptions,
} from "@/lib/receipt-settings/types";

type Props = {
  settings: ReceiptSetting;
  options: ReceiptPrintOptions;
};

const sampleItems = [
  {
    name: "အာလူး",
    quantity: "0.5 ပိဿာ",
    price: 4500,
    total: 2250,
  },
  {
    name: "ကြက်သွန်နီ",
    quantity: "1 ပိဿာ",
    price: 4500,
    total: 4500,
  },
  {
    name: "ဆန်",
    quantity: "2 ပြည်",
    price: 3500,
    total: 7000,
  },
];



export default function ReceiptPreview({
  settings,
  options,
}: Props) {
  const { config: currency } = useMoneyFormatter();
  const formatMoney = (value: number) => money(value, currency, options.currencyTextFallback);
  const barcodeRef = useRef<SVGSVGElement>(null);

  const isA4 = options.paperSize === "A4";

  const total = sampleItems.reduce(
    (sum, item) => sum + item.total,
    0
  );

  const cashGiven = 15000;

  const change = cashGiven - total;

  useEffect(() => {
    if (
      !options.showBarcode ||
      !barcodeRef.current
    ) {
      return;
    }

    JsBarcode(
      barcodeRef.current,
      "REC-000001",
      {
        format: "CODE128",
        width: 1.2,
        height: 32,
        displayValue: true,
        fontSize: 10,
        margin: 4,
        background: "#ffffff",
        lineColor: "#000000",
      }
    );
  }, [options.showBarcode]);

  const activeAds = settings.ads.filter(
    (ad) => ad.active && ad.message.trim()
  );

  return (
    <div
      id="receipt-preview-print"
      className="
        mx-auto w-full overflow-hidden
        bg-white text-black
        shadow-lg
      "
      style={{
        maxWidth: isA4
          ? "210mm"
          : options.paperSize,

        fontSize: `${options.fontSize}px`,

        padding: isA4 ? "8mm" : "3mm",

        boxSizing: "border-box",

        lineHeight: 1.65,
      }}
    >
      {/* SHOP INFORMATION */}

      <div className="text-center">

        {options.showLogo && (
          <Image
            src="/shopLogo.jpg"
            alt="Shop Logo"
            width={72}
            height={72}
            className="
              mx-auto mb-3
              size-[64px]
              object-contain
              grayscale
            "
          />
        )}

        <h2
          className="
            wrap-break-word
            font-bold uppercase
          "
          style={{
            fontSize:
              `${options.fontSize + 5}px`,
          }}
        >
          {settings.shopName || "Shop Name"}
        </h2>

        {settings.address && (
          <p className="mt-2 whitespace-pre-wrap">
            {settings.address}
          </p>
        )}

        {settings.phone && (
          <p>Tel: {settings.phone}</p>
        )}

        {settings.secondPhone && (
          <p>Tel: {settings.secondPhone}</p>
        )}
      </div>

      {/* RECEIPT INFORMATION */}

      <div
        className="
          my-4 space-y-1
          border-y border-dashed
          border-black/50 py-3
        "
      >
        <p className="text-center font-bold">
          SALES RECEIPT
        </p>

        <p className="text-center font-mono">
          REC-000001
        </p>

        <p className="text-center text-[10px]">
          SAMPLE / TEST RECEIPT
        </p>

        {options.showDate && (
          <p className="text-center">
            10/12/2026 12:00 PM
          </p>
        )}

        {options.showCashier && (
          <div className="flex justify-between">
            <span>Cashier</span>
            <span>Staff 01</span>
          </div>
        )}

        {options.showPaymentMethod && (
          <div className="flex justify-between">
            <span>Payment</span>
            <span>CASH</span>
          </div>
        )}
      </div>

      {/* PRODUCT LIST */}

      <div className="space-y-3">
        <div
          className="
            flex justify-between
            border-b border-black/30
            pb-2 font-semibold
          "
        >
          <span>ကုန်ပစ္စည်း</span>
          <span>စုစုပေါင်း</span>
        </div>

        {sampleItems.map((item) => (
          <div
            key={item.name}
            className="
              flex items-start
              justify-between gap-2
              break-inside-avoid
            "
          >
            <div className="min-w-0">
              <p className="font-semibold">
                {item.name}
              </p>

              <p className="text-[0.85em]">
                {item.quantity}
                {" × "}
                {formatMoney(item.price)}
              </p>
            </div>

            <span className="shrink-0 tabular-nums">
              {formatMoney(item.total)}
            </span>
          </div>
        ))}
      </div>

      {/* TOTAL */}

      <div
        className="
          my-4 space-y-2
          border-y border-dashed
          border-black/50 py-3
        "
      >
        <div
          className="
            flex flex-wrap items-center
            justify-between gap-1 font-bold
          "
          style={{
            fontSize:
              `${options.fontSize + 2}px`,
          }}
        >
          <span>TOTAL</span>

          <span className="tabular-nums">
            {formatMoney(total)}
          </span>
        </div>

        <div className="flex justify-between">
          <span>ပေးငွေ</span>
          <span>{formatMoney(cashGiven)}</span>
        </div>

        <div className="flex justify-between">
          <span>ပြန်အမ်းငွေ</span>
          <span>{formatMoney(change)}</span>
        </div>
      </div>

      {/* FOOTER */}

      {settings.footerMessage && (
        <p
          className="
            whitespace-pre-wrap
            text-center
          "
        >
          {settings.footerMessage}
        </p>
      )}

      {/* PROMOTION */}

      {options.showPromotion &&
        activeAds.map((ad, index) => (
          <div
            key={index}
            className="
              mt-4 border border-dashed
              border-black/50 p-2
              text-center
            "
          >
            {ad.title && (
              <p className="mb-1 font-bold">
                {ad.title}
              </p>
            )}

            <p className="whitespace-pre-wrap">
              {ad.message}
            </p>
          </div>
        ))}

      {/* BARCODE */}

      {options.showBarcode && (
        <div className="mt-4 text-center">
          <svg
            ref={barcodeRef}
            className="mx-auto h-auto max-w-full"
          />
        </div>
      )}
    </div>
  );
}