"use client";

import { useEffect, useRef } from "react";
import JsBarcode from "jsbarcode";
import type { ReceiptSetting, ReceiptPrintOptions } from "@/lib/receipt-settings/types";
import type { CheckoutReceipt, PaymentMethod } from "@/lib/pos/types";

type Props = {
  settings: ReceiptSetting;
  options: ReceiptPrintOptions;
  receipt: CheckoutReceipt;
  cashierName: string;
  paymentMethod: PaymentMethod;
  cashGiven: number;
  changeAmount: number;
  items: { id: number; name: string; quantity: string; unitPrice: string; total: number }[];
};

export default function POSReceipt({ settings, options, receipt, cashierName, paymentMethod, cashGiven, changeAmount, items }: Props) {
  const barcodeRef = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (!options.showBarcode || !barcodeRef.current) return;
    try {
      JsBarcode(barcodeRef.current, receipt.receiptNo, {
        format: "CODE128", width: 1.2, height: 32, displayValue: true,
        fontSize: 10, margin: 4, background: "#ffffff", lineColor: "#000000",
      });
    } catch {
      barcodeRef.current.replaceChildren();
    }
  }, [options.showBarcode, receipt.receiptNo]);

  const digits = settings.currencyDecimalDigits;
  const money = (value: number) => {
    const number = new Intl.NumberFormat("en-US", {
      maximumFractionDigits: typeof digits === "number" && digits >= 0 && digits <= 6 ? digits : 2,
    }).format(value);
    const symbol = settings.currencySymbol || settings.currencyCode || "ကျပ်";
    return settings.currencyPosition?.toUpperCase() === "BEFORE" ? `${symbol} ${number}` : `${number} ${symbol}`;
  };
  const row = { display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "6px" } as const;
  const divider = { border: 0, borderTop: "1px dashed #777", margin: "10px 0" };
  const date = new Date(receipt.createdAt);
  return (
    <div id="pos-receipt" style={{ width: "100%", maxWidth: options.paperSize === "A4" ? "210mm" : options.paperSize, margin: "0 auto", padding: options.paperSize === "A4" ? "8mm" : "3mm", boxSizing: "border-box", background: "white", color: "black", fontFamily: '"Noto Sans Myanmar", "Pyidaungsu", "Myanmar Text", Arial, sans-serif', fontSize: `${options.fontSize}px`, lineHeight: 1.65, overflowWrap: "anywhere" }}>
      <div style={{ textAlign: "center" }}>
        {options.showLogo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/shopLogo.jpg" alt="Shop Logo" width={64} height={64} style={{ display: "block", margin: "0 auto 8px", objectFit: "contain", filter: "grayscale(1)" }} />
        )}
        <h3 style={{ fontSize: `${options.fontSize + 5}px`, fontWeight: 700, margin: "0 0 5px" }}>{settings.shopName || "Binhlaig Shop"}</h3>
        {settings.address && <p style={{ whiteSpace: "pre-wrap" }}>{settings.address}</p>}
        {settings.phone && <p>Tel: {settings.phone}</p>}
        {settings.secondPhone && <p>Tel: {settings.secondPhone}</p>}
        <hr style={divider} />
        <p style={{ fontWeight: 700 }}>SALES RECEIPT</p>
        <p>{receipt.receiptNo}</p>
        {options.showDate && <p>{Number.isNaN(date.getTime()) ? receipt.createdAt : date.toLocaleString("en-GB", { timeZone: settings.region === "MYANMAR" ? "Asia/Yangon" : settings.region === "JAPAN" ? "Asia/Tokyo" : undefined })}</p>}
      </div>
      {options.showCashier && <div style={row}><span>Cashier</span><span>{cashierName || "—"}</span></div>}
      {options.showPaymentMethod && <div style={row}><span>Payment</span><span>{paymentMethod}</span></div>}
      <hr style={divider} />
      <div style={{ ...row, fontWeight: 700 }}><span>ကုန်ပစ္စည်း</span><span>စုစုပေါင်း</span></div>
      {items.map(item => (
        <div key={item.id} style={{ ...row, marginTop: "8px", breakInside: "avoid" }}>
          <div style={{ minWidth: 0, flex: 1 }}><p style={{ fontWeight: 600 }}>{item.name}</p><p style={{ fontSize: "0.85em" }}>{item.quantity} · {item.unitPrice}</p></div>
          <span style={{ flexShrink: 0, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{money(item.total)}</span>
        </div>
      ))}
      <hr style={divider} />
      <div style={{ ...row, fontWeight: 700, fontSize: `${options.fontSize + 2}px`, flexWrap: "wrap" }}><span>TOTAL</span><span>{money(receipt.grandTotal)}</span></div>
      {paymentMethod === "CASH" && <><div style={row}><span>ပေးငွေ</span><span>{money(cashGiven)}</span></div><div style={row}><span>ပြန်အမ်းငွေ</span><span>{money(changeAmount)}</span></div></>}
      <hr style={divider} />
      {settings.footerMessage && <p style={{ textAlign: "center", whiteSpace: "pre-wrap" }}>{settings.footerMessage}</p>}
      {options.showPromotion && settings.ads.filter(ad => ad.active && ad.message.trim()).map((ad, i) => <div key={ad.id ?? i} style={{ marginTop: "10px", border: "1px dashed #777", padding: "6px", textAlign: "center", whiteSpace: "pre-wrap", breakInside: "avoid" }}>{ad.title && <p style={{ fontWeight: 700 }}>{ad.title}</p>}<p>{ad.message}</p></div>)}
      {options.showBarcode && <svg ref={barcodeRef} style={{ display: "block", maxWidth: "100%", height: "auto", margin: "12px auto 0" }} />}
    </div>
  );
}