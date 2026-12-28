import mongoose from "mongoose";

const schema = new mongoose.Schema({
  _id: String, // shop:date:fopId
  shop: { type: Number, required: true },
  date: { type: String, required: true },
  fopId: { type: Number, required: true },
  cents: { type: Number, required: true, validate: Number.isSafeInteger },
}, { timestamps: true });
schema.index({ shop: 1, date: 1 });

export default mongoose.models.TerminalDay || mongoose.model("TerminalDay", schema);
