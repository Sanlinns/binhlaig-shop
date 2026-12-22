import type { POSProduct } from "@/lib/pos/types";

export function exactMatches(products: POSProduct[], raw: string, barcodeOnly = false) {
  const code = raw.trim();
  if (!code) return [];
  const aliases = new Set([code]);
  // UPC-A and its zero-prefixed EAN-13 are equivalent. Keep other leading zeros.
  if (/^\d{12}$/.test(code)) aliases.add("0" + code);
  if (/^0\d{12}$/.test(code)) aliases.add(code.slice(1));
  return products.filter(p => aliases.has(p.barcode.trim()) ||
    (!barcodeOnly && p.sku.trim().toLowerCase() === code.toLowerCase()));
}

export function searchProducts(products: POSProduct[], raw: string) {
  const query = raw.trim().toLowerCase();
  return query ? products.filter(p => [p.name, p.barcode, p.sku].some(value =>
    value.toLowerCase().includes(query))) : [];
}
