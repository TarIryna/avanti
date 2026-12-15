import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

const legacy = mongoose.model("Operation", new mongoose.Schema({ code: Number }));
const { default: Operation, operationCodes } = await import("../src/models/operation.js");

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
