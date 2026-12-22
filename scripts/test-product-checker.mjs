import assert from "node:assert/strict";
import test from "node:test";

import {
  exactMatches,
  searchProducts,
} from "../components/products/checker/lookup.ts";

const catalog = [
  {
    id: 1,
    name: "ဆန်",
    barcode: "0012345678905",
    sku: "RICE-01",
    stock: 0,
    available: false,
  },
  {
    id: 2,
    name: "Water",
    barcode: "123456789012",
    sku: "D-01",
    stock: 4,
    available: true,
  },
  {
    id: 3,
    name: "Tea",
    barcode: "00042",
    sku: "T-01",
  },
];

test("Exact barcode matching", () => {
  assert.deepEqual(
    exactMatches(catalog, "0012345678905", true)
      .map((p) => p.id),
    [1]
  );

  assert.deepEqual(
    exactMatches(catalog, "42", true),
    []
  );
});

test("UPC-A and EAN-13 matching", () => {
  assert.deepEqual(
    exactMatches(catalog, "0123456789012", true)
      .map((p) => p.id),
    [2]
  );

  assert.equal(
    exactMatches(
      [...catalog, { ...catalog[1], id: 4 }],
      "123456789012",
      true
    ).length,
    2
  );
});

test("Camera barcode validation", () => {
  assert.deepEqual(
    exactMatches(catalog, "D-01", true),
    []
  );

  assert.deepEqual(
    exactMatches(catalog, "1234567", true),
    []
  );

  assert.deepEqual(
    exactMatches(catalog, "d-01").map((p) => p.id),
    [2]
  );
});

test("Product search", () => {
  assert.deepEqual(
    searchProducts(catalog, "ဆန်").map((p) => p.id),
    [1]
  );

  assert.deepEqual(
    searchProducts(catalog, "d-01").map((p) => p.id),
    [2]
  );

  assert.deepEqual(
    searchProducts(catalog, "00042").map((p) => p.id),
    [3]
  );

  assert.deepEqual(searchProducts(catalog, " "), []);
});