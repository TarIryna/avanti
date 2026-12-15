import test from "node:test";
import assert from "node:assert/strict";
import { getSalesTotals } from "../src/lib/salesResults.js";

const rates = [40, 42, 44].map((rate, i) => ({ rate, createdAt: new Date(i + 1) }));
const sale = { type: 1, quantity: -2, salePrice: 800, createdAt: new Date(2), rate: 1 };

test("sale uses strictly earlier rate and unit count, ignoring stored rate", () => {
  assert.deepEqual(getSalesTotals([sale], rates), { totalUAH: 1600, totalUSD: 40, totalCount: 2 });
});

test("returns use their own date and transfers do not affect sales", () => {
  const refund = { type: 2, quantity: 1, salePrice: 420, createdAt: new Date(3) };
  assert.deepEqual(getSalesTotals([sale, refund, { ...sale, type: 5 }], rates),
    { totalUAH: 1180, totalUSD: 30, totalCount: 1 });
});

test("missing prior rate never produces a partial USD total", () => {
  assert.equal(getSalesTotals([sale, { ...sale, createdAt: new Date(1) }], rates).totalUSD, null);
  assert.equal(getSalesTotals([], []).totalUSD, 0);
});
