import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import { isDeepStrictEqual } from "node:util";
import mongoose from "mongoose";
import ts from "typescript";

async function compiledModule(file, imports = {}) {
  const original = await readFile(new URL(`../src/lib/fiscalization/${file}.ts`, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(original, {
    compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.ESNext },
  });
  let source = outputText;
  for (const [path, url] of Object.entries(imports)) {
    source = source.replace(JSON.stringify(path), JSON.stringify(url));
  }
  return `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
}

const eligibilityUrl = await compiledModule("eligibility");
const novaPoshtaUrl = await compiledModule("novaPoshtaPaymentControl", { "./eligibility": eligibilityUrl });
const { shipmentNumber } = await import(novaPoshtaUrl);
const reviewLogicSource = await readFile(new URL("../src/lib/fiscalization/reviewLogic.js", import.meta.url), "utf8");
const reviewLogic = await import(`data:text/javascript;base64,${Buffer.from(reviewLogicSource
  .replace('"./eligibility"', JSON.stringify(eligibilityUrl))
  .replace('"./novaPoshtaPaymentControl"', JSON.stringify(novaPoshtaUrl))).toString("base64")}`);
const previewUrl = await compiledModule("orderPreview", {
  "./eligibility": eligibilityUrl,
  "./novaPoshtaPaymentControl": novaPoshtaUrl,
});
const { buildReceiptPreview, previewWebsiteOrder } = await import(previewUrl);
const { prepareFiscalOperation } = await import(await compiledModule("prepareOperation", {
  "./orderPreview": previewUrl,
  "./novaPoshtaPaymentControl": novaPoshtaUrl,
}));
const order = {
  _id: "website-id",
  orderId: "WEB-42",
  status: "success",
  createdAt: new Date("2026-12-04T10:00:00Z"),
  totalPrice: 1499.99,
  items: [
    { code: 32001, price: 500.01, quantity: 2, product: { name: " Черевики ", price: 790, code: 968 } },
    { code: 32002, price: 499.97, quantity: 1, product: { name: "Кросівки", price: 1899 } },
  ],
  payment: {
    method: "liqpay", status: "paid", amount: 1499.99, currency: "UAH", sandbox: false,
    providerOrderId: "payment-order", providerPaymentId: "payment-id", providerStatus: "success",
    paidAt: "2026-12-04T11:00:00Z",
  },
};

const codOrder = {
  ...order, payment: { method: "manager", status: "unpaid" },
  ttn: { IntDocNumber: "12345678901234" }, delivery: { phone: "380000000000" },
};
const codTracking = {
  Number: codOrder.ttn.IntDocNumber, StatusCode: "9", Status: "Відправлення отримано",
  RecipientDateTime: "06.12.2026 12:30:00", AfterpaymentOnGoodsCost: "1499.99",
  Redelivery: "0", RedeliverySum: "0",
};
const verifiedCodContext = {
  fopId: "seller-id", fiscalizationStatus: "not_issued",
  paymentRules: { cash_on_delivery: "required", bank_transfer: "required", liqpay: "required" },
};

test("receipt preview uses order prices and articles and performs integer line calculations", () => {
  const input = structuredClone(order);
  const preview = buildReceiptPreview(input, { fopId: "seller-id" });
  assert.deepEqual(preview, {
    orderId: "website-id", orderNumber: "WEB-42", source: "avanti",
    paymentMethod: "liqpay", totalInKopiykas: 149999, fopId: "seller-id",
    items: [
      {
        code: "32001", name: "Черевики", nameSource: "catalog", quantity: 2,
        unitPriceInKopiykas: 50001, discountInKopiykas: null, totalInKopiykas: 100002,
      },
      {
        code: "32002", name: "Кросівки", nameSource: "catalog", quantity: 1,
        unitPriceInKopiykas: 49997, discountInKopiykas: null, totalInKopiykas: 49997,
      },
    ],
  });
  assert.deepEqual(input, order);
});

test("missing order fields are not replaced by catalog codes, prices, or assumed quantities", () => {
  const value = previewWebsiteOrder({
    _id: "legacy", status: "success", items: [null, { product: { code: 1, price: 1000 } }],
  });
  assert.equal(value.fiscalizationStatus, "unknown");
  assert.equal(value.eligibility.eligible, false);
  for (const reason of ["order_total_invalid", "item_quantity_invalid", "item_price_invalid", "item_name_missing",
    "item_code_missing", "receipt_history_unknown", "seller_missing"]) {
    assert.ok(value.eligibility.reasons.includes(reason), reason);
  }
  assert.equal(value.receipt.totalInKopiykas, null);
  assert.deepEqual(value.receipt.items[1], {
    code: null, name: null, nameSource: null, quantity: null,
    unitPriceInKopiykas: null, discountInKopiykas: null, totalInKopiykas: null,
  });
});

test("shipment evidence and manually attached check never establish paid or verified history", () => {
  const delivered = previewWebsiteOrder({
    ...order, payment: { method: "manager", status: "unpaid" },
    deliveryStatus: "Відправлення отримано", ttn: { IntDocNumber: "12345678901234", AfterpaymentOnGoodsCost: "1499.99" },
    check: "Manually attached",
  });
  assert.equal(delivered.hasAttachedCheck, true);
  assert.equal(delivered.fiscalizationStatus, "unknown");
  assert.equal(delivered.receipt.paymentMethod, "manager");
  assert.ok(delivered.eligibility.reasons.includes("payment_unconfirmed"));
  assert.ok(delivered.eligibility.reasons.includes("receipt_history_unknown"));
  assert.ok(!JSON.stringify(delivered).includes("Manually attached"));
});

test("live LiqPay can pass only when verified receipt history, seller and rules are supplied", () => {
  const context = { fopId: "seller-id", fiscalizationStatus: "not_issued", paymentRules: { liqpay: "required" } };
  assert.deepEqual(previewWebsiteOrder(order, context).eligibility, { eligible: true, reasons: [] });
  const historical = previewWebsiteOrder(order);
  assert.equal(historical.fiscalizationStatus, "unknown");
  assert.ok(historical.eligibility.reasons.includes("receipt_history_unknown"));
  assert.ok(!historical.eligibility.reasons.includes("payment_unconfirmed"));
  assert.ok(previewWebsiteOrder({
    ...order, payment: { ...order.payment, sandbox: true, providerStatus: "sandbox" },
  }, context).eligibility.reasons.includes("sandbox_payment"));
  const missingCode = previewWebsiteOrder({
    ...order, items: [{ ...order.items[0], code: null }, order.items[1]],
  }, context);
  assert.deepEqual(missingCode.eligibility, { eligible: false, reasons: ["item_code_missing"] });
});

test("received shipment with matching payment control detects a preliminary event independently of receipt history", () => {
  for (const StatusCode of [9, "10", "11"]) {
    const tracking = { ...codTracking, StatusCode };
    const preview = previewWebsiteOrder(codOrder, { tracking });
    assert.equal(preview.receipt.paymentMethod, "cash_on_delivery");
    assert.equal(preview.fiscalizationStatus, "unknown");
    assert.ok(preview.eligibility.reasons.includes("receipt_history_unknown"));
    assert.ok(!preview.eligibility.reasons.includes("payment_unconfirmed"));
    assert.equal(preview.paymentControl.detected, true);
    assert.equal(preview.paymentControl.amountVerified, true);
    assert.equal(preview.paymentControl.amountInKopiykas, 149999);
    assert.equal(preview.paymentControl.receivedAt, "2026-12-06T10:30:00.000Z");
    assert.equal(preview.paymentControl.moneyTransferNumberPresent, false);
    assert.equal(previewWebsiteOrder(codOrder, { ...verifiedCodContext, tracking }).eligibility.eligible, true);
  }
});

test("pending, returned and unrelated tracking does not produce a payment event", () => {
  for (const tracking of [
    { ...codTracking, StatusCode: "7" }, { ...codTracking, StatusCode: "2" },
    { ...codTracking, StatusCode: "106" }, { ...codTracking, LightReturnNumber: "12345678912345" },
    { ...codTracking, PartialReturnGoods: [{}] }, { ...codTracking, Number: "12345678900000" },
    { ...codTracking, RecipientDateTime: "31.11.2026 10:00:00" },
    { ...codTracking, RecipientDateTime: "25.10.2026 03:15:00" },
    { ...codTracking, RecipientDateTime: "" },
  ]) {
    const result = previewWebsiteOrder(codOrder, { ...verifiedCodContext, tracking });
    assert.notEqual(result.paymentControl?.detected, true);
    assert.ok(result.eligibility.reasons.includes("payment_unconfirmed"));
  }
  for (const status of ["canceled", "returned"]) {
    const result = previewWebsiteOrder({ ...codOrder, status }, { ...verifiedCodContext, tracking: codTracking });
    assert.ok(result.eligibility.reasons.includes("np_shipment_excluded"));
  }
});

test("return delivery values and transfer metadata cannot substitute for payment control", () => {
  for (const amount of [undefined, "", "0", 0, "-12", "1499.999"]) {
    const result = previewWebsiteOrder(codOrder, {
      ...verifiedCodContext,
      tracking: { ...codTracking, AfterpaymentOnGoodsCost: amount, Redelivery: "1", RedeliverySum: "1499.99",
        MoneyTransferNumber: "EXAMPLE-ID", MoneyTransferDate: "06.12.2026" },
    });
    assert.ok(result.eligibility.reasons.includes("np_payment_control_missing"));
    assert.equal(result.paymentControl.detected, false);
    assert.equal(result.paymentControl.moneyTransferNumberPresent, true);
    assert.ok(!JSON.stringify(result).includes("EXAMPLE-ID"));
  }
});

test("payment control must match the order after only verified prepayments are deducted", () => {
  const tracking = { ...codTracking, AfterpaymentOnGoodsCost: "1299,98" };
  const context = { ...verifiedCodContext, tracking };
  const unverified = previewWebsiteOrder(codOrder, context);
  assert.ok(unverified.eligibility.reasons.includes("np_payment_control_amount_mismatch"));
  assert.equal(unverified.paymentControl.detected, true);
  assert.equal(unverified.paymentControl.amountVerified, false);
  assert.equal(unverified.eligibility.eligible, false);
  const advance = {
    method: "bank_transfer", status: "paid", amountInKopiykas: 20001, currency: "UAH", sandbox: false,
    confirmedAt: "2026-12-04T10:30:00Z", reference: "verified-statement-entry",
  };
  const matched = previewWebsiteOrder(codOrder, { ...context, verifiedPrepayment: advance });
  assert.deepEqual(matched.eligibility, { eligible: true, reasons: [] });
  assert.equal(matched.paymentControl.amountInKopiykas, 129998);
  assert.equal(matched.paymentControl.prepaymentAmountInKopiykas, 20001);
  const pending = previewWebsiteOrder(codOrder, { ...context, verifiedPrepayment: { ...advance, status: "pending" } });
  assert.ok(pending.eligibility.reasons.includes("np_prepayment_unverified"));
  const signedLiqPayAdvance = previewWebsiteOrder({ ...codOrder, payment: { ...order.payment, amount: 200.01 } }, context);
  assert.equal(signedLiqPayAdvance.eligibility.eligible, true);
  const fullLiqPay = previewWebsiteOrder({ ...codOrder, payment: order.payment }, context);
  assert.ok(fullLiqPay.eligibility.reasons.includes("np_payment_control_amount_mismatch"));
});

test("a verified external receipt or ambiguous attached WebRRO check prevents repeat fiscalization", () => {
  const context = { ...verifiedCodContext, tracking: codTracking };
  const verified = previewWebsiteOrder(codOrder, { ...context, registeredFiscalNumber: "registered-webrro-receipt" });
  assert.equal(verified.fiscalizationStatus, "issued_external");
  assert.ok(verified.eligibility.reasons.includes("receipt_already_registered"));
  const attached = previewWebsiteOrder({ ...codOrder, check: "attached WebRRO" }, context);
  assert.equal(attached.fiscalizationStatus, "unknown");
  assert.ok(attached.eligibility.reasons.includes("receipt_history_unknown"));
});

const route = await readFile(new URL("../src/app/api/shop/fiscalization/preview/route.js", import.meta.url), "utf8");
const trackingSource = await readFile(new URL("../src/lib/fiscalization/websiteTracking.js", import.meta.url), "utf8");
const fiscalDataSource = await readFile(new URL("../src/lib/fiscalization/websiteFiscalData.js", import.meta.url), "utf8");

function mockedPreviewRoute(access, orders = [order], trackingRows = []) {
  const observed = {};
  const chain = {
    select(value) { observed.selection = value; return this; },
    populate(value) { observed.populate = value; return this; },
    sort(value) { observed.sort = value; return this; },
    skip(value) { observed.skip = value; return this; },
    limit(value) { observed.limit = value; return this; },
    async lean() { return orders; },
  };
  const context = vm.createContext({
    ...reviewLogic, console, Response, URL, previewWebsiteOrder, shipmentNumber, Product: {},
    getServerSession: async () => ({ user: { id: "a".repeat(24) } }), authOptions: {},
    FiscalOrderReview: { find: () => ({ select: () => ({ lean: async () => [] }) }) },
    FiscalOperation: { find: () => ({ select: () => ({ lean: async () => [] }) }) },
    websiteFiscalizationConfig: () => ({ requireRegister: true }),
    getTrackingStatusDocuments: async (documents) => {
      observed.trackingDocuments = documents;
      if (trackingRows instanceof Error) throw trackingRows;
      return trackingRows;
    },
    adminEmails: ["admin"], shopEmails: ["shop"],
    getSectionAccess: async (emails) => {
      observed.emails ??= [...emails];
      return access;
    },
    connectToDB: async () => { observed.connected = true; },
    Order: {
      find(filter) { observed.filter = filter; return chain; },
      async countDocuments(filter) { assert.equal(filter, observed.filter); return 25; },
    },
  });
  vm.runInContext([trackingSource, fiscalDataSource, route].map((source) =>
    source.replace(/^import .*;\r?\n/gm, "").replace(/^export /gm, "")).join("\n"), context);
  return { get: (query = "") => context.GET({ url: `https://example.test/api/shop/fiscalization/preview${query}` }), observed };
}

test("preview GET checks access and rejects invalid calendar dates before accessing MongoDB", async () => {
  for (const [access, status] of [["unauthenticated", 401], ["forbidden", 403]]) {
    const { get, observed } = mockedPreviewRoute(access);
    assert.equal((await get()).status, status);
    assert.deepEqual(observed.emails, ["shop", "admin"]);
    assert.equal(observed.connected, undefined);
  }
  const { get, observed } = mockedPreviewRoute("allowed");
  for (const query of ["?start=2026-02-30", "?start=2026-12-10&end=2026-12-01", "?page=0", "?pageSize=101"]) {
    assert.equal((await get(query)).status, 400);
  }
  assert.equal(observed.connected, undefined);
});

test("preview GET filters successful orders by Kyiv creation date and paginates without writes", async () => {
  const { get, observed } = mockedPreviewRoute("allowed");
  const response = await get("?start=2026-10-25&end=2026-10-25&page=2&pageSize=10");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.equal(observed.filter.status, "success");
  assert.equal(observed.filter.createdAt.$gte.toISOString(), "2026-10-24T21:00:00.000Z");
  assert.equal(observed.filter.createdAt.$lt.toISOString(), "2026-10-25T22:00:00.000Z");
  assert.equal(observed.skip, 10);
  assert.equal(observed.limit, 10);
  assert.equal(observed.sort._id, -1);
  assert.ok(!observed.populate.select.includes("price"));
  const body = await response.json();
  assert.deepEqual(body.pagination, { page: 2, pageSize: 10, totalCount: 25, pageCount: 3 });
  assert.equal(body.orders[0].fiscalizationStatus, "unknown");
  assert.equal(body.orders[0].eligibility.eligible, false);
});

test("preview GET requests stored shipment numbers with tracking, and degrades on failure without DB writes", async () => {
  for (const data of [[codTracking], new Error("upstream timeout")]) {
    const { get, observed } = mockedPreviewRoute("allowed", [codOrder], data);
    const response = await get();
    assert.equal(response.status, 200);
    assert.equal(observed.trackingDocuments.length, 1);
    assert.equal(observed.trackingDocuments[0].DocumentNumber, codTracking.Number);
    assert.equal(observed.trackingDocuments[0].Phone, codOrder.delivery.phone);
    const { orders: [result] } = await response.json();
    assert.ok(!JSON.stringify(result).includes(codOrder.delivery.phone));
    assert.equal(result.fiscalizationStatus, "unknown");
    if (Array.isArray(data)) assert.equal(result.paymentControl.detected, true);
    else assert.ok(result.eligibility.reasons.includes("np_tracking_unavailable"));
  }
});

const finalOrder = {
  ...codOrder, _id: "a".repeat(24), totalPrice: 2500,
  items: [{ ...order.items[0], price: 1250, quantity: 2 }],
};
const actorId = "b".repeat(24);
const reviewDate = new Date("2026-12-07T09:00:00Z");
const trackingWithAmount = (amount) => ({ ...codTracking, AfterpaymentOnGoodsCost: amount });
const manualInput = (amountInKopiykas, paymentId, method = "bank_transfer") => ({
  amountInKopiykas, paymentId, method, source: method === "card" ? "acquirer_report" : "bank_statement",
  paidAt: "2026-12-05T10:00", evidence: "Звірено з документом",
  confirmed: true, requestId: "0a6bb5d8-36ad-4723-9a71-d632c2321bf1",
});
const receiptInput = (overrides = {}) => ({
  result: "not_found", scope: "final", source: "webrro", evidence: "Журнал ПРРО звірено",
  confirmed: true, requestId: "9d429eca-dfe6-49c9-b3cb-ddec04a1c111", ...overrides,
});
const config = { ...verifiedCodContext, registerId: "4000088888", requireRegister: true };

function applyReview(action, body, tracking, previous = { payments: [], receipts: [], receiptKeys: [] }) {
  const { input } = reviewLogic.parseReviewRequest(action, body, reviewDate);
  const result = reviewLogic.prepareReviewChange({
    action, input, order: finalOrder, review: previous, tracking, actorId, now: reviewDate,
  });
  return {
    ...previous, settlement: result.settlement,
    ...Object.fromEntries(Object.entries(result.fields).map(([key, value]) => [key, [...previous[key], value]])),
  };
}

function checkoutPreview(tracking, review, operations = [], extra = {}) {
  return previewWebsiteOrder(finalOrder, {
    ...config, tracking, requirePaymentControl: true, ...reviewLogic.reviewPreviewContext(finalOrder, review, operations), ...extra,
  });
}

test("full cash on delivery uses every receipt line and zero prepayment", () => {
  const tracking = trackingWithAmount("2500");
  const review = applyReview("receipt", receiptInput(), tracking);
  const preview = checkoutPreview(tracking, review);
  assert.equal(preview.eligibility.eligible, true);
  assert.equal(preview.settlement.suggestedPrepaymentInKopiykas, 0);
  assert.equal(preview.receipt.comment, "Післяплата NovaPay 2 500 грн");
  assert.equal(preview.receipt.items[0].totalInKopiykas, 250000);
  assert.deepEqual(review.settlement, { fullAmountInKopiykas: 250000, prepaymentInKopiykas: 0, finalAmountInKopiykas: 250000 });
});

test("partial prepayment is suggested automatically and confirmed in one or several events", () => {
  for (const [cod, split] of [["2300", [20000]], ["2324.55", [10000, 7545]]]) {
    const tracking = trackingWithAmount(cod);
    const guessed = checkoutPreview(tracking);
    const expected = split.reduce((sum, value) => sum + value, 0);
    assert.equal(guessed.settlement.suggestedPrepaymentInKopiykas, expected);
    assert.equal(guessed.settlement.prepaymentInKopiykas, 0);
    assert.equal(guessed.receipt.comment, null);
    assert.match(guessed.settlement.proposedComment, /^Передоплата /);
    let review;
    for (const [index, amount] of split.entries()) {
      review = applyReview("payment", manualInput(amount, `bank-entry-${index}`), tracking, review);
      assert.equal(review.payments.at(-1).reviewedBy, actorId);
      assert.equal(review.payments.at(-1).paidAt, "2026-12-05T08:00:00.000Z");
      assert.equal(review.payments.at(-1).reviewedAt, reviewDate);
    }
    assert.ok(checkoutPreview(tracking, review).eligibility.reasons.includes("receipt_history_unknown"));
    review = applyReview("receipt", receiptInput(), tracking, review);
    const result = checkoutPreview(tracking, review);
    assert.equal(result.eligibility.eligible, true);
    assert.equal(result.settlement.prepayments.length, split.length);
    assert.equal(result.settlement.prepaymentInKopiykas, expected);
    assert.equal(result.paymentControl.amountVerified, true);
    assert.equal(review.settlement.prepaymentInKopiykas, expected);
    assert.equal(review.settlement.finalAmountInKopiykas, 250000 - expected);
    assert.match(result.receipt.comment, /^Передоплата (200|175,45) грн \+ NovaPay /);
  }
});

test("changed totals, an overpayment, and missing card rules keep the final receipt blocked", () => {
  const tracking = trackingWithAmount("2300");
  const card = applyReview("payment", manualInput(20000, "card-entry", "card"), tracking);
  const review = applyReview("receipt", receiptInput(), tracking, card);
  const result = checkoutPreview(tracking, review);
  assert.equal(result.paymentControl.amountVerified, true);
  assert.deepEqual(result.eligibility.reasons, ["payment_rule_undefined"]);
  const cardRules = { ...config.paymentRules, card: "required" };
  assert.equal(checkoutPreview(tracking, review, [], { paymentRules: cardRules }).eligibility.eligible, true);
  assert.ok(checkoutPreview(trackingWithAmount("2200"), review).eligibility.reasons.includes("np_payment_control_amount_mismatch"));
  assert.ok(checkoutPreview(tracking, review, [], { registerId: null }).eligibility.reasons.includes("register_missing"));
  assert.throws(() => applyReview("payment", manualInput(20001, "too-large"), tracking), { status: 409 });
  assert.throws(() => applyReview("payment", manualInput(1, "", "bank_transfer"), undefined), { status: 409 });
});

test("WebRRO history stays independent and stale clearance is invalidated by new payment evidence", () => {
  const tracking = trackingWithAmount("2300");
  const verifiedFields = { result: "verified", registerId: "4000088888", fiscalNumber: "AB-21", registeredAt: "2026-12-06T13:30" };
  assert.throws(() => applyReview("receipt", receiptInput({ result: "verified", url: "https://example.test/check" }), tracking), { status: 400 });
  const olderHistory = applyReview("receipt", receiptInput(), tracking);
  const paid = applyReview("payment", manualInput(20000, "bank-entry"), tracking, olderHistory);
  assert.ok(checkoutPreview(tracking, paid).eligibility.reasons.includes("receipt_history_unknown"));
  const checked = applyReview("receipt", receiptInput(), tracking, paid);
  assert.equal(checkoutPreview(tracking, checked).eligibility.eligible, true);
  for (const scope of ["final", "prepayment"]) {
    const registered = applyReview("receipt", receiptInput({ ...verifiedFields, scope, paymentKey: paid.payments[0].key }), tracking, paid);
    const preview = checkoutPreview(tracking, registered);
    assert.equal(preview.fiscalizationStatus, scope === "final" ? "issued_external" : "needs_review");
    assert.ok(preview.eligibility.reasons.includes(scope === "final" ? "receipt_already_registered" : "prepayment_receipt_registered"));
    assert.throws(() => applyReview("receipt", receiptInput(verifiedFields), tracking, registered), { status: 409 });
  }
  assert.equal(checkoutPreview(tracking, checked, [{
    orderId: finalOrder._id, eventKeys: [], status: "submission_unknown",
  }]).eligibility.reasons.includes("fiscalization_reconciliation_required"), true);
  assert.equal(checkoutPreview(tracking, checked, [{
    orderId: "a-different-order", eventKeys: [paid.payments[0].key], status: "issued",
  }]).eligibility.reasons.includes("receipt_already_registered"), true);
});

const storeSource = await readFile(new URL("../src/lib/fiscalization/reviewStore.js", import.meta.url), "utf8");
const writeRouteSource = await readFile(new URL("../src/app/api/shop/fiscalization/review/[id]/[action]/route.js", import.meta.url), "utf8");
const loadInto = (source, context) => vm.runInContext(
  source.replace(/^import .*;\r?\n/gm, "").replace(/^export /gm, ""), context,
);

test("review endpoints use the session actor, persist a journal entry, and replay the same request once", async () => {
  const rows = { review: null };
  let indexCalls = 0;
  let trackingCalls = 0;
  let access = "forbidden";
  const tracking = trackingWithAmount("2300");
  const context = vm.createContext({
    ...reviewLogic, Response, URL, shipmentNumber, console, getServerSession: async () => ({ user: { id: actorId } }),
    adminEmails: ["admin"], authOptions: {}, getSectionAccess: async () => access, connectToDB: async () => {},
    loadWebsiteTracking: async () => { trackingCalls++; return new Map([[tracking.Number, tracking]]); },
    Order: { findOne: () => ({ select: () => ({ lean: async () => finalOrder }) }) },
    FiscalOperation: { createIndexes: async () => { indexCalls++; } },
    FiscalOrderReview: {
      createIndexes: async () => { indexCalls++; },
      findOne: () => ({ select: () => ({ lean: async () => rows.review }), lean: async () => rows.review }),
      create: async (data) => { assert.equal(rows.review, null); rows.review = { ...data, _id: "review-id" }; },
      updateOne: async (filter, update) => {
        assert.equal(filter.revision, rows.review.revision);
        for (const [key, value] of Object.entries(update.$push)) (rows.review[key] ??= []).push(value);
        rows.review.revision += update.$inc.revision;
        return { modifiedCount: 1 };
      },
    },
  });
  loadInto(storeSource, context);
  loadInto(writeRouteSource, context);
  const post = (action, data) => context.POST(new Request(`https://avanti.example/review/${action}`, {
    method: "POST", headers: { "Content-Type": "application/json", Origin: "https://avanti.example" }, body: JSON.stringify(data),
  }), { params: { id: finalOrder._id, action } });
  const data = { ...manualInput(20000, "bank-entry"), reviewedBy: "forged", totalPrice: 1 };
  assert.equal((await post("payment", data)).status, 403);
  assert.equal(trackingCalls, 0);
  access = "allowed";
  assert.equal((await post("payment", data)).status, 201);
  assert.equal(rows.review.payments[0].reviewedBy, actorId);
  assert.equal(rows.review.settlement.fullAmountInKopiykas, 250000);
  assert.equal(rows.review.journal[0].reviewedBy, actorId);
  assert.deepEqual(await (await post("payment", data)).json(), { saved: true, repeated: true });
  assert.equal((await post("payment", { ...data, amountInKopiykas: 19000 })).status, 409);
  assert.equal(trackingCalls, 1);
  assert.equal(rows.review.journal.length, 1);
  const receipt = receiptInput();
  assert.equal((await post("receipt", receipt)).status, 201);
  assert.deepEqual(await (await post("receipt", receipt)).json(), { saved: true, repeated: true });
  assert.equal(rows.review.journal.length, 2);
  assert.equal(rows.review.receipts.length, 1);
  assert.equal(indexCalls, 2);
});

test("a failed revision check revalidates against the staff payment that won the race", async () => {
  const tracking = trackingWithAmount("2300");
  const occupied = applyReview("payment", manualInput(15000, "other-reviewer"), tracking);
  const { requestId, input } = reviewLogic.parseReviewRequest("payment", manualInput(15000, "new-reviewer"), reviewDate);
  let writes = 0;
  const context = vm.createContext({
    ...reviewLogic, FiscalOperation: { createIndexes: async () => {} },
    FiscalOrderReview: {
      createIndexes: async () => {},
      findOne: () => ({ lean: async () => ({ _id: "review", revision: 1 + writes, payments: writes ? occupied.payments : [] }) }),
      updateOne: async () => { writes++; return { modifiedCount: 0 }; },
    },
  });
  loadInto(storeSource, context);
  const run = context.saveFiscalReview({ order: finalOrder, action: "payment", requestId, input, tracking, actorId });
  await assert.rejects(run, { status: 409 });
  assert.equal(writes, 1);
});

test("FiscalOperation enforces sale uniqueness, an immutable snapshot and a parent for refunds", async () => {
  const source = await readFile(new URL("../src/models/fiscalOperation.js", import.meta.url), "utf8");
  const context = vm.createContext({ ...mongoose, Number, Set, Object, Array, Error });
  vm.runInContext(source.replace(/^import .*;\r?\n/gm, "").replace("export default", "var FiscalOperation ="), context);
  const Model = context.FiscalOperation;
  const indexes = Model.schema.indexes();
  assert.ok(indexes.some(([keys, options]) => keys.idempotencyKey === 1 && options.unique));
  assert.ok(indexes.some(([keys, options]) => keys.eventKeys === 1 && options.unique && options.partialFilterExpression.kind === "sale"));
  assert.ok(indexes.some(([keys, options]) => keys.orderId === 1 && options.unique && options.partialFilterExpression.kind === "sale"));
  assert.ok(indexes.some(([keys, options]) => keys.fiscalNumber === 1 && keys.registerId === 1 && options.unique));
  const item = {
    kind: "sale", source: "avanti", orderId: finalOrder._id, eventKeys: ["receipt-payment"],
    idempotencyKey: "stable-operation-key", fopId: "seller", registerId: "4000088888", createdBy: actorId,
    status: "submission_unknown",
    snapshot: {
      currency: "UAH", fullAmountInKopiykas: 250000, prepaymentInKopiykas: 0, finalAmountInKopiykas: 250000,
      items: [{ code: "32001", name: "Черевики", quantity: 2, unitPriceInKopiykas: 125000, totalInKopiykas: 250000 }],
      payments: [{ eventKey: "receipt-payment", method: "cash_on_delivery", amountInKopiykas: 250000, paidAt: reviewDate }],
    },
  };
  await new Model(item).validate();
  await assert.rejects(() => new Model({ ...item, kind: "refund" }).validate(), /originalOperationId/);
  await assert.rejects(() => new Model({ ...item, snapshot: { ...item.snapshot, finalAmountInKopiykas: 240000 } }).validate(), /totals/);
  await assert.rejects(Model.updateOne({ _id: finalOrder._id }, { $set: { "snapshot.fullAmountInKopiykas": 1 } }).exec(), /immutable/);
});

function prepareFromReview(tracking, review, operations = [], order = finalOrder) {
  return prepareFiscalOperation(order, {
    ...config, tracking, ...reviewLogic.reviewPreviewContext(order, review, operations),
  }, actorId);
}

test("preparation builds one stable, frozen snapshot from saved prices and reconciled payments", async () => {
  const tracking = trackingWithAmount("2300");
  const paid = applyReview("payment", manualInput(20000, "bank-entry"), tracking);
  const review = applyReview("receipt", receiptInput(), tracking, paid);
  const candidate = prepareFromReview(tracking, review);
  assert.equal(candidate.prepared, true);
  assert.deepEqual(prepareFromReview(tracking, review), candidate);
  const { operation } = candidate;
  const { snapshot } = operation;
  assert.equal(snapshot.orderId, finalOrder._id);
  assert.equal(snapshot.orderNumber, finalOrder.orderId);
  assert.equal(snapshot.operationId, operation.idempotencyKey);
  assert.equal(snapshot.source, "avanti");
  assert.equal(snapshot.shopId, 6);
  assert.equal(snapshot.ttn, tracking.Number);
  assert.equal(snapshot.fopId, config.fopId);
  assert.equal(snapshot.registerId, config.registerId);
  assert.equal(snapshot.shipmentReceivedAt, "2026-12-06T10:30:00.000Z");
  assert.equal(snapshot.currency, "UAH");
  assert.deepEqual([snapshot.fullAmountInKopiykas, snapshot.prepaymentInKopiykas, snapshot.finalAmountInKopiykas], [250000, 20000, 230000]);
  assert.deepEqual(snapshot.payments.map(({ method, role, amountInKopiykas }) =>
    [method, role, amountInKopiykas]), [["bank_transfer", "prepayment", 20000], ["cash_on_delivery", "final", 230000]]);
  assert.deepEqual(snapshot.items[0], {
    code: "32001", name: "Черевики", nameSource: "catalog", quantity: 2, unitPriceInKopiykas: 125000,
    totalInKopiykas: 250000, discountInKopiykas: null,
  });
  assert.equal(snapshot.comment, "Передоплата 200 грн + NovaPay 2 300 грн");
  assert.equal(prepareFromReview(tracking, review, [], { ...finalOrder, orderId: undefined }).operation.snapshot.orderNumber, null);
  for (const value of [operation, operation.eventKeys, snapshot, snapshot.payments, snapshot.payments[0], snapshot.items, snapshot.items[0]]) {
    assert.ok(Object.isFrozen(value));
  }
  const persistedShape = new mongoose.models.FiscalOperation(operation);
  await persistedShape.validate();
  assert.equal(persistedShape.snapshot.operationId, snapshot.operationId);
  assert.equal(persistedShape.snapshot.payments[0].role, "prepayment");
  assert.equal(persistedShape.snapshot.items[0].discountInKopiykas, null);
});

test("preparation blocks stale order status, unbalanced payment, separate prepayment receipt, and reserved or uncertain operations", () => {
  const tracking = trackingWithAmount("2300");
  const paid = applyReview("payment", manualInput(20000, "bank-entry"), tracking);
  const review = applyReview("receipt", receiptInput(), tracking, paid);
  assert.ok(prepareFromReview(trackingWithAmount("2200"), review).reasons.includes("np_payment_control_amount_mismatch"));
  assert.ok(prepareFromReview(tracking, review, [], { ...finalOrder, status: "delivery" }).reasons.includes("order_status_ineligible"));
  assert.ok(prepareFromReview({ ...tracking, StatusCode: "7" }, review).reasons.includes("np_shipment_not_received"));
  for (const [status, reason] of [
    ["not_issued", "operation_already_reserved"], ["processing", "fiscalization_in_progress"],
    ["issued", "receipt_already_registered"], ["submission_unknown", "fiscalization_reconciliation_required"],
  ]) {
    assert.ok(prepareFromReview(tracking, review, [{
      status, orderId: finalOrder._id, eventKeys: [], fiscalNumber: status === "issued" ? "١" : undefined,
    }]).reasons.includes(reason));
  }
  const prepaymentReceipt = applyReview("receipt", receiptInput({
    result: "verified", scope: "prepayment", paymentKey: paid.payments[0].key,
    fiscalNumber: "A231", registerId: "4000088888", registeredAt: "2026-12-05T10:00",
  }), tracking, review);
  assert.deepEqual(prepareFromReview(tracking, prepaymentReceipt), {
    prepared: false, reasons: ["receipt_history_unknown", "prepayment_receipt_registered"],
  });
  assert.equal(checkoutPreview(tracking, prepaymentReceipt).fiscalizationStatus, "needs_review");
});

test("dry-run reads current evidence per order, deduplicates repeated IDs, and returns a safe summary", async () => {
  const second = { ...finalOrder, _id: "c".repeat(24), ttn: { IntDocNumber: "12345678901235" } };
  const third = { ...finalOrder, _id: "d".repeat(24) };
  const tracking = trackingWithAmount("2500");
  const secondTracking = { ...tracking, Number: second.ttn.IntDocNumber };
  const review = applyReview("receipt", receiptInput(), tracking);
  const secondReview = { ...review, receipts: review.receipts.map((r) => ({
    ...r, coveredPaymentKeys: [`nova_poshta:${secondTracking.Number}`],
  })) };
  let access = "forbidden";
  let reads = 0;
  const context = vm.createContext({
    ...reviewLogic, shipmentNumber, prepareFiscalOperation, Response, URL, console,
    adminEmails: ["admin"], getSectionAccess: async () => access,
    authOptions: {}, getServerSession: async () => ({ user: { id: actorId } }),
    connectToDB: async () => { reads++; },
    websiteFiscalOrderQuery: ({ _id }) => ({ lean: async () => [finalOrder, second, third].filter((row) => _id.$in.includes(row._id)) }),
    websiteFiscalizationConfig: () => config,
    loadWebsiteFiscalEvidence: async () => ({
      tracking: new Map([[tracking.Number, tracking], [secondTracking.Number, secondTracking]]),
      reviews: new Map([[finalOrder._id, review], [second._id, secondReview], [third._id, review]]),
      operations: [],
    }),
  });
  loadInto(await readFile(new URL("../src/lib/fiscalization/websiteOperationService.js", import.meta.url), "utf8"), context);
  loadInto(await readFile(new URL("../src/app/api/shop/fiscalization/dry-run/route.js", import.meta.url), "utf8"), context);
  const post = (body) => context.POST(new Request("https://avanti.example/api/shop/fiscalization/dry-run", {
    method: "POST", headers: { "Content-Type": "application/json", Origin: "https://avanti.example" }, body: JSON.stringify(body),
  }));
  assert.equal((await post({ orderIds: [finalOrder._id] })).status, 403);
  assert.equal(reads, 0);
  access = "allowed";
  assert.equal((await post({ orderIds: ["bogus"] })).status, 400);
  assert.equal(reads, 0);
  const request = { orderIds: [finalOrder._id, second._id, finalOrder._id.toUpperCase(), "f".repeat(24)], totalPrice: 1, apiToken: "client-supplied" };
  const responses = await Promise.all([post(request), post(request)]);
  const [first, replay] = await Promise.all(responses.map((response) => response.json()));
  assert.deepEqual(first, replay);
  assert.equal(first.mode, "dry_run");
  assert.equal(first.results.length, 3);
  assert.equal(first.results[0].fullAmountInKopiykas, 250000);
  assert.ok(first.results[0].prepared && first.results[1].prepared);
  assert.notEqual(first.results[0].operationId, first.results[1].operationId);
  assert.deepEqual(first.results[2].reasons, ["order_not_found"]);
  assert.ok(!/apiToken|fopId|registerId|eventKeys|client-supplied/.test(JSON.stringify(first)));
  const collision = await (await post({ orderIds: [finalOrder._id, third._id] })).json();
  assert.deepEqual(collision.results.map((entry) => entry.reasons), [["duplicate_payment_event"], ["duplicate_payment_event"]]);
});

test("future reservation uses one atomic insert under unique constraints and holds uncertain sends", async () => {
  const tracking = trackingWithAmount("2500");
  const { operation } = prepareFromReview(tracking, applyReview("receipt", receiptInput(), tracking));
  const stored = new Map();
  let enabled = false;
  let inserts = 0;
  class MockFiscalOperation {
    constructor(candidate) {
      this.candidate = candidate;
      this.snapshot = { toObject: () => structuredClone(candidate.snapshot) };
    }
    async save() {
      await Promise.resolve();
      if ([...stored.values()].some((row) => row.idempotencyKey === this.candidate.idempotencyKey ||
          row.orderId === this.candidate.orderId || row.eventKeys.some((key) => this.candidate.eventKeys.includes(key)))) {
        throw Object.assign(new Error("unique index"), { code: 11000 });
      }
      inserts++;
      const row = { ...structuredClone(this.candidate), _id: `mock-${inserts}` };
      stored.set(row.idempotencyKey, row);
      return row;
    }
    static async createIndexes() {}
    static findOne({ idempotencyKey }) { return { lean: async () => stored.get(idempotencyKey) }; }
  }
  const context = vm.createContext({
    isDeepStrictEqual, FiscalOperation: MockFiscalOperation,
    avantiPrroConfig: () => ({ enabled, apiUrl: "https://example.invalid/", apiToken: "test-placeholder" }),
  });
  loadInto(await readFile(new URL("../src/lib/fiscalization/reserveOperation.js", import.meta.url), "utf8"), context);
  const reserve = (candidate = operation) => context.reservePreparedFiscalOperation(candidate);
  assert.equal((await reserve()).outcome, "disabled");
  assert.equal(inserts, 0);
  enabled = true;
  const simultaneous = await Promise.all([reserve(), reserve(), reserve()]);
  assert.equal(inserts, 1);
  assert.deepEqual(simultaneous.map((row) => row.outcome).sort(), ["already_reserved", "already_reserved", "reserved"]);
  assert.equal(new Set(simultaneous.map((row) => row.operationId)).size, 1);
  assert.equal((await reserve({ ...operation, orderId: "c".repeat(24), idempotencyKey: "other-order-same-event" })).outcome, "conflict");
  assert.equal((await reserve({ ...operation, snapshot: { ...operation.snapshot, comment: "changed" } })).outcome, "conflict");
  stored.get(operation.idempotencyKey).status = "submission_unknown";
  assert.equal((await reserve()).outcome, "reconciliation_required");
  assert.equal(inserts, 1);
});

test("the server configuration keeps integration opt-in and refuses an unsafe service URL", async () => {
  const env = {};
  const context = vm.createContext({ process: { env }, URL });
  loadInto(await readFile(new URL("../src/lib/fiscalization/websiteConfig.js", import.meta.url), "utf8"), context);
  assert.equal(context.avantiPrroConfig().enabled, false);
  assert.equal(context.avantiPrroConfig().apiUrl, null);
  for (const url of ["http://example.invalid", "https://user:pass@example.invalid", "https://example.invalid?token=example"]) {
    env.AVANTI_PRRO_API_URL = url;
    assert.equal(context.avantiPrroConfig().apiUrl, null);
  }
  Object.assign(env, { AVANTI_FISCAL_ENABLED: "true", AVANTI_PRRO_API_URL: "https://example.invalid", AVANTI_PRRO_API_TOKEN: "test-only" });
  assert.equal(context.avantiPrroConfig().enabled, true);
  assert.equal(context.avantiPrroConfig().apiUrl, "https://example.invalid/");
  assert.equal(context.avantiPrroConfig().apiToken, "test-only");
  assert.ok(!JSON.stringify(context.websiteFiscalizationConfig()).includes("test-only"));
});
