import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { pwaApps, pwaLoginDestination } from "../lib/pwa/apps.ts";

test("each app has a distinct identity and launch URL", () => {
  const ids = new Set();
  for (const app of Object.values(pwaApps)) {
    const manifest = JSON.parse(readFileSync("public" + app.manifest, "utf8"));
    assert.equal(manifest.id, app.installPath);
    assert.equal(manifest.start_url, app.installPath + "?launch=1");
    assert.equal(manifest.display, "standalone");
    assert.equal(manifest.scope, "/");
    assert.ok(!ids.has(manifest.id));
    ids.add(manifest.id);
    for (const icon of [...manifest.icons, { src: app.appleIcon, sizes: "180x180" }]) {
      const png = readFileSync("public" + icon.src);
      assert.equal(png.subarray(1, 4).toString(), "PNG");
      assert.equal(png.readUInt32BE(16) + "x" + png.readUInt32BE(20), icon.sizes);
    }
  }
});
test("login launch destinations are allowlisted and cannot redirect off-site", () => {
  assert.equal(pwaLoginDestination("pos"), "/dashboard/pos");
  assert.equal(pwaLoginDestination("checker"), "/dashboard/products/check");
  for (const value of [null, "", "/dashboard/pos", "//other.example", "https://other.example", "constructor", "__proto__"]) {
    assert.equal(pwaLoginDestination(value), "/dashboard");
  }
});
