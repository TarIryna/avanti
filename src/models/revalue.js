import { Schema, model, models } from "mongoose";

const RevalueSchema = new Schema({
  date: { type: Date, default: Date.now, required: true, index: true },
  code: { type: String, required: true },
  firstPrice: { type: Number, required: true },
  newPrice: { type: Number, required: true },
  firstPriceCorrection: Boolean,
}, { collection: "revalue", versionKey: false });

export default models.Revalue || model("Revalue", RevalueSchema);
