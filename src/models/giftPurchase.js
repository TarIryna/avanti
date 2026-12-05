import { Schema, model, models } from "mongoose";

const schema = new Schema({
  _id: String,
  accessHash: { type: String, required: true },
  code: { type: String, required: true },
  amount: { type: Number, required: true },
  design: { type: String, required: true },
  sandbox: { type: Boolean, required: true },
  status: { type: String, enum: ["pending", "failed", "paid", "redeemed", "reversed"], default: "pending" },
  barcode: String,
  barcodeKey: { type: String, unique: true, sparse: true },
  paidAt: Date,
  validThrough: String,
  redeemedAt: Date,
}, { timestamps: true });

export default models.GiftPurchase || model("GiftPurchase", schema);
