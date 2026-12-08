import { Schema, model, models } from "mongoose";

const amount = {
  type: Number, min: 0, required: true, validate: Number.isSafeInteger,
};
const settlement = new Schema({
  fullAmountInKopiykas: amount,
  prepaymentInKopiykas: amount,
  finalAmountInKopiykas: amount,
}, { _id: false });

const reviewer = {
  reviewedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  reviewedAt: { type: Date, required: true },
};

const payment = new Schema({
  key: { type: String, required: true },
  amountInKopiykas: { ...amount, min: 1 },
  method: { type: String, required: true, enum: ["bank_transfer", "card", "cash"] },
  paidAt: { type: Date, required: true },
  source: { type: String, required: true, enum: ["bank_statement", "acquirer_report", "cash_record"] },
  paymentId: String,
  evidence: { type: String, required: true },
  ...reviewer,
}, { _id: false });

const receipt = new Schema({
  result: { type: String, required: true, enum: ["verified", "not_found", "unverified"] },
  scope: { type: String, required: true, enum: ["final", "prepayment"] },
  paymentKey: String,
  coveredPaymentKeys: { type: [String], default: undefined },
  source: { type: String, required: true, enum: ["webrro", "register_journal", "receipt_copy"] },
  evidence: { type: String, required: true },
  fiscalNumber: String,
  registerId: String,
  registeredAt: Date,
  url: String,
  ...reviewer,
}, { _id: false });

const entry = new Schema({
  requestId: { type: String, required: true },
  action: { type: String, required: true, enum: ["payment", "receipt"] },
  input: { type: Schema.Types.Mixed, required: true },
  settlement,
  ...reviewer,
}, { _id: false });

const FiscalOrderReviewSchema = new Schema({
  orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true, immutable: true },
  revision: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  payments: [payment],
  receipts: [receipt],
  receiptKeys: { type: [String], default: undefined },
  journal: [entry],
  settlement,
}, { timestamps: true, autoCreate: false, autoIndex: false });

FiscalOrderReviewSchema.index({ orderId: 1 }, { unique: true });
FiscalOrderReviewSchema.index({ "payments.key": 1 }, {
  unique: true, partialFilterExpression: { "payments.key": { $type: "string" } },
});
FiscalOrderReviewSchema.index({ receiptKeys: 1 }, {
  unique: true, partialFilterExpression: { receiptKeys: { $type: "string" } },
});

export default models.FiscalOrderReview || model("FiscalOrderReview", FiscalOrderReviewSchema);
