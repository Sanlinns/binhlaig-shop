import type { ReceiptPrintOptions } from "./types";

export async function printPOSReceipt(receipt: HTMLElement, options: ReceiptPrintOptions) {
  const popup = window.open("", "_blank", "width=480,height=800");
  if (!popup) throw new Error("Print Window ဖွင့်၍မရပါ။ Browser Popup ကို Allow လုပ်ပေးပါ။");
  try {
    popup.opener = null;
    const doc = popup.document;
    const isA4 = options.paperSize === "A4";
    const width = isA4 ? "210mm" : options.paperSize === "58mm" ? "58mm" : "80mm";
    doc.open();
    doc.write(`<!doctype html><html lang="my"><head><meta charset="utf-8"><title>POS Receipt</title><style>
      @page { size: ${isA4 ? "A4" : "auto"}; margin: 0; }
      * { box-sizing: border-box; }
      html, body { margin: 0; padding: 0; background: white; color: black; }
      p { margin: 3px 0; }
      #pos-receipt { width: ${width} !important; max-width: 100% !important; margin: 0 auto !important; }
      img, svg { max-width: 100%; }
    </style></head><body></body></html>`);
    doc.close();
    const clone = doc.importNode(receipt, true);
    // Preserve absolute image URLs when moving into the print window.
    const originals = receipt.querySelectorAll("img");
    clone.querySelectorAll("img").forEach((img, index) => { img.src = originals[index]?.currentSrc || originals[index]?.src || img.src; });
    doc.body.appendChild(clone);
    await Promise.all(Array.from(clone.querySelectorAll("img"), img => img.decode()));
    await doc.fonts.ready;
    if (popup.closed) return;
    popup.addEventListener("afterprint", () => popup.close(), { once: true });
    popup.focus();
    popup.print();
  } catch (error) {
    if (!popup.closed) popup.close();
    throw error;
  }
}