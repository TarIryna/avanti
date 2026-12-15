import assert from "node:assert/strict";
import * as crypto from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const read = (file) => readFile(new URL(`../src/${file}`, import.meta.url), "utf8");
const asModule = (source) => `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const gifts = await import(asModule(await read("lib/gifts.js")));
const { OPERATION_TYPE } = await import(asModule(await read("constants/constants.js")));
const { createLiqPayCheckout, readLiqPaySandboxStatus } = await import(asModule(await read("utils/liqpay.js")));

test("localhost checkout works only with sandbox keys and uses a browser return URL", () => {
  const payment = { amount: 500, currency: "UAH", providerOrderId: "gift_test" };
  const keys = { publicKey: "sandbox_public", privateKey: "sandbox_private", sandbox: true };
  const options = { localSandbox: true, resultPath: "/info/gifts?purchase=gift_test" };
  const origin = "http://localhost:3000";
  const checkout = createLiqPayCheckout(payment, keys, origin, options);
  const payload = JSON.parse(Buffer.from(checkout.data, "base64").toString());
  assert.equal(payload.result_url, origin + options.resultPath);
  assert.equal(payload.server_url, undefined);
  assert.equal(createLiqPayCheckout(payment, { ...keys, sandbox: false }, origin, options), null);
});

test("sandbox status is fetched with the sandbox order ID and checked against the response", async (t) => {
  const keys = { publicKey: "sandbox_public", privateKey: "sandbox_private", sandbox: true };
  const payment = { order_id: "gift_test", currency: "UAH", status: "sandbox", amount: 500 };
  t.mock.method(globalThis, "fetch", async (url, request) => {
    assert.equal(url, "https://www.liqpay.ua/api/request");
    const data = request.body.get("data");
    const payload = JSON.parse(Buffer.from(data, "base64").toString());
    assert.deepEqual(payload, { version: 7, public_key: keys.publicKey, action: "status", order_id: payload.order_id });
    assert.equal(request.body.get("signature"),
      crypto.createHash("sha3-256").update(keys.privateKey + data + keys.privateKey).digest("base64"));
    return Response.json(payment);
  });
  assert.deepEqual(await readLiqPaySandboxStatus("gift_test", keys), payment);
  assert.equal(await readLiqPaySandboxStatus("gift_other", keys), null);
});

test("expiry is a calendar year in Kyiv, including leap-day purchases", () => {
  assert.equal(gifts.giftExpiry(new Date("2024-02-29T18:00:00Z")), "2025-02-28");
  assert.equal(gifts.giftExpiry(new Date("2026-12-05T22:01:00Z")), "2027-12-06");
});

test("checkout creates a 2000 UAH electronic purchase without a catalog product", async () => {
  let purchase;
  const context = vm.createContext({
    ...gifts, ...crypto, Response, URL,
    process: { env: { LIQPAY_SITE_URL: "https://store.example" } },
    giftHash: () => "access-hash",
    getLiqPayKeys: () => ({ publicKey: "public", privateKey: "private", sandbox: false }),
    isLiqPayLoopback: () => false,
    createLiqPayCheckout,
    connectToDB: async () => {},
    GiftPurchase: { create: async (record) => { purchase = record; } },
  });
  const source = (await read("app/api/gifts/route.js")).replace(/^import .*;\r?\n/gm, "").replaceAll("export ", "");
  vm.runInContext(source, context);
  const response = await context.POST({
    url: "https://store.example/api/gifts",
    cookies: new Map(),
    json: async () => ({ code: "-2000", design: "birthday" }),
  });
  assert.equal(response.status, 200);
  assert.equal(purchase.code, "-2000");
  assert.equal(purchase.amount, 2000);
  const { checkout } = await response.json();
  assert.equal(JSON.parse(Buffer.from(checkout.data, "base64")).amount, 2000);
});

test("electronic payment and redemption are independent of products, including legacy purchases", async () => {
  const legacyBarcode = "8883332225510";
  const products = [{ code: "199998", _id: "product", barcodes: ["199998", legacyBarcode] }];
  const purchases = [{
    _id: "gift_test", code: "-2000", sandbox: false, amount: 2000, status: "pending", design: "birthday",
  }, {
    _id: "gift_sandbox", code: "-2000", sandbox: true, amount: 2000, status: "pending", design: "birthday",
  }, {
    _id: "gift_legacy", code: "199994", sandbox: false, amount: 2000, status: "paid", design: "birthday",
    barcodeKey: "gift:" + crypto.createHash("sha256").update("88000000000000000000000001").digest("hex"),
    validThrough: "9999-12-31",
  }];
  const operations = [];
  const session = {};
  const db = { connection: { transaction: (callback) => callback(session) } };
  let allowed = true;
  const find = (docs, filter) => docs.find((doc) => Object.entries(filter).every(([field, value]) => {
    if (value?.$in) return value.$in.includes(doc[field]);
    if (value?.$gte) return doc[field] >= value.$gte;
    if (Array.isArray(doc[field])) return doc[field].includes(value);
    return doc[field] === value;
  }));
  const query = (doc) => ({
    select() { return this; },
    session(activeSession) { assert.ok(activeSession === null || activeSession === session); return this; },
    lean: async () => doc,
    then: (resolve) => Promise.resolve(doc).then(resolve),
  });
  const context = vm.createContext({
    ...gifts, ...crypto, OPERATION_TYPE, Response, console,
    connectToDB: async () => db,
    denyApiAccess: async () => allowed ? null : new Response(null, { status: 403 }),
    getSectionAccess: async () => allowed ? "allowed" : "forbidden",
    shopEmails: [],
    GiftPurchase: {
      findOne: (filter) => query(find(purchases, filter)),
      updateOne: async (filter, update, options) => {
        if (options) assert.equal(options.session, filter.sandbox ? null : session);
        const purchase = find(purchases, filter);
        if (!purchase) return { modifiedCount: 0 };
        Object.assign(purchase, update);
        return { modifiedCount: 1 };
      },
    },
    Product: {
      findOne: (filter) => query(find(products, filter)),
      updateOne: async (filter, update, options) => {
        assert.equal(options.session, session);
        const product = find(products, filter);
        if (!product) return { matchedCount: 0, modifiedCount: 0 };
        if (update.$pull) product.barcodes = product.barcodes.filter((code) => code !== update.$pull.barcodes);
        return { matchedCount: 1, modifiedCount: 1 };
      },
    },
    Rate: { findOne: () => ({ sort: async () => ({ rate: 45 }) }) },
    Operation: { insertMany: async (entries, options) => {
      assert.equal(options.session, session);
      operations.push(...entries);
    } },
  });
  for (const file of ["lib/giftPurchases.js", "app/api/shop/operation/new/route.js"]) {
    const source = (await read(file)).replace(/^import .*;\r?\n/gm, "")
      .replaceAll("export ", "").replace("const POST =", "var POST =");
    vm.runInContext(source, context);
  }

  const payment = { order_id: "gift_test", status: "success", amount: 2000 };
  const [purchase, sandbox] = purchases;
  await context.applyGiftPayment(db, { ...payment, amount: 500 }, false);
  assert.equal(purchase.status, "pending");
  await context.applyGiftPayment(db, payment, false);
  await context.applyGiftPayment(db, payment, false);
  assert.equal(purchase.status, "paid");
  assert.match(purchase.barcode, /^[0-9]{26}$/);
  assert.deepEqual(products[0].barcodes, ["199998", legacyBarcode]);
  await context.applyGiftPayment(db, { ...payment, order_id: sandbox._id, status: "sandbox" }, true);
  assert.equal(sandbox.status, "paid");
  assert.deepEqual(products[0].barcodes, ["199998", legacyBarcode]);
  const reversed = { _id: "gift_reversed", code: "-2000", sandbox: false, amount: 2000, status: "pending" };
  purchases.push(reversed);
  await context.applyGiftPayment(db, { ...payment, order_id: reversed._id }, false);
  await context.applyGiftPayment(db, { ...payment, order_id: reversed._id, status: "reversed" }, false);

  const redeem = (giftBarcode, code = "-2000") => context.POST({ json: async () => ({
    type: OPERATION_TYPE.RETURN, shop: 1, terminal: 2000,
    items: [{ code, quantity: 7, salePrice: 1, giftBarcode }],
  }) });
  allowed = false;
  assert.equal((await redeem(purchase.barcode)).status, 403);
  allowed = true;
  assert.equal((await redeem("199998")).status, 400);
  assert.equal((await redeem(sandbox.barcode)).status, 409);
  assert.equal((await redeem(reversed.barcode)).status, 409);
  const validThrough = purchase.validThrough;
  purchase.validThrough = "2000-01-01";
  assert.equal((await redeem(purchase.barcode)).status, 409);
  purchase.validThrough = validThrough;

  assert.equal((await redeem(purchase.barcode)).status, 201);
  assert.equal(purchase.status, "redeemed");
  assert.equal((await redeem(purchase.barcode)).status, 409);
  assert.equal((await redeem("88000000000000000000000001", "199994")).status, 201);
  assert.equal((await redeem(legacyBarcode, "199998")).status, 201);
  assert.equal((await redeem(legacyBarcode, "199998")).status, 409);
  assert.deepEqual(products[0].barcodes, ["199998"]);
  assert.equal(operations.length, 3);
  assert.equal(operations[0].quantity, 1);
  assert.equal(operations[0].salePrice, 2000);
  assert.equal(operations[0].giftPurchaseId, "gift_test");
  assert.equal(operations[0].product, undefined);
  assert.equal(operations[2].product, "product");
});
