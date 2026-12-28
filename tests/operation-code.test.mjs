import test from "node:test";
import assert from "node:assert/strict";
import { fops, fopLabel } from "../src/data/fops.js";
import mongoose from "mongoose";

const legacy = mongoose.model("Operation", new mongoose.Schema({ code: Number }));
const { default: Operation, operationCodes } = await import("../src/models/operation.js");

test("operations accept configured FOP IDs and legacy rows without a seller", async () => {
  const product = "123456789abcdef012345678";
  assert.equal(new Operation({ product }).fopId, null);
  assert.equal(fopLabel(null), "—");
  for (const { id, name } of fops) {
    const row = new Operation({ product, fopId: id });
    await row.validate();
    assert.equal(row.toObject().fopId, id);
    assert.ok(fopLabel(id).includes(name));
  }
  await assert.rejects(new Operation({ product, fopId: -1 }).validate(), /fopId/);
});

test("hot reload replaces the cached numeric schema and keeps the collection", async () => {
  assert.ok(new legacy({ code: "8н" }).validateSync().errors.code);
  assert.equal(Operation.collection.name, legacy.collection.name);
  assert.equal(mongoose.models.Operation, Operation);
  assert.equal(Operation.schema.path("code").instance, "Mixed");
  const reload = await import("../src/models/operation.js?reload");
  assert.equal(reload.default, Operation);
});

test("sale codes survive validation and history lookup without a database", async () => {
  for (const [code, stored, matches] of [
    ["8н", "8н", ["8н"]], ["008", "008", ["008"]], ["8", 8, [8, "8"]], [8, 8, [8, "8"]],
  ]) {
    const sale = new Operation({ product: "123456789abcdef012345678", code, salePrice: 10, quantity: -1 });
    await sale.validate();
    assert.equal(sale.code, stored);
    const query = Operation.find({ code: { $in: operationCodes(code) } });
    assert.deepEqual(query.cast().code.$in, matches);
  }
});
