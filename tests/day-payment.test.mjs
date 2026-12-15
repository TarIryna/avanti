import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { editablePayment, lineTerminal, splitPayment } from "../src/helpers/dayPayment.js";
import { getKyivDateKey } from "../src/helpers/redirectReport.js";

const row = { _id: "123456789abcdef012345678", type: 1, quantity: -3, terminal: 20, salePrice: 100, shop: 1, createdAt: new Date() };
test("terminal plus cash stays constant for a multi-unit sale or refund", () => {
  for (const quantity of [-3, 3]) {
    const item = { ...row, quantity, type: quantity < 0 ? 1 : 2 };
    assert.ok(editablePayment(item));
    for (const [value, cash] of [["0", 300], ["10,01", 289.99], ["120.02", 179.98], ["300", 0]]) {
      const payment = splitPayment(item, value);
      assert.equal(payment.cash, cash);
      assert.equal(lineTerminal({ ...item, ...payment }) + cash, 300);
    }
  }
});
test("invalid amounts, transfers and certificates", () => {
  for (const value of ["", "-1", "300.01", "1.001", "abc"]) assert.equal(splitPayment(row, value), null);
  assert.equal(editablePayment({ ...row, type: 3 }), false);
  assert.equal(editablePayment({ ...row, giftPurchaseId: "gift" }), false);
});
test("report PATCH updates only the terminal and rejects stale or out-of-day edits", async () => {
  const source = await readFile(new URL("../src/app/api/shop/day/[shop]/route.js", import.meta.url), "utf8");
  let current = { ...row }, writes = 0;
  const ctx = vm.createContext({ Response, baseEmails: [], shopEmails: [], denyApiAccess: async () => null,
    connectToDB: async () => {}, editablePayment, splitPayment, getKyivDateKey,
    Operation: {
      findOne: filter => ({ lean: async () => filter.shop === row.shop ? current : null }),
      updateOne: async (filter, update) => {
        assert.equal(filter.terminal, 20);
        assert.deepEqual(Object.keys(update.$set), ["terminal"]);
        current = { ...current, ...update.$set };
        writes++;
        return { matchedCount: 1 };
      }
    }
  });
  vm.runInContext(source.slice(source.indexOf("export async function PATCH")).replace("export ", ""), ctx);
  const send = (amount, previous = 20, shop = 1) => ctx.PATCH({ json: async () => ({ id: row._id, amount, previous }) }, { params: { shop } });
  assert.equal((await send(301)).status, 400);
  assert.equal((await send(60, 20, 2)).status, 400);
  assert.equal((await send(120)).status, 200);
  assert.equal(current.terminal, 40);
  assert.equal((await send(80)).status, 409);
  current.createdAt = new Date(0);
  assert.equal((await send(80, 40)).status, 400);
  assert.equal(writes, 1);
});
