import { Schema, model, models } from "mongoose";

const integerMoney = (min = 0) => ({
  type: Number, required: true, min, validate: Number.isSafeInteger,
});

const item = new Schema({
  code: { type: String, required: true },
  name: { type: String, required: true },
  quantity: integerMoney(1),
  unitPriceInKopiykas: integerMoney(),
  discountInKopiykas: { type: Number, min: 0, validate: (value) => value === null || Number.isSafeInteger(value) },
  totalInKopiykas: integerMoney(),
  nameSource: { type: String, enum: ["catalog"] },
}, { _id: false });

const payment = new Schema({
  eventKey: { type: String, required: true },
  method: { type: String, required: true, enum: ["liqpay", "cash_on_delivery", "bank_transfer", "cash", "card"] },
  role: { type: String, enum: ["prepayment", "final"] },
  amountInKopiykas: integerMoney(1),
  paidAt: { type: Date, required: true },
  reference: String,
}, { _id: false });

const snapshot = new Schema({
  operationId: String,
  orderId: String,
  orderNumber: String,
  source: { type: String, enum: ["avanti"] },
  shopId: { type: Number, enum: [6] },
  fopId: String,
  registerId: String,
  ttn: String,
  shipmentReceivedAt: Date,
  currency: { type: String, required: true, enum: ["UAH"] },
  fullAmountInKopiykas: integerMoney(1),
  prepaymentInKopiykas: integerMoney(),
  finalAmountInKopiykas: integerMoney(),
  items: { type: [item], required: true, validate: (items) => items.length > 0 },
  payments: { type: [payment], required: true, validate: (payments) => payments.length > 0 },
  comment: String,
}, { _id: false });

const FiscalOperationSchema = new Schema({
  source: { type: String, required: true, enum: ["avanti"], immutable: true },
  orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, immutable: true },
  kind: { type: String, enum: ["sale", "refund"], required: true, immutable: true },
  originalOperationId: {
    type: Schema.Types.ObjectId, ref: "FiscalOperation", immutable: true,
    required() { return this.kind === "refund"; },
  },
  idempotencyKey: { type: String, required: true, immutable: true },
  eventKeys: { type: [String], required: true, immutable: true, validate: (keys) => keys.length > 0 && new Set(keys).size === keys.length },
  fopId: { type: String, required: true, immutable: true },
  registerId: { type: String, required: true, immutable: true },
  snapshot: { type: snapshot, required: true, immutable: true },
  status: {
    type: String, required: true,
    enum: ["not_issued", "processing", "issued", "issued_external", "failed", "submission_unknown", "reconcile_required"],
  },
  fiscalNumber: { type: String, required() { return ["issued", "issued_external"].includes(this.status); } },
  registeredAt: { type: Date, required() { return ["issued", "issued_external"].includes(this.status); } },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
}, { timestamps: true, autoCreate: false, autoIndex: false });

FiscalOperationSchema.index({ idempotencyKey: 1 }, { unique: true });
FiscalOperationSchema.index({ source: 1, orderId: 1, kind: 1 }, {
  unique: true, partialFilterExpression: { kind: "sale" },
});
FiscalOperationSchema.index({ eventKeys: 1 }, { unique: true, partialFilterExpression: { kind: "sale" } });
FiscalOperationSchema.index({ registerId: 1, fiscalNumber: 1 }, {
  unique: true, partialFilterExpression: { fiscalNumber: { $type: "string" } },
});
FiscalOperationSchema.index({ originalOperationId: 1 }, { partialFilterExpression: { kind: "refund" } });

FiscalOperationSchema.pre("validate", function () {
  if (!this.isNew && (this.isModified("snapshot") || this.isModified("eventKeys"))) {
    this.invalidate("snapshot", "A recorded fiscal snapshot and its payment events are immutable.");
    return;
  }
  if (this.kind === "sale" && this.originalOperationId) {
    this.invalidate("originalOperationId", "A sale cannot point to an original operation.");
  }
  const data = this.snapshot;
  if (!data) return;
  if (data.operationId && (data.operationId !== this.idempotencyKey || data.orderId !== String(this.orderId) ||
      data.source !== this.source || data.fopId !== this.fopId || data.registerId !== this.registerId ||
      data.shopId !== 6 || !/^\d{14}$/.test(data.ttn ?? "") || !data.shipmentReceivedAt)) {
    this.invalidate("snapshot", "Receipt identity must match the operation and shipment.");
  }
  const items = data.items ?? [];
  const payments = data.payments ?? [];
  const keys = this.eventKeys ?? [];
  const itemsTotal = items.reduce((sum, row) => sum + row?.totalInKopiykas, 0);
  const paymentsTotal = payments.reduce((sum, row) => sum + row?.amountInKopiykas, 0);
  const paymentKeys = new Set(payments.map((row) => row?.eventKey));
  if (itemsTotal !== data.fullAmountInKopiykas || paymentsTotal !== data.fullAmountInKopiykas ||
      data.prepaymentInKopiykas + data.finalAmountInKopiykas !== data.fullAmountInKopiykas ||
      paymentKeys.size !== payments.length || paymentKeys.size !== keys.length ||
      keys.some((key) => !paymentKeys.has(key))) {
    this.invalidate("snapshot", "Receipt totals and payment events must agree.");
  }
});

const immutableFields = new Set([
  "source", "orderId", "kind", "originalOperationId", "idempotencyKey", "eventKeys",
  "fopId", "registerId", "snapshot", "createdBy",
]);
const immutablePath = (path) => typeof path === "string" && immutableFields.has(path.split(".")[0]);

FiscalOperationSchema.pre(["updateOne", "updateMany", "findOneAndUpdate"], function () {
  const update = this.getUpdate() ?? {};
  if (Array.isArray(update) || Object.entries(update).some(([path, value]) =>
    immutablePath(path) || (path.startsWith("$") && path !== "$setOnInsert" &&
      Object.entries(value ?? {}).some(([field, target]) => immutablePath(field) ||
        (path === "$rename" && immutablePath(target)))))) {
    throw new Error("A recorded fiscal snapshot and its identity are immutable.");
  }
});

FiscalOperationSchema.pre(["replaceOne", "findOneAndReplace"], function () {
  throw new Error("A fiscal operation cannot be replaced.");
});

export default models.FiscalOperation || model("FiscalOperation", FiscalOperationSchema);
