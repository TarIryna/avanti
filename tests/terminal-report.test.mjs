import test from "node:test";
import assert from "node:assert/strict";
import { dailyPayments, parseAmount, reconcile, terminalCents } from "../src/helpers/terminalReport.js";
import { kyivRange } from "../src/utils/kyivDate.js";
import { signedTerminal, lineTerminal } from "../src/helpers/dayPayment.js";

test("quantity sets the movement sign once, even for legacy negative payments", () => {
  for (const terminal of [125.25, -125.25]) {
    assert.equal(signedTerminal({ quantity: -1, terminal }), -125.25);
    assert.equal(signedTerminal({ quantity: 2, terminal }), 250.5);
    assert.equal(lineTerminal({ quantity: -2, terminal }), 250.5);
    assert.equal(terminalCents({ quantity: -1, terminal }), 12525);
  }
});

test("Kyiv period includes the last day across a clock change", () => {
  const range = kyivRange("2025-03-29", "2025-03-30");
  assert.equal(range.$gte.toISOString(), "2025-03-28T22:00:00.000Z");
  assert.equal(range.$lt.toISOString(), "2025-03-30T21:00:00.000Z");
  assert.equal(kyivRange("2025-02-29", "2025-03-01"), null);
  assert.equal(kyivRange("2025-03-02", "2025-03-01"), null);
});

test("terminal amounts preserve cents, negative refunds and explicit zero", () => {
  assert.equal(parseAmount("+12,03"), 1203);
  assert.equal(parseAmount("+-1"), null);
  assert.equal(parseAmount("0"), 0);
  assert.equal(parseAmount("-12,03"), -1203);
  assert.equal(parseAmount("1.001"), null);
  assert.equal(parseAmount(""), null);
  assert.equal(terminalCents({ quantity: 2, terminal: -12.25 }), -2450);
  assert.equal(terminalCents({ quantity: 2, terminal: 12.25 }), -2450);
});

test("group by Kyiv date and seller, keeping unassigned payments separate", () => {
  const sale = { quantity: -3, terminal: 10 / 3, fopId: 1, createdAt: "2026-12-01T22:00:00Z" };
  const payments = dailyPayments([sale, { ...sale, quantity: 1, terminal: 2 },
    { ...sale, fopId: null }, { ...sale, terminal: 0 }]);
  assert.deepEqual(payments, [
    { date: "2026-12-02", fopId: 1, cents: 800 },
    { date: "2026-12-02", fopId: null, cents: 1000 },
  ]);
  const { totals } = reconcile(payments, [{ ...payments[0], cents: 0 }]);
  assert.equal(totals[0].missing, 0);
  assert.equal(totals[0].differences, 1);
  assert.equal(totals.at(-1).missing, 1);
});

test("offsetting daily differences remain visible even when totals match", () => {
  const rows = [1, 2].map(day => ({ date: "2026-12-0" + day, fopId: 2, cents: 100 }));
  const { totals } = reconcile(rows, [{ ...rows[0], cents: 110 }, { ...rows[1], cents: 90 }]);
  assert.equal(totals[1].expected, totals[1].actual);
  assert.equal(totals[1].differences, 2);
});
