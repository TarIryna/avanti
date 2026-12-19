import test from "node:test";
import assert from "node:assert/strict";
import { checkProductSizes } from "../src/lib/sizeCheck.js";

const product = {
  code: "001",
  sizesGroup: "1",
  sizes_all: {
    1: [{ size: 35, q: 1 }, { size: 36, q: 2 }, { size: 34, q: 0 }],
    2: [{ size: "35", q: "2" }, { size: "41", q: 1 }],
  },
};

test("reports each extra stocked size once across shops", () => {
  assert.deepEqual(checkProductSizes(product), {
    code: "001", group: "1", unknown: false, sizes: ["35"],
  });
});

test("uses the selected group and ignores empty stock", () => {
  assert.equal(checkProductSizes({ ...product, sizesGroup: 4, sizes_all: { 1: product.sizes_all[1] } }), null);
  assert.equal(checkProductSizes({ ...product, sizes_all: null }), null);
});

test("compares both sides before the slash and keeps the first extra size label", () => {
  const rows = ["45/6", "45/46", 45, "46/7", "46/47"].map(size => ({ size, q: 1 }));
  const result = checkProductSizes({ ...product, sizesGroup: 59, sizes_all: { 1: rows } });
  assert.deepEqual(result.sizes, ["46/7"]);
});

test("flags unknown groups separately", () => {
  assert.equal(checkProductSizes({ ...product, sizesGroup: 9999 }).unknown, true);
});
