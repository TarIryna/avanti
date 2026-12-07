import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

// Compile the isolated module for node:test, including on the repo's Node 20.
const source = await readFile(new URL("../src/lib/fiscalization/eligibility.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.ESNext },
});
const { checkFiscalizationEligibility } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
);

const paidAt = new Date("2026-01-10T10:00:00Z");
const order = {
  status: "new",
  items: [{ quantity: 2, price: 1250.1 }, { quantity: 1, price: 499.8 }],
  totalPrice: 3000,
  payment: {
    method: "liqpay", status: "paid", amount: 3000, currency: "UAH", sandbox: false,
    providerOrderId: "example-order", providerPaymentId: "example-payment",
    paidAt, providerStatus: "success",
  },
};
const context = {
  source: "avanti", fopId: "example-fop", fiscalizationStatus: "not_issued",
  paymentRules: { liqpay: "required", cash_on_delivery: "required", bank_transfer: "not_required" },
};

const check = (orderChanges = {}, contextChanges = {}) =>
  checkFiscalizationEligibility({ ...order, ...orderChanges }, { ...context, ...contextChanges });
const rejectFor = (result, ...reasons) => {
  assert.equal(result.eligible, false);
  for (const reason of reasons) assert.ok(result.reasons.includes(reason), reason);
};

test("a confirmed live LiqPay payment can be eligible before shipment and in either processing status", () => {
  for (const status of ["new", "in_progress", "in process", "delivery", "success"]) {
    const result = check({ status });
    assert.equal(result.eligible, true, status);
    assert.deepEqual(result.reasons, []);
    assert.equal(result.totalInKopiykas, 300000);
    assert.equal(result.payment.reference, "example-payment");
  }
});

test("delivery success cannot confirm payment", () => {
  rejectFor(check({ status: "success", payment: { method: "manager", status: "unpaid" } }),
    "payment_unconfirmed", "payment_method_unknown");
  for (const payment of [
    { ...order.payment, status: "pending" },
    { ...order.payment, paidAt: "invalid" },
    { ...order.payment, providerStatus: "reversed" },
    { ...order.payment, sandbox: undefined },
  ]) {
    rejectFor(check({ status: "success", payment }), "payment_unconfirmed");
  }
  rejectFor(check({ payment: { ...order.payment, sandbox: true } }), "sandbox_payment", "payment_unconfirmed");
  rejectFor(check({ payment: { ...order.payment, amount: 2999.99 } }), "payment_amount_mismatch");
});

test("manager orders need separate settlement evidence and an explicit rule for the actual method", () => {
  const managerOrder = { payment: { method: "manager", status: "unpaid" } };
  const event = {
    method: "cash_on_delivery", status: "paid", amountInKopiykas: 300000, currency: "UAH",
    confirmedAt: paidAt.toISOString(), reference: "example-settlement", sandbox: false,
  };
  assert.equal(check(managerOrder, { managerPayment: event }).eligible, true);
  assert.equal(check({ payment: undefined }, { managerPayment: event }).eligible, true);
  rejectFor(check(managerOrder, { managerPayment: { ...event, reference: "" } }), "payment_unconfirmed");
  rejectFor(check(managerOrder, { managerPayment: { ...event, amountInKopiykas: 150000 } }), "payment_amount_mismatch");
  rejectFor(check(managerOrder, { managerPayment: { ...event, method: "card" } }), "payment_rule_undefined");
  rejectFor(check(managerOrder, { managerPayment: { ...event, method: "bank_transfer" } }), "fiscalization_not_required");
  rejectFor(check({}, { paymentRules: undefined }), "payment_rule_undefined");
});

test("checks item quantities, amounts, and the sum of all lines in kopiykas", () => {
  rejectFor(check({ items: [] }), "items_missing");
  rejectFor(check({ items: [null, { quantity: 1.5, price: 0.001 }] }), "item_quantity_invalid", "item_price_invalid");
  rejectFor(check({ totalPrice: NaN }), "order_total_invalid");
  rejectFor(check({ totalPrice: 2999 }), "order_total_mismatch", "payment_amount_mismatch");
  rejectFor(check({ items: [{ quantity: Number.MAX_SAFE_INTEGER, price: 1 }] }), "order_total_invalid");
  const decimalOrder = {
    items: [{ quantity: 1, price: 0.1 }, { quantity: 1, price: 0.2 }],
    totalPrice: 0.1 + 0.2, payment: { ...order.payment, amount: 0.3 },
  };
  assert.equal(check(decimalOrder).totalInKopiykas, 30);
});

test("blocks registered receipts, historical uncertainty, ongoing work, and unresolved attempts", () => {
  for (const fiscalizationStatus of ["issued", "issued_external"]) {
    rejectFor(check({}, { fiscalizationStatus }), "receipt_already_registered");
  }
  rejectFor(check({}, { registeredFiscalNumber: "external-receipt" }), "receipt_already_registered");
  rejectFor(check({ check: "unverified WebRRO receipt" }), "receipt_history_unknown");
  for (const fiscalizationStatus of [undefined, "unknown", "needs_review", "unexpected"]) {
    rejectFor(check({ check: "" }, { fiscalizationStatus }), "receipt_history_unknown");
  }
  rejectFor(check({}, { fiscalizationStatus: "processing" }), "fiscalization_in_progress");
  for (const fiscalizationStatus of ["failed", "reconcile_required"]) {
    rejectFor(check({}, { fiscalizationStatus }), "fiscalization_reconciliation_required");
  }
});

test("returns multiple independent blockers for an unsupported order", () => {
  rejectFor(check({ status: "returned", items: [] }, { source: "rozetka", fopId: " " }),
    "unsupported_source", "order_status_ineligible", "seller_missing", "items_missing");
  rejectFor(check({ status: "canceled" }), "order_status_ineligible");
});
