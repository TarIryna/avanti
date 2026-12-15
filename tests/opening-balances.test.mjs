import { test } from "node:test";
import assert from "node:assert/strict";
import Product from "../src/models/product.js";
import { isLive, openingDate, recordSale } from "../src/lib/opening.js";
import { ensureOpening } from "../src/lib/openingSnapshot.js";
import { addInvoiceLine, addOperation, auditEntry, compareProduct } from "../src/lib/resultsAudit.js";

const old = { code: "01", gender: 1, total: [{ shop: 1, q: 10 }], totalCount: 11,
  sizes_all: { 1: [{ size: "36", q: 7 }] }, sizes: [{ size: "36", q: 7 }],
  pop: 3, res: 50, start: 90, totalGot: 13 };
const prior = new Date("2026-12-31T21:59:59.999Z");

test("USD revenue updates before the Kyiv cutover while pop keeps its original schedule", () => {
  assert.equal(isLive(prior), false);
  assert.equal(isLive(new Date("2026-12-31T22:00:00Z")), true);
  const p = Product.hydrate(structuredClone(old));
  recordSale(p, 1, -2, 40, prior);
  assert.equal(p.res, 90);
  recordSale(p, 1, 1, 19.99, prior);
  assert.equal(p.res, 70.01);
  assert.equal(p.pop, 3);
});

test("marketplace revenue carries into the opening balance without double counting", () => {
  const p = Product.hydrate(structuredClone(old));
  recordSale(p, 4, -1, 12.34, prior);
  const opening = auditEntry(p);
  assert.equal(opening.res, 6234);
  recordSale(p, 4, -1, 10.01, openingDate);
  assert.equal(p.res, 72.35);
});

test("physical stock and size mismatch survive repeated validation", async () => {
  const p = Product.hydrate(structuredClone(old));
  p.sizes_all[1][0].q -= 2;
  p.markModified("sizes_all");
  await p.validate();
  await p.validate();
  assert.equal(p.total[0].q, 8);
  assert.equal(p.totalCount, 9);
});

test("sales, returns and legacy invoice correction reconcile without rewriting opening gaps", async () => {
  const p = Product.hydrate(structuredClone(old));
  const e = auditEntry(old);
  for (const [type, quantity] of [[1, -2], [2, 1]]) {
    recordSale(p, 1, quantity, Math.abs(quantity) * 20, openingDate);
    addOperation(e, { type, quantity, salePrice: 800, createdAt: openingDate },
      [{ createdAt: prior, rate: 40 }]);
    p.sizes_all[1][0].q += quantity;
    p.sizes[0].q += quantity;
    p.markModified("sizes_all");
    await p.validate();
  }
  for (const [price, sign] of [[10, -1], [12, 1]]) {
    addInvoiceLine(e, { currency: 1 }, { price, quantity: 2 }, sign);
  }
  p.start += 4;
  assert.equal(p.res, 70);
  assert.equal(p.pop, 4);
  const rows = compareProduct(p.code, p, e);
  assert.deepEqual(rows.map(r => r.delta), [1, -3, -3]);
  assert.ok(rows.every(r => r.status === "На 01.01"));
  p.totalCount++;
  assert.equal(compareProduct(p.code, p, e)[0].status, "Изменилось");
});

test("single transactional snapshot under concurrent requests and a restart", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: prior.getTime() });
  let marker, copies = [], transactions = 0;
  const db = {
    transaction: async run => { transactions++; await run({}); },
    collection: name => ({
      findOne: async () => marker,
      insertOne: async row => { marker = row; },
      find: () => [old],
      insertMany: async rows => { assert.equal(name, "openingBalances"); copies.push(...rows); },
    }),
  };
  await ensureOpening(db);
  assert.equal(transactions, 0);
  t.mock.timers.tick(1);
  await Promise.all([ensureOpening(db), ensureOpening(db)]);
  await ensureOpening({ ...db });
  assert.equal(transactions, 1);
  assert.deepEqual(copies, [{ ...old, date: openingDate }]);
});

test("manual size correction keeps both inventory counters", async () => {
  const p = Product.hydrate(structuredClone(old));
  p.$locals.manualSizes = true;
  p.sizes_all[1][0].q = 10;
  p.markModified("sizes_all");
  await p.validate();
  assert.equal(p.total[0].q, 10);
  assert.equal(p.totalCount, 11);
});

test("failed snapshot is retried before writes can continue", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: openingDate.getTime() });
  let attempts = 0;
  const db = {
    collection: () => ({ findOne: async () => null }),
    transaction: async () => {
      if (++attempts === 1) throw new Error("rollback");
    },
  };
  await assert.rejects(ensureOpening(db), /rollback/);
  await ensureOpening(db);
  assert.equal(attempts, 2);
});
